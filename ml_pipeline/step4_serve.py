"""
BƯỚC 5: INFERENCE SERVER (FASTAPI) CHO MÔ HÌNH TỰ HUẤN LUYỆN
============================================================
Chạy tại máy cá nhân (cổng 8000), có thể mở ra Internet qua Cloudflare Tunnel
để bản web trên Vercel gọi về khi bật chế độ Local Trained Model.
"""

import base64
import io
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

app = FastAPI(title="AdVision Local YOLOv8n Inference Server", version="1.0.0")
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
    try:
        b64 = req.image.split(",", 1)[-1]
        raw = base64.b64decode(b64)
        img = Image.open(io.BytesIO(raw)).convert("RGB")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Ảnh base64 không hợp lệ: {e}")

    w, h = img.size
    total_area = float(w * h) if w and h else 1.0
    model = get_model()
    res = model.predict(img, conf=req.conf, verbose=False)[0]

    detections = []
    text_area = 0.0
    logo_count = 0
    underlay_count = 0

    for box in res.boxes:
        cls_id = int(box.cls[0])
        label = model.names[cls_id]
        conf = float(box.conf[0])
        x1, y1, x2, y2 = [float(v) for v in box.xyxy[0]]
        bw, bh = max(0.0, x2 - x1), max(0.0, y2 - y1)
        area_pct = (bw * bh) / total_area * 100.0
        if label == "text":
            text_area += bw * bh
        elif label == "logo":
            logo_count += 1
        elif label == "underlay":
            underlay_count += 1

        detections.append({
            "label": label,
            "confidence": round(conf, 3),
            "areaPercent": round(area_pct, 2),
            "box": [round(x1 / w, 4), round(y1 / h, 4), round(x2 / w, 4), round(y2 / h, 4)],
        })

    text_pct = round(min(100.0, (text_area / total_area) * 100.0), 1)
    return {
        "model": "YOLOv8n-AdVision",
        "latencyMs": int((time.time() - t0) * 1000),
        "dimensions": f"{w}x{h}",
        "textPercent": text_pct,
        "logoCount": logo_count,
        "underlayCount": underlay_count,
        "detections": detections,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
