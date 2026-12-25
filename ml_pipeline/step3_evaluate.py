"""
BƯỚC 4: ĐÁNH GIÁ MÔ HÌNH TRÊN TẬP TEST ĐỘC LẬP
==============================================
Xuất các chỉ số chuẩn Object Detection: Precision, Recall, mAP@50, mAP@50-95.
"""

import json
import os
import torch
from ultralytics import YOLO

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_YAML = os.path.join(BASE_DIR, "dataset", "data.yaml")
BEST_PT = os.path.join(BASE_DIR, "runs", "advision_yolo", "weights", "best.pt")
OUT_JSON = os.path.join(BASE_DIR, "runs", "advision_yolo", "evaluation_metrics.json")


def main():
    if not os.path.exists(BEST_PT):
        raise FileNotFoundError(f"Chưa tìm thấy trọng số: {BEST_PT}")

    device = 0 if torch.cuda.is_available() else "cpu"
    model = YOLO(BEST_PT)
    metrics = model.val(
        data=DATA_YAML,
        split="test",
        device=device,
        workers=2,
        project=os.path.join(BASE_DIR, "runs"),
        name="advision_yolo",
        exist_ok=True,
    )

    summary = {
        "model": "YOLOv8n (self-trained on CGL-Dataset)",
        "precision": round(float(metrics.box.mp), 4),
        "recall": round(float(metrics.box.mr), 4),
        "mAP50": round(float(metrics.box.map50), 4),
        "mAP50_95": round(float(metrics.box.map), 4),
        "per_class_mAP50": {
            model.names[i]: round(float(v), 4)
            for i, v in enumerate(metrics.box.ap50)
        },
    }
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)

    print("=== KẾT QUẢ ĐÁNH GIÁ TẬP TEST ===")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
