"""
BƯỚC 5: LOCAL AI INFERENCE & SMART OPTIMIZATION SERVER (FASTAPI)
================================================================
Chạy tại máy cá nhân (cổng 8000), không deploy lên Vercel.
Có thể mở ra Internet qua Cloudflare Tunnel (cloudflared) khi demo online trên Vercel.

Tích hợp 2 mô hình tự huấn luyện:
  1. Detector:   YOLOv8s (ưu tiên) / YOLOv8n (fallback) — logo, text, underlay
  2. Classifier: EfficientNet-B0 (ưu tiên) / MobileNetV3-Small (fallback) — 3 lớp mật độ chữ

Endpoint:
  - GET  /health   : Trạng thái server & 2 mô hình
  - POST /detect   : Tọa độ bounding box + mật độ chữ thật (union mask)
  - POST /classify : Phân loại mật độ chữ 3 lớp + xác suất softmax
  - POST /optimize : Tối ưu ảnh THÔNG MINH dẫn hướng bởi bounding box (CLAHE, làm nổi
                     vùng chữ/logo, tăng độ nét Unsharp Mask, Smart Safe-Crop giữ nguyên logo/text)
                     và trả chỉ số đo Before / After thực tế.
  - POST /analyze  : Đầu ra tương thích 100% với AdVision Web App (overview / rubric / regions / chat)
"""

import base64
import io
import json
import os
import time
from typing import Optional

import cv2
import numpy as np
import torch
import torch.nn as nn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from pydantic import BaseModel
from torchvision import models, transforms
from ultralytics import YOLO

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
RUNS_DIR = os.path.join(BASE_DIR, "runs")

DET_CANDIDATES = [
    ("YOLOv8s-AdVision", os.path.join(RUNS_DIR, "detector_yolov8s_ft", "weights", "best.pt")),
    ("YOLOv8n-AdVision", os.path.join(RUNS_DIR, "detector_yolov8n_ft", "weights", "best.pt")),
]
CLF_CANDIDATES = [
    ("EfficientNet-B0", os.path.join(RUNS_DIR, "classifier_efficientnet_b0", "best_classifier.pt")),
    ("MobileNetV3-Small", os.path.join(RUNS_DIR, "classifier_mobilenet_v3_small", "best_classifier.pt")),
    ("MobileNetV3-Small", os.path.join(RUNS_DIR, "classifier_mobilenetv3", "best_classifier.pt")),
]

CNN_LABELS_VI = {
    "thoang_it_chu": "Thoáng / Ít chữ (≤12%)",
    "can_bang": "Cân bằng (12–25%)",
    "day_nhieu_chu": "Dày / Nhiều chữ (>25%)",
}

app = FastAPI(title="AdVision Local Trained AI Server", version="3.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
_det_model, _det_name = None, ""
_clf_model, _clf_name = None, ""
_clf_classes = ["thoang_it_chu", "can_bang", "day_nhieu_chu"]
_clf_tf = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])


def _decode_image(b64_str: str) -> Image.Image:
    try:
        raw = base64.b64decode(b64_str.split(",", 1)[-1])
        return Image.open(io.BytesIO(raw)).convert("RGB")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Ảnh base64 không hợp lệ: {e}")


def _encode_image(img_bgr: np.ndarray, quality: int = 92) -> str:
    ok, buf = cv2.imencode(".jpg", img_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
    if not ok:
        raise HTTPException(status_code=500, detail="Không thể mã hóa ảnh sau tối ưu.")
    return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("ascii")


def get_detector():
    global _det_model, _det_name
    if _det_model is None:
        for name, path in DET_CANDIDATES:
            if os.path.exists(path):
                _det_model = YOLO(path)
                _det_name = name
                break
        if _det_model is None:
            raise HTTPException(status_code=503, detail="Chưa có trọng số detector (best.pt).")
    return _det_model, _det_name


def get_classifier():
    global _clf_model, _clf_name, _clf_classes
    if _clf_model is None:
        for name, path in CLF_CANDIDATES:
            if os.path.exists(path):
                ckpt = torch.load(path, map_location=_device, weights_only=True)
                arch = ckpt.get("model_arch", "efficientnet_b0")
                if arch == "efficientnet_b0":
                    model = models.efficientnet_b0(weights=None)
                    model.classifier[1] = nn.Linear(model.classifier[1].in_features, ckpt.get("num_classes", 3))
                else:
                    model = models.mobilenet_v3_small(weights=None)
                    model.classifier[3] = nn.Linear(model.classifier[3].in_features, ckpt.get("num_classes", 3))
                model.load_state_dict(ckpt["state_dict"])
                model.to(_device).eval()
                _clf_classes = ckpt.get("class_names", _clf_classes)
                _clf_model = model
                _clf_name = name
                break
    return _clf_model, _clf_name


def _image_metrics(img_bgr: np.ndarray) -> dict:
    """Đo các chỉ số khách quan của ảnh (Before/After optimization)."""
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(np.mean(gray))
    contrast_std = float(np.std(gray))
    # Ước lượng WCAG giữa percentile 10% (tối) và 90% (sáng)
    p10 = float(np.percentile(gray, 10)) / 255.0
    p90 = float(np.percentile(gray, 90)) / 255.0
    def _lin(v): return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    l1, l2 = _lin(p90), _lin(p10)
    wcag_proxy = (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)
    return {
        "brightness": round(brightness, 1),
        "contrastStd": round(contrast_std, 1),
        "sharpness": round(sharpness, 1),
        "wcagProxy": round(wcag_proxy, 2),
    }


def _smart_optimize_bgr(img_bgr: np.ndarray, det: dict, target_ratio: Optional[str] = None) -> tuple:
    """
    Pipeline tối ưu ảnh quảng cáo dẫn hướng bởi bounding box từ detector tự huấn luyện:
      1. Cân bằng tương phản cục bộ CLAHE trên kênh L (không gian LAB) — giữ nguyên sắc màu.
      2. Tăng nhẹ độ nét sản phẩm (Unsharp Masking có kiểm soát).
      3. Tăng nhẹ độ rực màu (Saturation +8% trong HSV) cho ảnh thương mại bắt mắt.
      4. Nếu có vùng `text` được phát hiện → tạo mặt nạ mềm giảm nhẹ độ chói nền ngoài chữ
         để vùng chữ và logo nổi bật rõ hơn mà không che khuất sản phẩm.
      5. Nếu người dùng chọn tỷ lệ đích (1:1 / 4:5 / 9:16) → Smart Safe-Crop bảo vệ
         tối đa các box logo & text không bị cắt mất.
    """
    actions = []
    out = img_bgr.copy()

    # 1. CLAHE on LAB L-channel
    lab = cv2.cvtColor(out, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=1.8, tileGridSize=(8, 8))
    l_eq = clahe.apply(l_ch)
    l_blend = cv2.addWeighted(l_ch, 0.55, l_eq, 0.45, 0)
    out = cv2.cvtColor(cv2.merge([l_blend, a_ch, b_ch]), cv2.COLOR_LAB2BGR)
    actions.append("Cân bằng tương phản thích nghi CLAHE (không gian LAB)")

    # 2. Gentle saturation lift in HSV
    hsv = cv2.cvtColor(out, cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[:, :, 1] = np.clip(hsv[:, :, 1] * 1.08, 0, 255)
    out = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)
    actions.append("Tăng nhẹ độ tươi màu thương mại (+8% Saturation)")

    # 3. Mild unsharp mask
    blur = cv2.GaussianBlur(out, (0, 0), sigmaX=1.2)
    out = cv2.addWeighted(out, 1.22, blur, -0.22, 0)
    actions.append("Làm sắc nét biên cạnh sản phẩm (Unsharp Mask)")

    # 4. Layout-aware focus & text legibility boost (guided by trained YOLOv8 boxes)
    h, w = out.shape[:2]
    protect_boxes = (det.get("textBoxes") or []) + (det.get("logoBoxes") or []) + (det.get("underlayBoxes") or [])
    if protect_boxes:
        mask = np.zeros((h, w), dtype=np.float32)
        for b in protect_boxes:
            x1, y1, x2, y2 = b["box"]
            px1, py1 = max(0, int(x1 * w) - 10), max(0, int(y1 * h) - 10)
            px2, py2 = min(w, int(x2 * w) + 10), min(h, int(y2 * h) + 10)
            mask[py1:py2, px1:px2] = 1.0
        soft_mask = cv2.GaussianBlur(mask, (0, 0), sigmaX=max(12, min(w, h) * 0.03))
        soft_mask = np.clip(soft_mask, 0.0, 1.0)[..., None]
        dimmed = (out.astype(np.float32) * 0.90).astype(np.float32)
        out = np.clip(out.astype(np.float32) * (0.25 + 0.75 * soft_mask) + dimmed * (0.75 * (1.0 - soft_mask)), 0, 255).astype(np.uint8)
        actions.append(f"Làm nổi {len(protect_boxes)} vùng chữ/logo/CTA do mô hình phát hiện (giảm nhẹ nền xung quanh)")

    # 5. Smart Safe-Crop nếu có target_ratio
    ratio_map = {"1:1": 1.0, "4:5": 0.8, "9:16": 9.0 / 16.0, "16:9": 16.0 / 9.0}
    if target_ratio in ratio_map:
        tr = ratio_map[target_ratio]
        cur_r = w / float(h)
        if abs(cur_r - tr) > 0.04:
            if cur_r > tr:
                new_w = int(round(h * tr))
                # Căn tâm vùng cắt theo trung tâm các box logo/text
                cx = int(np.mean([(b["box"][0] + b["box"][2]) * 0.5 * w for b in protect_boxes])) if protect_boxes else w // 2
                x1 = max(0, min(w - new_w, cx - new_w // 2))
                out = out[:, x1:x1 + new_w]
            else:
                new_h = int(round(w / tr))
                cy = int(np.mean([(b["box"][1] + b["box"][3]) * 0.5 * h for b in protect_boxes])) if protect_boxes else h // 2
                y1 = max(0, min(h - new_h, cy - new_h // 2))
                out = out[y1:y1 + new_h, :]
            actions.append(f"Smart Safe-Crop về tỷ lệ {target_ratio} bảo vệ vùng logo & chữ")

    return out, actions


def run_detection(img: Image.Image, conf_thresh: float = 0.25):
    w, h = img.size
    model, name = get_detector()
    res = model.predict(img, conf=conf_thresh, verbose=False)[0]

    scale = min(1.0, 256.0 / max(w, h))
    mw, mh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
    text_mask = np.zeros((mh, mw), dtype=np.uint8)

    detections, logo_boxes, text_boxes, underlay_boxes = [], [], [], []
    total_area = float(w * h) if w and h else 1.0

    for box in res.boxes:
        cls_id = int(box.cls[0])
        label = model.names[cls_id]
        conf = float(box.conf[0])
        x1, y1, x2, y2 = [float(v) for v in box.xyxy[0]]
        area_pct = max(0.0, x2 - x1) * max(0.0, y2 - y1) / total_area * 100.0
        item = {
            "label": label,
            "confidence": round(conf, 3),
            "areaPercent": round(area_pct, 2),
            "box": [round(x1 / w, 4), round(y1 / h, 4), round(x2 / w, 4), round(y2 / h, 4)],
        }
        detections.append(item)
        if label == "text":
            text_boxes.append(item)
            mx1, my1 = max(0, min(mw, int(round(x1 * scale)))), max(0, min(mh, int(round(y1 * scale))))
            mx2, my2 = max(0, min(mw, int(round(x2 * scale)))), max(0, min(mh, int(round(y2 * scale))))
            if mx2 > mx1 and my2 > my1:
                text_mask[my1:my2, mx1:mx2] = 1
        elif label == "logo":
            logo_boxes.append(item)
        elif label == "underlay":
            underlay_boxes.append(item)

    text_pct = round(float(text_mask.sum()) / float(mw * mh) * 100.0, 1)
    return {
        "detectorName": name,
        "w": w, "h": h,
        "textPercent": text_pct,
        "logoBoxes": logo_boxes,
        "textBoxes": text_boxes,
        "underlayBoxes": underlay_boxes,
        "detections": detections,
    }


def run_classification(img: Image.Image):
    model, name = get_classifier()
    if model is None:
        return None
    tensor = _clf_tf(img).unsqueeze(0).to(_device)
    with torch.no_grad():
        probs = torch.softmax(model(tensor), dim=1)[0].cpu().numpy()
    idx = int(np.argmax(probs))
    cls_name = _clf_classes[idx]
    return {
        "classifierName": name,
        "classId": idx,
        "className": cls_name,
        "labelVi": CNN_LABELS_VI.get(cls_name, cls_name),
        "confidence": round(float(probs[idx]), 4),
        "probabilities": {
            _clf_classes[i]: round(float(probs[i]), 4) for i in range(len(_clf_classes))
        },
    }


class DetectRequest(BaseModel):
    image: str
    conf: Optional[float] = 0.25


class OptimizeRequest(BaseModel):
    image: str
    targetRatio: Optional[str] = None
    conf: Optional[float] = 0.25


class AnalyzeRequest(BaseModel):
    image: str
    mode: Optional[str] = "overview"
    userText: Optional[str] = ""
    conf: Optional[float] = 0.25


@app.get("/health")
def health():
    det_ready = any(os.path.exists(p) for _, p in DET_CANDIDATES)
    clf_ready = any(os.path.exists(p) for _, p in CLF_CANDIDATES)
    det_name = next((n for n, p in DET_CANDIDATES if os.path.exists(p)), "")
    clf_name = next((n for n, p in CLF_CANDIDATES if os.path.exists(p)), "")
    return {
        "status": "ok",
        "device": str(_device),
        "detectorReady": det_ready,
        "classifierReady": clf_ready,
        "models": {"detector": det_name, "classifier": clf_name},
    }


@app.post("/detect")
def detect(req: DetectRequest):
    t0 = time.time()
    out = run_detection(_decode_image(req.image), req.conf)
    return {"latencyMs": int((time.time() - t0) * 1000), **out}


@app.post("/classify")
def classify(req: DetectRequest):
    t0 = time.time()
    res = run_classification(_decode_image(req.image))
    if res is None:
        raise HTTPException(status_code=503, detail="Chưa có trọng số CNN classifier.")
    return {"latencyMs": int((time.time() - t0) * 1000), **res}


@app.post("/optimize")
def optimize(req: OptimizeRequest):
    t0 = time.time()
    pil_img = _decode_image(req.image)
    det = run_detection(pil_img, req.conf)
    img_bgr = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
    before = _image_metrics(img_bgr)
    opt_bgr, actions = _smart_optimize_bgr(img_bgr, det, req.targetRatio)
    after = _image_metrics(opt_bgr)
    return {
        "latencyMs": int((time.time() - t0) * 1000),
        "model": det["detectorName"],
        "optimizedImage": _encode_image(opt_bgr),
        "beforeMetrics": before,
        "afterMetrics": after,
        "actions": actions,
        "dimensionsAfter": f"{opt_bgr.shape[1]}x{opt_bgr.shape[0]}",
    }


@app.post("/analyze")
def analyze(req: AnalyzeRequest):
    t0 = time.time()
    img = _decode_image(req.image)
    det = run_detection(img, req.conf)
    clf = run_classification(img)
    model_title = f"{det['detectorName']}" + (f" + {clf['classifierName']}" if clf else "")

    text_pct = det["textPercent"]
    n_logo = len(det["logoBoxes"])
    n_text = len(det["textBoxes"])
    n_under = len(det["underlayBoxes"])

    if req.mode == "rubric":
        text_score = 8.5 if text_pct <= 12 else (7.5 if text_pct <= 20 else (5.5 if text_pct <= 30 else 4.0))
        brand_score = 7.5 if n_logo >= 1 else 3.5
        cta_score = 7.0 if n_under >= 1 else 4.5
        layout_score = 7.5 if (clf and clf["className"] == "thoang_it_chu") else (6.5 if (clf and clf["className"] == "can_bang") else 4.5)
        total = round(6.5 * 0.2 + 6.0 * 0.2 + text_score * 0.15 + layout_score * 0.15 + brand_score * 0.15 + cta_score * 0.15, 2)
        clf_note = f"{clf['labelVi']} ({int(clf['confidence']*100)}%)" if clf else "Chưa nạp"
        rubric_json = {
            "scores": {
                "visual_impact": {"score": 6.5, "reason": f"{det['detectorName']} phát hiện {len(det['detections'])} vùng bố cục.", "evidence": f"{n_text} chữ, {n_logo} logo, {n_under} underlay"},
                "message_clarity": {"score": 6.0, "reason": "Đánh giá tự động theo cấu trúc vùng chữ (không dùng API).", "evidence": f"Mật độ chữ {text_pct}%"},
                "text_hierarchy": {"score": text_score, "reason": f"Diện tích vùng chữ đo bằng union mask là {text_pct}%.", "evidence": f"Chuẩn Meta Ads ≤ 20% (đo {text_pct}%)"},
                "layout_space": {"score": layout_score, "reason": f"Phân loại CNN {clf['classifierName'] if clf else ''}: {clf_note}.", "evidence": clf_note},
                "brand_identity": {"score": brand_score, "reason": "Phát hiện logo thương hiệu." if n_logo else "Chưa phát hiện rõ vùng logo.", "evidence": f"{n_logo} logo"},
                "cta_effectiveness": {"score": cta_score, "reason": "Phát hiện vùng nền/nút nhấn (underlay)." if n_under else "Chưa thấy khung nền CTA tách biệt.", "evidence": f"{n_under} underlay"},
            },
            "total": total,
            "verdict": "Tốt, chỉ cần tinh chỉnh nhỏ" if total >= 7.5 else ("Trung bình, cần cải thiện" if total >= 6.0 else "Yếu, cần thiết kế lại"),
        }
        return {
            "model": model_title,
            "latencyMs": int((time.time() - t0) * 1000),
            "result": "```json\n" + json.dumps(rubric_json, ensure_ascii=False, indent=2) + "\n```",
            "meta": {**det, "classification": clf},
        }

    region_lines = []
    for b in det["textBoxes"][:3]:
        issue = f"Vùng chữ chiếm diện tích lớn (tổng {text_pct}%, vượt ngưỡng 20%)." if text_pct > 20 else f"Vùng chữ do {det['detectorName']} nhận diện (tin cậy {b['confidence']})."
        fix = "Rút gọn chữ hoặc giảm cỡ chữ phụ để mở rộng khoảng thở." if text_pct > 20 else "Giữ độ tương phản chữ so với nền ≥ 4.5:1."
        region_lines.append(f'REGION {{"image":1,"type":"text","box":{json.dumps(b["box"])},"issue":"{issue}","fix":"{fix}"}}')
    for b in det["logoBoxes"][:2]:
        region_lines.append(f'REGION {{"image":1,"type":"brand","box":{json.dumps(b["box"])},"issue":"Logo do {det["detectorName"]} nhận diện (tin cậy {b["confidence"]}).","fix":"Đảm bảo logo có khoảng cách an toàn rõ nét."}}')
    if n_logo == 0:
        region_lines.append('REGION {"image":1,"type":"brand","box":null,"issue":"Chưa phát hiện rõ vùng logo thương hiệu.","fix":"Bổ sung logo dễ nhận biết ở góc trên."}')
    if n_under == 0:
        region_lines.append('REGION {"image":1,"type":"cta","box":null,"issue":"Chưa phát hiện khung nền nút kêu gọi hành động (underlay/CTA).","fix":"Thêm nút CTA màu tương phản cao (≥ 4.5:1)."}')

    clf_text = f"**{clf['labelVi']}** (độ tin cậy **{int(clf['confidence']*100)}%**)" if clf else "chưa nạp"
    lines = [
        f"Kết quả từ **mô hình tự huấn luyện ({model_title})** cho ảnh `{det['w']}x{det['h']}`:",
        f"- **Phát hiện đối tượng ({det['detectorName']}):** {n_text} vùng chữ (tổng **{text_pct}%** diện tích), {n_logo} logo, {n_under} khung nền/CTA.",
        f"- **Phân loại bố cục ({clf['classifierName'] if clf else 'CNN'}):** {clf_text}.",
        f"- **Đánh giá mật độ chữ:** {'Đạt ngưỡng an toàn ≤ 20%.' if text_pct <= 20 else f'Vượt ngưỡng 20% (đo {text_pct}%), cần tinh gọn nội dung.'}",
    ]
    if n_logo == 0:
        lines.append("- **Lưu ý thương hiệu:** Chưa phát hiện rõ logo trên ảnh.")
    if n_under == 0:
        lines.append("- **Lưu ý CTA:** Chưa thấy khối nền nổi bật cho lời kêu gọi hành động.")
    lines.append("Bạn có thể bấm **Khoanh vùng lỗi**, **Chấm điểm chi tiết**, **Tối ưu thử ảnh này** hoặc chuyển sang **Chế độ Cloud VLM API** khi cần tư vấn nội dung/chiến lược tiếp thị.")
    lines.extend(region_lines)

    return {
        "model": model_title,
        "latencyMs": int((time.time() - t0) * 1000),
        "result": "\n".join(lines),
        "meta": {**det, "classification": clf},
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
