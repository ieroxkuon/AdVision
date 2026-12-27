"""
BƯỚC 2: HUẤN LUYỆN MÔ HÌNH PHÁT HIỆN THÀNH PHẦN QUẢNG CÁO (YOLOv8n / YOLOv8s)
==============================================================================
Hỗ trợ so sánh khoa học trên cùng tập dữ liệu CGL-Dataset:
  - --arch yolov8n | yolov8s  (mặc định: yolov8s — độ chính xác cao hơn, tối ưu GTX 1650 4GB với AMP FP16)
  - --mode finetune | scratch (Transfer Learning từ COCO vs Huấn luyện từ đầu ngẫu nhiên)

Chạy:
  python ml_pipeline/02_train_detector.py --arch yolov8s --mode finetune --epochs 25 --batch 4
  python ml_pipeline/02_train_detector.py --arch yolov8n --mode finetune --epochs 25 --batch 8
  python ml_pipeline/02_train_detector.py --arch yolov8n --mode scratch  --epochs 25 --batch 8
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
    parser.add_argument("--arch", choices=["yolov8n", "yolov8s"], default="yolov8s")
    parser.add_argument("--mode", choices=["finetune", "scratch"], default="finetune")
    parser.add_argument("--epochs", type=int, default=25)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--batch", type=int, default=4)
    parser.add_argument("--patience", type=int, default=8)
    args = parser.parse_args()

    device = 0 if torch.cuda.is_available() else "cpu"
    run_name = f"detector_{args.arch}_{'ft' if args.mode == 'finetune' else 'scratch'}"
    model_src = f"{args.arch}.pt" if args.mode == "finetune" else f"{args.arch}.yaml"

    print(f"=== BƯỚC 2: HUẤN LUYỆN {args.arch.upper()} ({args.mode}) ===")
    print(f"Device: {device} | Init: {model_src} | Epochs: {args.epochs} | Batch: {args.batch} | AMP: True")

    model = YOLO(model_src)
    model.train(
        data=DATA_YAML,
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        device=device,
        amp=True,
        project=RUNS_DIR,
        name=run_name,
        exist_ok=True,
        workers=2,
        patience=args.patience,
        seed=42,
        cos_lr=True,
        plots=True,
    )
    best_pt = os.path.join(RUNS_DIR, run_name, "weights", "best.pt")
    print(f"Hoàn tất huấn luyện {run_name}! Best weights: {best_pt}")


if __name__ == "__main__":
    main()
