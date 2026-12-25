"""
BƯỚC 3: HUẤN LUYỆN MÔ HÌNH PHÁT HIỆN THÀNH PHẦN QUẢNG CÁO (YOLOv8n)
====================================================================
"""

import argparse
import os
import torch
from ultralytics import YOLO

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_YAML = os.path.join(BASE_DIR, "dataset", "data.yaml")
RUNS_DIR = os.path.join(BASE_DIR, "runs")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--epochs", type=int, default=20)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--batch", type=int, default=8)
    args = parser.parse_args()

    device = 0 if torch.cuda.is_available() else "cpu"
    print(f"=== BƯỚC 3: HUẤN LUYỆN YOLOv8n (device={device}, epochs={args.epochs}, batch={args.batch}) ===")

    model = YOLO("yolov8n.pt")
    results = model.train(
        data=DATA_YAML,
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        device=device,
        project=RUNS_DIR,
        name="advision_yolo",
        exist_ok=True,
        workers=2,
        patience=8,
    )
    best_pt = os.path.join(RUNS_DIR, "advision_yolo", "weights", "best.pt")
    print(f"Huấn luyện xong! Trọng số tốt nhất lưu tại: {best_pt}")
    return results


if __name__ == "__main__":
    main()
