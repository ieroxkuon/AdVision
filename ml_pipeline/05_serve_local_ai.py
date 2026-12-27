"""
Local AI inference and layout-aware image optimization server (FastAPI).
Runs on the local machine (port 8000) and can be exposed via Cloudflare Tunnel
when connecting from the Vercel frontend.

Endpoints:
  GET  /health   - Server and model readiness status
  POST /detect   - Bounding boxes (logo, text, underlay) + union-mask text density
  POST /classify - 3-class layout/text density classification with softmax probabilities
  POST /optimize - Layout-aware image optimization guided by detector boxes + Before/After metrics
  POST /analyze  - AdVision-compatible analysis output (overview / rubric / regions)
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
EDA_JSON = os.path.join(BASE_DIR, "dataset", "eda_summary.json")

DET_CANDIDATES = [
    ("YOLOv8s-AdVision", os.path.join(RUNS_DIR, "detector_yolov8s_ft", "weights", "best.pt")),
    ("YOLOv8n-AdVision", os.path.join(RUNS_DIR, "detector_yolov8n_ft", "weights", "best.pt")),
    ("YOLO26s-AdVision", os.path.join(RUNS_DIR, "detector_yolo26s_ft", "weights", "best.pt")),
    ("YOLO26n-AdVision", os.path.join(RUNS_DIR, "detector_yolo26n_ft", "weights", "best.pt")),
    ("YOLO11s-AdVision", os.path.join(RUNS_DIR, "detector_yolo11s_ft", "weights", "best.pt")),
]
CLF_CANDIDATES = [
    ("EfficientNetV2-S", os.path.join(RUNS_DIR, "classifier_efficientnet_v2_s", "best_classifier.pt")),
    ("ConvNeXt-Tiny", os.path.join(RUNS_DIR, "classifier_convnext_tiny", "best_classifier.pt")),
    ("EfficientNet-B0", os.path.join(RUNS_DIR, "classifier_efficientnet_b0", "best_classifier.pt")),
    ("MobileNetV3-Small", os.path.join(RUNS_DIR, "classifier_mobilenet_v3_small", "best_classifier.pt")),
]

def _load_default_labels():
    classes = ["thap_toi_gian", "trung_binh_can_bang", "cao_nhieu_chu"]
    labels_vi = ["Thấp / Tối giản (≤7.8%)", "Trung bình / Cân bằng (7.8–10.4%)", "Cao / Nhiều chữ (>10.4%)"]
    if os.path.exists(EDA_JSON):
        try:
            with open(EDA_JSON, "r", encoding="utf-8") as f:
                eda = json.load(f)
            classes = eda.get("cnn_classes", classes)
            labels_vi = eda.get("cnn_labels_vi", labels_vi)
        except Exception:
            pass
    return classes, {c: v for c, v in zip(classes, labels_vi)}

_default_classes, CNN_LABELS_VI = _load_default_labels()

app = FastAPI(title="AdVision Local AI Server", version="4.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
_det_model, _det_name = None, ""
_clf_model, _clf_name = None, ""
_clf_classes = list(_default_classes)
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


def _build_classifier_arch(arch: str, num_classes: int):
    if arch == "efficientnet_v2_s":
        m = models.efficientnet_v2_s(weights=None)
        m.classifier[1] = nn.Linear(m.classifier[1].in_features, num_classes)
        return m
    if arch == "convnext_tiny":
        m = models.convnext_tiny(weights=None)
        m.classifier[2] = nn.Linear(m.classifier[2].in_features, num_classes)
        return m
    if arch == "efficientnet_b0":
        m = models.efficientnet_b0(weights=None)
        m.classifier[1] = nn.Linear(m.classifier[1].in_features, num_classes)
        return m
    m = models.mobilenet_v3_small(weights=None)
    m.classifier[3] = nn.Linear(m.classifier[3].in_features, num_classes)
    return m


def get_classifier():
    global _clf_model, _clf_name, _clf_classes
    if _clf_model is None:
        for name, path in CLF_CANDIDATES:
            if os.path.exists(path):
                ckpt = torch.load(path, map_location=_device, weights_only=True)
                arch = ckpt.get("model_arch", "efficientnet_v2_s")
                num_classes = ckpt.get("num_classes", 3)
                model = _build_classifier_arch(arch, num_classes)
                model.load_state_dict(ckpt["state_dict"])
                model.to(_device).eval()
                _clf_classes = ckpt.get("class_names", _clf_classes)
                if ckpt.get("labels_vi"):
                    for c, v in zip(_clf_classes, ckpt["labels_vi"]):
                        CNN_LABELS_VI[c] = v
                _clf_model = model
                _clf_name = name
                break
    return _clf_model, _clf_name


def _image_metrics(img_bgr: np.ndarray) -> dict:
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(np.mean(gray))
    contrast_std = float(np.std(gray))
    sat_mean = float(np.mean(hsv[:, :, 1]))
    p10 = float(np.percentile(gray, 10)) / 255.0
    p90 = float(np.percentile(gray, 90)) / 255.0

    def _lin(v):
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4

    l1, l2 = _lin(p90), _lin(p10)
    wcag_proxy = (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)
    return {
        "brightness": round(brightness, 1),
        "contrastStd": round(contrast_std, 1),
        "sharpness": round(sharpness, 1),
        "saturationMean": round(sat_mean, 1),
        "wcagProxy": round(wcag_proxy, 2),
    }


def _find_best_crop_window(w: int, h: int, target_ratio: float, boxes: list) -> tuple:
    """Sliding-window safe crop maximizing preserved weighted area of logo/text/underlay."""
    cur_r = w / float(h)
    if cur_r > target_ratio:
        crop_w, crop_h = int(round(h * target_ratio)), h
        max_x = max(0, w - crop_w)
        candidates = [(int(x), 0) for x in np.linspace(0, max_x, 25)] if max_x > 0 else [(0, 0)]
    else:
        crop_w, crop_h = w, int(round(w / target_ratio))
        max_y = max(0, h - crop_h)
        candidates = [(0, int(y)) for y in np.linspace(0, max_y, 25)] if max_y > 0 else [(0, 0)]

    if not boxes:
        cx, cy = (w - crop_w) // 2, (h - crop_h) // 2
        return cx, cy, cx + crop_w, cy + crop_h

    weight_map = {"logo": 2.2, "text": 1.6, "underlay": 1.0}
    best_score = -1.0
    best_xy = ((w - crop_w) // 2, (h - crop_h) // 2)
    center_x, center_y = (w - crop_w) * 0.5, (h - crop_h) * 0.5

    for x0, y0 in candidates:
        x1, y1 = x0 + crop_w, y0 + crop_h
        score = 0.0
        for b in boxes:
            bx1, by1, bx2, by2 = b["box"][0] * w, b["box"][1] * h, b["box"][2] * w, b["box"][3] * h
            ix = max(0.0, min(x1, bx2) - max(x0, bx1))
            iy = max(0.0, min(y1, by2) - max(y0, by1))
            area = max(1.0, (bx2 - bx1) * (by2 - by1))
            cov = (ix * iy) / area
            wt = weight_map.get(b.get("label"), 1.0)
            score += wt * cov * area
        # Tie-breaker toward balanced center framing
        dist_penalty = 0.0005 * (abs(x0 - center_x) + abs(y0 - center_y))
        score -= dist_penalty
        if score > best_score:
            best_score = score
            best_xy = (x0, y0)

    bx, by = best_xy
    return bx, by, bx + crop_w, by + crop_h


def _smart_optimize_bgr(img_bgr: np.ndarray, det: dict, target_ratio: Optional[str] = None) -> tuple:
    """
    Layout-aware optimization pipeline guided by trained detector bounding boxes:
      1. Adaptive exposure correction (gamma) only when under/over-exposed.
      2. Mild Gray-World white balance blend if a strong color cast is detected.
      3. CLAHE local contrast enhancement on LAB L-channel (hue-preserving).
      4. Adaptive HSV saturation enhancement (avoids clipping vivid ads).
      5. Mild edge-preserving bilateral denoise + controlled Unsharp Mask.
      6. Soft layout-aware focus mask guided by detected text/logo/underlay boxes.
      7. Sliding-window Smart Safe-Crop when target_ratio is specified.
    """
    actions = []
    out = img_bgr.copy()
    gray0 = cv2.cvtColor(out, cv2.COLOR_BGR2GRAY)
    mean_l = float(np.mean(gray0))

    # 1. Adaptive gamma exposure correction
    if mean_l < 98.0:
        gamma = float(np.clip(np.log(120.0 / 255.0) / np.log(max(mean_l, 25.0) / 255.0), 0.72, 0.92))
        lut = np.array([((i / 255.0) ** gamma) * 255 for i in range(256)], dtype=np.uint8)
        out = cv2.LUT(out, lut)
        actions.append(f"Tự động bù sáng Gamma (γ={gamma:.2f}) cho vùng ảnh thiếu sáng")
    elif mean_l > 195.0:
        gamma = float(np.clip(np.log(170.0 / 255.0) / np.log(min(mean_l, 240.0) / 255.0), 1.08, 1.32))
        lut = np.array([((i / 255.0) ** gamma) * 255 for i in range(256)], dtype=np.uint8)
        out = cv2.LUT(out, lut)
        actions.append(f"Tự động giảm chói Gamma (γ={gamma:.2f}) để giữ chi tiết vùng sáng")

    # 2. Mild Gray-World white balance only if channels strongly diverge
    b_m, g_m, r_m = [float(np.mean(out[:, :, i])) for i in range(3)]
    avg_m = (b_m + g_m + r_m) / 3.0
    max_dev = max(abs(b_m - avg_m), abs(g_m - avg_m), abs(r_m - avg_m)) / max(1.0, avg_m)
    if max_dev > 0.14:
        wb = out.astype(np.float32)
        for idx, ch_m in enumerate((b_m, g_m, r_m)):
            scale = np.clip(avg_m / max(1.0, ch_m), 0.88, 1.12)
            wb[:, :, idx] *= scale
        out = np.clip(cv2.addWeighted(out.astype(np.float32), 0.65, wb, 0.35, 0), 0, 255).astype(np.uint8)
        actions.append("Cân bằng trắng nhẹ (Gray-World blend) khử ám màu")

    before_metrics = _image_metrics(img_bgr)
    pre_wcag = before_metrics["wcagProxy"]

    # 3. Adaptive CLAHE on LAB L-channel (lighter on already high-contrast ads)
    lab = cv2.cvtColor(out, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    clip = 2.1 if pre_wcag < 5.5 else (1.6 if pre_wcag < 8.0 else 1.15)
    blend_eq = 0.55 if pre_wcag < 5.5 else (0.38 if pre_wcag < 8.0 else 0.22)
    clahe = cv2.createCLAHE(clipLimit=clip, tileGridSize=(8, 8))
    l_eq = clahe.apply(l_ch)
    l_blend = cv2.addWeighted(l_ch, 1.0 - blend_eq, l_eq, blend_eq, 0)
    out = cv2.cvtColor(cv2.merge([l_blend, a_ch, b_ch]), cv2.COLOR_LAB2BGR)
    actions.append(f"Cân bằng tương phản thích nghi CLAHE (clip={clip}, kênh L)")

    # 4. Adaptive HSV saturation
    hsv = cv2.cvtColor(out, cv2.COLOR_BGR2HSV).astype(np.float32)
    sat_mean = float(np.mean(hsv[:, :, 1]))
    sat_gain = 1.12 if sat_mean < 85 else (1.07 if sat_mean < 130 else 1.02)
    if sat_gain > 1.02:
        hsv[:, :, 1] = np.clip(hsv[:, :, 1] * sat_gain, 0, 255)
        out = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)
        actions.append(f"Tăng độ tươi màu thích nghi (+{int(round((sat_gain - 1) * 100))}% Saturation)")

    # 5. Mild bilateral denoise + unsharp mask
    denoised = cv2.bilateralFilter(out, d=5, sigmaColor=22, sigmaSpace=22)
    blur = cv2.GaussianBlur(denoised, (0, 0), sigmaX=1.15)
    out = cv2.addWeighted(denoised, 1.28, blur, -0.28, 0)
    sharp_base = out.copy()
    actions.append("Khử nhiễu bảo toàn biên (Bilateral) và tăng nét (Unsharp Mask)")

    # 6. Layout-aware focus & text legibility mask (adaptive dim avoids crushing contrast)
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
        f_out = out.astype(np.float32)
        dim_factor = 0.91 if pre_wcag < 6.0 else 0.96
        dimmed = f_out * dim_factor
        boost_gain = 1.08 if pre_wcag < 6.5 else 1.04
        boosted = np.clip((f_out - 128.0) * boost_gain + 128.0, 0, 255)
        out = np.clip(boosted * soft_mask + dimmed * (1.0 - soft_mask), 0, 255).astype(np.uint8)
        # Metric guard: avoid degrading contrast on already high-contrast ads
        after_mask = _image_metrics(out)
        if after_mask["wcagProxy"] < pre_wcag - 0.15:
            out = cv2.addWeighted(sharp_base, 0.70, img_bgr, 0.30, 0)
            actions.append("Bảo vệ độ tương phản gốc (giảm cường độ mặt nạ vùng nền)")
        else:
            actions.append(f"Tăng độ nổi bật cho {len(protect_boxes)} vùng chữ/logo/CTA do mô hình phát hiện")

    # 7. Smart Safe-Crop
    ratio_map = {"1:1": 1.0, "4:5": 0.8, "9:16": 9.0 / 16.0, "16:9": 16.0 / 9.0}
    if target_ratio in ratio_map:
        tr = ratio_map[target_ratio]
        cur_r = w / float(h)
        if abs(cur_r - tr) > 0.04:
            x1, y1, x2, y2 = _find_best_crop_window(w, h, tr, protect_boxes)
            out = out[y1:y2, x1:x2]
            actions.append(f"Smart Safe-Crop về tỷ lệ {target_ratio} (tối đa hóa vùng logo & chữ được giữ lại)")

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
        "modelReady": det_ready,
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
        layout_score = 7.5 if (clf and clf["classId"] == 0) else (6.5 if (clf and clf["classId"] == 1) else 4.5)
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
