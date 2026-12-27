"""
BƯỚC 4: ĐÁNH GIÁ TỔNG HỢP & SO SÁNH KHOA HỌC TRÊN TẬP TEST ĐỘC LẬP
===================================================================
1. Đánh giá tất cả detector đã huấn luyện (YOLOv8s FT, YOLOv8n FT, YOLOv8n Scratch) trên tập test.
2. Thu thập kết quả classifier CNN (EfficientNet-B0, MobileNetV3-Small).
3. Thực nghiệm đối chứng ĐO MẬT ĐỘ CHỮ:
   So sánh sai số MAE / RMSE giữa:
     - Thuật toán Heuristic cũ: Sobel 10×10 edge density
     - Mô hình tự huấn luyện tốt nhất (ưu tiên YOLOv8s, fallback YOLOv8n)
   đối chiếu với ground-truth bbox thật trên tập test!
4. Xuất benchmark_summary.json & biểu đồ 300 DPI phục vụ Chương 3.
"""

import csv
import json
import os

import cv2
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import torch
from ultralytics import YOLO

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "dataset")
DATA_YAML = os.path.join(DATA_DIR, "data.yaml")
CSV_PATH = os.path.join(DATA_DIR, "cnn_labels.csv")
RUNS_DIR = os.path.join(BASE_DIR, "runs")
ART_DIR = os.path.join(BASE_DIR, "artifacts", "evaluation")


def sobel_grid_text_pct(img_path: str) -> float:
    img = cv2.imread(img_path, cv2.IMREAD_GRAYSCALE)
    if img is None:
        return 0.0
    small = cv2.resize(img, (200, 200), interpolation=cv2.INTER_AREA)
    gx = cv2.Sobel(small, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(small, cv2.CV_32F, 0, 1, ksize=3)
    mag = np.sqrt(gx * gx + gy * gy)
    cells_hot = 0
    step = 20
    for r in range(10):
        for c in range(10):
            if float(np.mean(mag[r * step:(r + 1) * step, c * step:(c + 1) * step])) > 48.0:
                cells_hot += 1
    return float(cells_hot)


def yolo_union_text_pct(model: YOLO, img_path: str, conf: float = 0.25) -> float:
    res = model.predict(img_path, conf=conf, verbose=False)[0]
    h, w = res.orig_shape
    scale = min(1.0, 256.0 / max(w, h))
    mw, mh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
    mask = np.zeros((mh, mw), dtype=np.uint8)
    for box in res.boxes:
        if int(box.cls[0]) != 1:
            continue
        x1, y1, x2, y2 = [float(v) * scale for v in box.xyxy[0]]
        x1, y1 = max(0, min(mw, int(x1))), max(0, min(mh, int(y1)))
        x2, y2 = max(0, min(mw, int(x2))), max(0, min(mh, int(y2)))
        if x2 > x1 and y2 > y1:
            mask[y1:y2, x1:x2] = 1
    return float(mask.sum()) / float(mw * mh) * 100.0


def eval_detector(label: str, weights_path: str, device):
    model = YOLO(weights_path)
    m = model.val(data=DATA_YAML, split="test", device=device, workers=2)
    return {
        "name": label,
        "weights": weights_path,
        "precision": round(float(m.box.mp), 4),
        "recall": round(float(m.box.mr), 4),
        "mAP50": round(float(m.box.map50), 4),
        "mAP50_95": round(float(m.box.map), 4),
        "per_class_mAP50": {
            model.names[i]: round(float(v), 4) for i, v in enumerate(m.box.ap50)
        },
    }


def main():
    os.makedirs(ART_DIR, exist_ok=True)
    device = 0 if torch.cuda.is_available() else "cpu"
    summary = {"detectors": {}, "classifiers": {}, "text_density_benchmark": None}

    candidates = [
        ("yolov8s_ft", "YOLOv8s (Transfer Learning)", "detector_yolov8s_ft"),
        ("yolov8n_ft", "YOLOv8n (Transfer Learning)", "detector_yolov8n_ft"),
        ("yolov8n_scratch", "YOLOv8n (From Scratch)", "detector_yolov8n_scratch"),
    ]
    best_det_key, best_det_pt, best_det_label = None, None, None
    for key, label, folder in candidates:
        pt = os.path.join(RUNS_DIR, folder, "weights", "best.pt")
        if os.path.exists(pt):
            print(f"-> Đánh giá {label}...")
            res = eval_detector(label, pt, device)
            summary["detectors"][key] = res
            with open(os.path.join(RUNS_DIR, folder, "evaluation_metrics.json"), "w", encoding="utf-8") as f:
                json.dump(res, f, ensure_ascii=False, indent=2)
            if best_det_pt is None:
                best_det_key, best_det_pt, best_det_label = key, pt, label

    for c_key, c_folder in [
        ("efficientnet_b0", "classifier_efficientnet_b0"),
        ("mobilenet_v3_small", "classifier_mobilenet_v3_small"),
        ("mobilenetv3", "classifier_mobilenetv3"),
    ]:
        cj = os.path.join(RUNS_DIR, c_folder, "evaluation_metrics.json")
        if os.path.exists(cj):
            with open(cj, "r", encoding="utf-8") as f:
                summary["classifiers"][c_key] = json.load(f)

    # Đối chứng đo mật độ chữ: Sobel 10×10 vs Best Detector
    if best_det_pt and os.path.exists(CSV_PATH):
        print(f"-> Đối chứng đo mật độ chữ: Sobel 10×10 vs {best_det_label} vs Ground Truth...")
        best_model = YOLO(best_det_pt)
        gt_vals, sobel_vals, yolo_vals = [], [], []
        with open(CSV_PATH, "r", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                if row["split"] != "test":
                    continue
                img_p = os.path.join(DATA_DIR, row["image_path"])
                if not os.path.exists(img_p):
                    continue
                gt_vals.append(float(row["text_pct"]))
                sobel_vals.append(sobel_grid_text_pct(img_p))
                yolo_vals.append(yolo_union_text_pct(best_model, img_p))

        gt, sb, yl = np.array(gt_vals), np.array(sobel_vals), np.array(yolo_vals)
        sobel_mae = float(np.mean(np.abs(sb - gt)))
        yolo_mae = float(np.mean(np.abs(yl - gt)))
        sobel_rmse = float(np.sqrt(np.mean((sb - gt) ** 2)))
        yolo_rmse = float(np.sqrt(np.mean((yl - gt) ** 2)))

        summary["text_density_benchmark"] = {
            "test_images": len(gt_vals),
            "detector_used": best_det_label,
            "ground_truth_mean_pct": round(float(np.mean(gt)), 2),
            "sobel_10x10": {"MAE": round(sobel_mae, 2), "RMSE": round(yolo_rmse if False else sobel_rmse, 2)},
            "yolo_detector": {"MAE": round(yolo_mae, 2), "RMSE": round(yolo_rmse, 2)},
            "mae_reduction_pct": round((sobel_mae - yolo_mae) / max(1e-6, sobel_mae) * 100.0, 1),
        }

        fig, ax = plt.subplots(figsize=(7.6, 4.3), dpi=300)
        x = np.arange(2)
        w = 0.34
        b1 = ax.bar(x - w / 2, [sobel_mae, yolo_mae], w, label="MAE (điểm %)", color="#9ca3af", edgecolor="#111827")
        b2 = ax.bar(x + w / 2, [sobel_rmse, yolo_rmse], w, label="RMSE (điểm %)", color="#1f2937", edgecolor="#111827")
        for bars in (b1, b2):
            for b in bars:
                h = b.get_height()
                ax.text(b.get_x() + b.get_width() / 2, h + 0.5, f"{h:.2f}%", ha="center", va="bottom", fontsize=10, fontweight="bold")
        ax.set_xticks(x)
        ax.set_xticklabels(["Sobel 10×10\n(Heuristic cũ)", f"{best_det_label.split(' ')[0]}\n(Tự huấn luyện)"])
        ax.set_ylabel("Sai số đo mật độ chữ so với Ground Truth (%)")
        ax.set_title(f"So sánh sai số đo mật độ chữ trên tập Test ({len(gt_vals)} ảnh)")
        ax.legend()
        ax.grid(axis="y", linestyle="--", alpha=0.35)
        fig.tight_layout()
        fig.savefig(os.path.join(ART_DIR, "comparison_sobel_vs_yolo.png"), dpi=300)
        plt.close(fig)

    # Biểu đồ so sánh các mô hình detector đã train
    if len(summary["detectors"]) >= 2:
        items = list(summary["detectors"].values())
        keys = ["precision", "recall", "mAP50", "mAP50_95"]
        labels = ["Precision", "Recall", "mAP@50", "mAP@50-95"]
        x = np.arange(len(keys))
        n = len(items)
        w = 0.72 / n
        shades = ["#1f2937", "#6b7280", "#d1d5db"]
        fig, ax = plt.subplots(figsize=(9.2, 4.6), dpi=300)
        for idx, it in enumerate(items):
            bars = ax.bar(x + (idx - (n - 1) / 2) * w, [it[k] for k in keys], w, label=it["name"], color=shades[idx % 3], edgecolor="#111827")
            for b in bars:
                h = b.get_height()
                ax.text(b.get_x() + b.get_width() / 2, h + 0.015, f"{h:.3f}", ha="center", va="bottom", fontsize=8.5, fontweight="bold")
        ax.set_xticks(x)
        ax.set_xticklabels(labels)
        ax.set_ylim(0, 1.08)
        ax.set_ylabel("Giá trị chỉ số (0 – 1)")
        ax.set_title("So sánh hiệu năng các mô hình Detection trên tập Test")
        ax.legend()
        ax.grid(axis="y", linestyle="--", alpha=0.35)
        fig.tight_layout()
        fig.savefig(os.path.join(ART_DIR, "comparison_detectors.png"), dpi=300)
        plt.close(fig)

    out_path = os.path.join(ART_DIR, "benchmark_summary.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
    print(f"=== ĐÃ LƯU TỔNG HỢP ĐÁNH GIÁ TẠI {out_path} ===")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
