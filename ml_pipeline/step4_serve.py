"""
BƯỚC 5: INFERENCE SERVER (FASTAPI) CHO MÔ HÌNH TỰ HUẤN LUYỆN
============================================================
Chạy tại máy cá nhân (cổng 8000), kết nối ra ngoài qua Cloudflare Tunnel
khi người dùng bật chế độ "Mô hình tự train" trên web.
Trả về CÙNG CẤU TRÚC ĐẦU RA như Cloud VLM API (nhận xét + dòng REGION + JSON Rubric)
để toàn bộ phần sau (khoanh vùng, kiểm chứng, chấm điểm, xuất báo cáo) chạy y hệt.
"""

import base64
import io
import json
import os
import time
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from pydantic import BaseModel
from ultralytics import YOLO

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
BEST_PT = os.path.join(BASE_DIR, "runs", "advision_yolo", "weights", "best.pt")

app = FastAPI(title="AdVision Local YOLOv8n Inference Server", version="1.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_model = None


def get_model():
    global _model
    if _model is None:
        if not os.path.exists(BEST_PT):
            raise FileNotFoundError(f"Chưa có file trọng số {BEST_PT}. Hãy chạy step2_train.py trước.")
        _model = YOLO(BEST_PT)
    return _model


class PredictRequest(BaseModel):
    image: str
    conf: Optional[float] = 0.25


class AnalyzeRequest(BaseModel):
    image: str
    mode: Optional[str] = "overview"  # overview | rubric | regions | chat
    userText: Optional[str] = ""
    conf: Optional[float] = 0.25


def _run_yolo(b64_str: str, conf_thresh: float = 0.25):
    try:
        b64 = b64_str.split(",", 1)[-1]
        raw = base64.b64decode(b64)
        img = Image.open(io.BytesIO(raw)).convert("RGB")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Ảnh base64 không hợp lệ: {e}")

    w, h = img.size
    total_area = float(w * h) if w and h else 1.0
    model = get_model()
    res = model.predict(img, conf=conf_thresh, verbose=False)[0]

    detections = []
    text_area = 0.0
    logo_boxes = []
    text_boxes = []
    underlay_boxes = []

    for box in res.boxes:
        cls_id = int(box.cls[0])
        label = model.names[cls_id]
        conf = float(box.conf[0])
        x1, y1, x2, y2 = [float(v) for v in box.xyxy[0]]
        bw, bh = max(0.0, x2 - x1), max(0.0, y2 - y1)
        area_pct = (bw * bh) / total_area * 100.0
        norm_box = [round(x1 / w, 4), round(y1 / h, 4), round(x2 / w, 4), round(y2 / h, 4)]

        item = {
            "label": label,
            "confidence": round(conf, 3),
            "areaPercent": round(area_pct, 2),
            "box": norm_box,
        }
        detections.append(item)
        if label == "text":
            text_area += bw * bh
            text_boxes.append(item)
        elif label == "logo":
            logo_boxes.append(item)
        elif label == "underlay":
            underlay_boxes.append(item)

    text_pct = round(min(100.0, (text_area / total_area) * 100.0), 1)
    return {
        "w": w, "h": h,
        "textPercent": text_pct,
        "logoBoxes": logo_boxes,
        "textBoxes": text_boxes,
        "underlayBoxes": underlay_boxes,
        "detections": detections,
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "modelReady": os.path.exists(BEST_PT),
        "modelName": "YOLOv8n-AdVision (logo, text, underlay)",
    }


@app.post("/predict")
def predict(req: PredictRequest):
    t0 = time.time()
    out = _run_yolo(req.image, req.conf)
    return {
        "model": "YOLOv8n-AdVision",
        "latencyMs": int((time.time() - t0) * 1000),
        "dimensions": f"{out['w']}x{out['h']}",
        "textPercent": out["textPercent"],
        "logoCount": len(out["logoBoxes"]),
        "underlayCount": len(out["underlayBoxes"]),
        "detections": out["detections"],
    }


@app.post("/analyze")
def analyze(req: AnalyzeRequest):
    """
    Trả về cùng cấu trúc đầu ra như Cloud VLM API (văn bản nhận xét + dòng REGION
    hoặc JSON Rubric) dựa trên kết quả phát hiện của mô hình YOLOv8n tự huấn luyện.
    """
    t0 = time.time()
    out = _run_yolo(req.image, req.conf)
    text_pct = out["textPercent"]
    n_logo = len(out["logoBoxes"])
    n_text = len(out["textBoxes"])
    n_under = len(out["underlayBoxes"])

    # Chế độ chấm điểm Rubric 6 tiêu chí (trả JSON đúng schema ScoringService)
    if req.mode == "rubric":
        text_score = 8.0 if text_pct <= 20 else (6.0 if text_pct <= 35 else 4.0)
        brand_score = 7.5 if n_logo >= 1 else 3.5
        cta_score = 7.0 if n_under >= 1 else 4.5
        layout_score = 7.0 if (n_text <= 6 and text_pct <= 25) else 5.0
        total = round((6.5 * 0.2 + 6.0 * 0.2 + text_score * 0.15 + layout_score * 0.15 + brand_score * 0.15 + cta_score * 0.15), 2)
        rubric_json = {
            "scores": {
                "visual_impact": {"score": 6.5, "reason": f"Phát hiện {n_text} khối chữ và {n_logo} logo bằng mô hình tự huấn luyện.", "evidence": f"YOLOv8n detect {len(out['detections'])} vùng"},
                "message_clarity": {"score": 6.0, "reason": "Mô hình nhận diện vùng bố cục cơ bản (không đọc ngữ nghĩa sâu như VLM lớn).", "evidence": f"{n_text} vùng chữ"},
                "text_hierarchy": {"score": text_score, "reason": f"Tổng diện tích vùng chữ đo được là {text_pct}%.", "evidence": f"Ngưỡng chuẩn ≤ 20% (đo {text_pct}%)"},
                "layout_space": {"score": layout_score, "reason": f"Số lượng khối chữ phân bố: {n_text} khối.", "evidence": f"{n_text} khối text, {n_under} khung nền"},
                "brand_identity": {"score": brand_score, "reason": "Kiểm tra sự hiện diện của logo thương hiệu." if n_logo else "Chưa phát hiện rõ vùng logo.", "evidence": f"{n_logo} logo"},
                "cta_effectiveness": {"score": cta_score, "reason": "Kiểm tra vùng nền/nút nhấn (underlay)." if n_under else "Chưa thấy khối nền nút nổi bật.", "evidence": f"{n_under} vùng underlay"},
            },
            "total": total,
            "verdict": "Tốt, chỉ cần tinh chỉnh nhỏ" if total >= 7.5 else ("Trung bình, cần cải thiện" if total >= 6.0 else "Yếu, cần thiết kế lại"),
        }
        return {
            "model": "YOLOv8n-AdVision (Local)",
            "latencyMs": int((time.time() - t0) * 1000),
            "result": "```json\n" + json.dumps(rubric_json, ensure_ascii=False, indent=2) + "\n```",
            "meta": out,
        }

    # Chế độ phân tích hội thoại / khoanh vùng (trả văn bản + dòng REGION chuẩn)
    region_lines = []
    if text_pct > 20 and out["textBoxes"]:
        b = max(out["textBoxes"], key=lambda x: x["areaPercent"])
        region_lines.append(
            f'REGION {{"image":1,"type":"text","box":{json.dumps([b["box"][0], b["box"][1], round(b["box"][2] - b["box"][0], 4), round(b["box"][3] - b["box"][1], 4)])},"issue":"Vùng chữ chiếm diện tích lớn (tổng {text_pct}%, vượt ngưỡng 20%).","fix":"Rút gọn câu chữ hoặc giảm cỡ chữ phụ để tạo khoảng thở."}}'
        )
    if n_logo == 0:
        region_lines.append(
            'REGION {"image":1,"type":"brand","box":null,"issue":"Mô hình tự huấn luyện chưa phát hiện rõ logo thương hiệu trên ảnh.","fix":"Đặt logo ở góc trên rõ nét với khoảng cách an toàn."}'
        )
    elif out["logoBoxes"]:
        b = out["logoBoxes"][0]
        region_lines.append(
            f'REGION {{"image":1,"type":"brand","box":{json.dumps([b["box"][0], b["box"][1], round(b["box"][2] - b["box"][0], 4), round(b["box"][3] - b["box"][1], 4)])},"issue":"Vị trí logo được mô hình YOLOv8n nhận diện (độ tin cậy {b["confidence"]}).","fix":"Kiểm tra độ tách biệt màu của logo so với nền xung quanh."}}'
        )
    if n_under == 0:
        region_lines.append(
            'REGION {"image":1,"type":"cta","box":null,"issue":"Chưa phát hiện khối nền nút kêu gọi hành động (underlay/CTA) tách biệt.","fix":"Thêm khung nút CTA có độ tương phản cao (≥ 4.5:1) ở vùng dưới ảnh."}'
        )

    strengths = []
    if text_pct <= 20:
        strengths.append(f"- **Mật độ chữ:** Tổng diện tích các vùng chữ đo được khoảng **{text_pct}%**, nằm trong ngưỡng an toàn dưới 20%.")
    if n_logo >= 1:
        strengths.append(f"- **Nhận diện thương hiệu:** Phát hiện được **{n_logo} vùng logo** trên bố cục.")
    if n_under >= 1:
        strengths.append(f"- **Khung nhấn / CTA:** Phát hiện **{n_under} vùng nền chữ/CTA** giúp tách nội dung khỏi ảnh nền.")
    if not strengths:
        strengths.append("- **Bố cục tổng thể:** Ảnh giữ được khung hình rõ ràng, có thể tiếp tục tinh chỉnh các thành phần chữ và nút bấm.")

    weaknesses = []
    if text_pct > 20:
        weaknesses.append(f"- **Quá tải chữ:** Tổng diện tích chữ ước đạt **{text_pct}%** (vượt ngưỡng 20% của Meta/Google Ads).")
    if n_logo == 0:
        weaknesses.append("- **Thiếu điểm nhấn logo:** Mô hình chưa nhận diện được logo rõ ràng trên ảnh.")
    if n_under == 0:
        weaknesses.append("- **Thiếu khối nền CTA:** Chưa thấy khung nền tách biệt cho lời kêu gọi hành động.")
    if not weaknesses:
        weaknesses.append("- **Giới hạn nhận xét ngữ nghĩa:** Mô hình tự huấn luyện chỉ đánh giá được vị trí và diện tích thành phần, chưa phân tích sâu thông điệp tiếp thị như VLM lớn.")

    lines = [
        f"Kết quả phân tích từ **mô hình tự huấn luyện cục bộ (YOLOv8n-AdVision)** cho ảnh `{out['w']}x{out['h']}`:",
        f"- **Thành phần phát hiện:** {n_text} vùng chữ (tổng **{text_pct}%** diện tích), {n_logo} logo, {n_under} khung nền/CTA.",
        "**Điểm làm tốt:**",
        *strengths,
        "**Điểm cần lưu ý:**",
        *weaknesses,
        "Bạn có thể bấm **Chấm điểm chi tiết**, **Khoanh vùng lỗi** hoặc tắt chế độ mô hình cục bộ trong Cài đặt để đối chiếu với Cloud VLM API.",
        *region_lines,
    ]
    return {
        "model": "YOLOv8n-AdVision (Local)",
        "latencyMs": int((time.time() - t0) * 1000),
        "result": "\n".join(lines),
        "meta": out,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
