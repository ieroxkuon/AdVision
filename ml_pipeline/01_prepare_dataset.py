"""
BƯỚC 1: THU THẬP, LÀM SẠCH, GÁN NHÃN KHÁCH QUAN & PHÂN TÍCH KHÁM PHÁ DỮ LIỆU (EDA)
=================================================================================
Nguồn dữ liệu gốc: creative-graphic-design/CGL-Dataset (Hugging Face, CC BY-NC-SA 4.0)
- KHÔNG chỉnh sửa ảnh gốc, KHÔNG dùng AI sinh nhãn.
- Mọi nhãn đều xuất phát trực tiếp từ bounding box do người gán nhãn (ground truth).

Đầu ra phục vụ 2 bài toán học sâu song song:
1. Object Detection (YOLOv8n):
   - 0: logo     (category_id = 1)
   - 1: text     (category_id = 2)
   - 2: underlay (category_id = 3 — khung nền chữ / nút CTA)
2. Image Classification (CNN MobileNetV3-Small — phân loại mật độ chữ/bố cục):
   Tính tỷ lệ diện tích chữ THẬT bằng hợp mặt nạ nhị phân (không đếm trùng box chồng):
   - 0: thoang_it_chu      (<= 12% diện tích ảnh)
   - 1: can_bang           (12% < x <= 25% diện tích ảnh)
   - 2: day_nhieu_chu      (> 25% diện tích ảnh)

Chạy:
  python ml_pipeline/01_prepare_dataset.py --train 1600 --val 400 --test 300
"""

import argparse
import concurrent.futures
import csv
import json
import os
import urllib.parse
import urllib.request
from collections import Counter

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import yaml
from PIL import Image

DATASET = "creative-graphic-design/CGL-Dataset"
CAT_MAP = {1: 0, 2: 1, 3: 2}
CLASS_NAMES = ["logo", "text", "underlay"]
CNN_CLASSES = ["thoang_it_chu", "can_bang", "day_nhieu_chu"]
CNN_LABELS_VI = ["Thoáng (≤12%)", "Cân bằng (12–25%)", "Dày chữ (>25%)"]

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "dataset")
EDA_DIR = os.path.join(BASE_DIR, "artifacts", "eda")


def fetch_rows(split: str, offset: int, length: int) -> list:
    url = (
        f"https://datasets-server.huggingface.co/rows?"
        f"dataset={urllib.parse.quote(DATASET)}&config=default"
        f"&split={urllib.parse.quote(split)}&offset={offset}&length={length}"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "AdVision-ML/2.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode()).get("rows", [])


def compute_union_text_ratio(text_bboxes: list, img_w: int, img_h: int) -> float:
    """Tính chính xác % diện tích vùng chữ bằng union mask (tránh đếm trùng bbox chồng)."""
    if not text_bboxes or img_w <= 0 or img_h <= 0:
        return 0.0
    # Downscale mask để tính nhanh & chính xác (~0.1% sai số)
    scale = min(1.0, 256.0 / max(img_w, img_h))
    mw = max(1, int(round(img_w * scale)))
    mh = max(1, int(round(img_h * scale)))
    mask = np.zeros((mh, mw), dtype=np.uint8)
    for bx, by, bw, bh in text_bboxes:
        x1 = max(0, min(mw, int(round(bx * scale))))
        y1 = max(0, min(mh, int(round(by * scale))))
        x2 = max(0, min(mw, int(round((bx + bw) * scale))))
        y2 = max(0, min(mh, int(round((by + bh) * scale))))
        if x2 > x1 and y2 > y1:
            mask[y1:y2, x1:x2] = 1
    return float(mask.sum()) / float(mw * mh) * 100.0


def text_ratio_to_class(pct: float) -> int:
    if pct <= 12.0:
        return 0
    if pct <= 25.0:
        return 1
    return 2


def process_row(row_obj: dict, split_out: str, idx: int):
    row = row_obj.get("row", {})
    img_info = row.get("image") or {}
    img_url = img_info.get("src")
    w = int(round(float(row.get("width") or img_info.get("width") or 0)))
    h = int(round(float(row.get("height") or img_info.get("height") or 0)))
    ann = row.get("annotations") or {}
    bboxes = ann.get("bbox") or []
    cats = ann.get("category") or []
    if not img_url or w <= 10 or h <= 10 or not bboxes:
        return None

    yolo_lines = []
    class_counts = Counter()
    text_bboxes = []
    box_areas = []

    for box, cat in zip(bboxes, cats):
        cid = cat.get("category_id") if isinstance(cat, dict) else cat
        if cid not in CAT_MAP or len(box) < 4:
            continue
        cls_id = CAT_MAP[cid]
        bx, by, bw, bh = map(float, box[:4])
        if bw <= 1 or bh <= 1:
            continue
        xc = max(0.0, min(1.0, (bx + bw / 2.0) / w))
        yc = max(0.0, min(1.0, (by + bh / 2.0) / h))
        nw = max(0.001, min(1.0, bw / w))
        nh = max(0.001, min(1.0, bh / h))
        yolo_lines.append(f"{cls_id} {xc:.6f} {yc:.6f} {nw:.6f} {nh:.6f}")
        class_counts[CLASS_NAMES[cls_id]] += 1
        box_areas.append(nw * nh * 100.0)
        if cls_id == 1:
            text_bboxes.append((bx, by, bw, bh))

    if not yolo_lines:
        return None

    stem = f"{split_out}_{idx:05d}"
    img_path = os.path.join(DATA_DIR, "images", split_out, f"{stem}.jpg")
    lbl_path = os.path.join(DATA_DIR, "labels", split_out, f"{stem}.txt")

    if not os.path.exists(img_path):
        try:
            urllib.request.urlretrieve(img_url, img_path)
            # Xác thực ảnh không bị hỏng
            with Image.open(img_path) as im:
                im.verify()
        except Exception:
            if os.path.exists(img_path):
                os.remove(img_path)
            return None

    with open(lbl_path, "w", encoding="utf-8") as f:
        f.write("\n".join(yolo_lines) + "\n")

    text_pct = compute_union_text_ratio(text_bboxes, w, h)
    cnn_cls = text_ratio_to_class(text_pct)
    return {
        "split": split_out,
        "image_path": f"images/{split_out}/{stem}.jpg",
        "width": w,
        "height": h,
        "counts": dict(class_counts),
        "box_areas": box_areas,
        "text_pct": round(text_pct, 3),
        "cnn_class_id": cnn_cls,
        "cnn_class_name": CNN_CLASSES[cnn_cls],
        "num_logos": int(class_counts.get("logo", 0)),
        "num_texts": int(class_counts.get("text", 0)),
        "num_underlays": int(class_counts.get("underlay", 0)),
    }


def download_split(hf_split: str, out_split: str, target_count: int, start_offset: int = 0):
    os.makedirs(os.path.join(DATA_DIR, "images", out_split), exist_ok=True)
    os.makedirs(os.path.join(DATA_DIR, "labels", out_split), exist_ok=True)

    rows = []
    batch = 100
    offset = start_offset
    while len(rows) < target_count:
        chunk = fetch_rows(hf_split, offset, min(batch, target_count - len(rows)))
        if not chunk:
            break
        rows.extend(chunk)
        offset += len(chunk)
        if len(rows) % 200 == 0 or len(rows) >= target_count:
            print(f"  [{out_split}] Metadata: {len(rows)}/{target_count}")

    records = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
        futs = [pool.submit(process_row, r, out_split, i) for i, r in enumerate(rows)]
        for fut in concurrent.futures.as_completed(futs):
            res = fut.result()
            if res is not None:
                records.append(res)
    records.sort(key=lambda r: r["image_path"])
    return records


def save_eda_charts(all_records: list):
    os.makedirs(EDA_DIR, exist_ok=True)
    plt.rcParams.update({"font.size": 11, "figure.facecolor": "white"})

    # 1. Phân bố số lượng đối tượng YOLO theo tập dữ liệu
    splits = ["train", "val", "test"]
    fig, ax = plt.subplots(figsize=(8.5, 4.8), dpi=300)
    x = np.arange(len(CLASS_NAMES))
    width = 0.25
    colors = ["#1f2937", "#6b7280", "#d1d5db"]
    for i, sp in enumerate(splits):
        recs = [r for r in all_records if r["split"] == sp]
        counts = [sum(r["counts"].get(c, 0) for r in recs) for c in CLASS_NAMES]
        bars = ax.bar(x + (i - 1) * width, counts, width, label=f"{sp} ({len(recs)} ảnh)", color=colors[i], edgecolor="#111827", linewidth=0.7)
        for b in bars:
            h = b.get_height()
            ax.text(b.get_x() + b.get_width() / 2, h + 15, f"{int(h)}", ha="center", va="bottom", fontsize=9)
    ax.set_xticks(x)
    ax.set_xticklabels(["Logo", "Text (Vùng chữ)", "Underlay (Khung nền)"])
    ax.set_ylabel("Số lượng đối tượng (instances)")
    ax.set_title("Phân bố đối tượng gán nhãn theo tập dữ liệu (CGL-Dataset)")
    ax.legend()
    ax.grid(axis="y", linestyle="--", alpha=0.4)
    fig.tight_layout()
    fig.savefig(os.path.join(EDA_DIR, "eda_class_distribution.png"), dpi=300)
    plt.close(fig)

    # 2. Phân bố mật độ chữ thật (%) và 3 lớp phân loại CNN
    text_pcts = [r["text_pct"] for r in all_records]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 4.5), dpi=300)
    ax1.hist(text_pcts, bins=30, color="#4b5563", edgecolor="#111827", alpha=0.85)
    ax1.axvline(12.0, color="#111827", linestyle="--", linewidth=1.8, label="Ngưỡng 12%")
    ax1.axvline(20.0, color="#dc2626", linestyle="-.", linewidth=1.8, label="Chuẩn Meta 20%")
    ax1.axvline(25.0, color="#111827", linestyle=":", linewidth=1.8, label="Ngưỡng 25%")
    ax1.set_xlabel("Tỷ lệ diện tích vùng chữ thật (%)")
    ax1.set_ylabel("Số lượng ảnh")
    ax1.set_title("Phân bố tỷ lệ diện tích chữ (Ground Truth)")
    ax1.legend(fontsize=9)
    ax1.grid(axis="y", linestyle="--", alpha=0.35)

    cnn_counts = [sum(1 for r in all_records if r["cnn_class_id"] == cid) for cid in range(3)]
    bars2 = ax2.bar(CNN_LABELS_VI, cnn_counts, color=["#e5e7eb", "#9ca3af", "#374151"], edgecolor="#111827", linewidth=0.8)
    for b in bars2:
        h = b.get_height()
        ax2.text(b.get_x() + b.get_width() / 2, h + 10, f"{int(h)}", ha="center", va="bottom", fontsize=10, fontweight="bold")
    ax2.set_ylabel("Số lượng ảnh")
    ax2.set_title("Phân bố 3 lớp bài toán phân loại (CNN)")
    ax2.grid(axis="y", linestyle="--", alpha=0.35)
    fig.tight_layout()
    fig.savefig(os.path.join(EDA_DIR, "eda_cnn_label_distribution.png"), dpi=300)
    plt.close(fig)

    # 3. Phân bố diện tích bounding box (%)
    all_areas = [a for r in all_records for a in r["box_areas"] if a <= 60]
    fig, ax = plt.subplots(figsize=(8, 4.2), dpi=300)
    ax.hist(all_areas, bins=35, color="#6b7280", edgecolor="#111827", alpha=0.85)
    ax.set_xlabel("Diện tích bounding box so với ảnh (%)")
    ax.set_ylabel("Số lượng bounding box")
    ax.set_title("Phân bố kích thước tương đối của thành phần quảng cáo")
    ax.grid(axis="y", linestyle="--", alpha=0.35)
    fig.tight_layout()
    fig.savefig(os.path.join(EDA_DIR, "eda_bbox_analysis.png"), dpi=300)
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--train", type=int, default=1600)
    parser.add_argument("--val", type=int, default=400)
    parser.add_argument("--test", type=int, default=300)
    args = parser.parse_args()

    print("=== BƯỚC 1: THU THẬP, LÀM SẠCH & EDA (CGL-DATASET) ===")
    all_records = []
    split_specs = [
        ("train", "train", args.train, 0),
        ("validation", "val", args.val, 0),
        ("validation", "test", args.test, args.val),
    ]
    eda_summary = {
        "source_dataset": DATASET,
        "license": "CC BY-NC-SA 4.0",
        "yolo_classes": CLASS_NAMES,
        "cnn_classes": CNN_CLASSES,
        "cnn_thresholds_pct": {"low_max": 12.0, "mid_max": 25.0},
        "splits": {},
    }
    for hf_s, out_s, n, off in split_specs:
        recs = download_split(hf_s, out_s, n, off)
        all_records.extend(recs)
        inst = Counter()
        cnn_dist = Counter()
        for r in recs:
            inst.update(r["counts"])
            cnn_dist[r["cnn_class_name"]] += 1
        eda_summary["splits"][out_s] = {
            "images": len(recs),
            "instances": {c: int(inst.get(c, 0)) for c in CLASS_NAMES},
            "cnn_distribution": {c: int(cnn_dist.get(c, 0)) for c in CNN_CLASSES},
            "avg_width": round(float(np.mean([r["width"] for r in recs])), 1) if recs else 0,
            "avg_height": round(float(np.mean([r["height"] for r in recs])), 1) if recs else 0,
            "avg_text_pct": round(float(np.mean([r["text_pct"] for r in recs])), 2) if recs else 0,
        }
        print(f"-> Hoàn tất {out_s}: {eda_summary['splits'][out_s]}")

    # Lưu data.yaml chuẩn YOLO
    yaml_path = os.path.join(DATA_DIR, "data.yaml")
    with open(yaml_path, "w", encoding="utf-8") as f:
        yaml.safe_dump({
            "path": DATA_DIR.replace("\\", "/"),
            "train": "images/train",
            "val": "images/val",
            "test": "images/test",
            "nc": len(CLASS_NAMES),
            "names": CLASS_NAMES,
        }, f, sort_keys=False, allow_unicode=True)

    # Lưu cnn_labels.csv cho bài toán phân loại CNN
    csv_path = os.path.join(DATA_DIR, "cnn_labels.csv")
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=[
            "split", "image_path", "width", "height", "text_pct",
            "cnn_class_id", "cnn_class_name", "num_logos", "num_texts", "num_underlays"
        ])
        writer.writeheader()
        for r in all_records:
            writer.writerow({k: r[k] for k in writer.fieldnames})

    eda_path = os.path.join(DATA_DIR, "eda_summary.json")
    with open(eda_path, "w", encoding="utf-8") as f:
        json.dump(eda_summary, f, ensure_ascii=False, indent=2)

    save_eda_charts(all_records)
    print(f"Đã lưu: {yaml_path}, {csv_path}, {eda_path} và biểu đồ tại {EDA_DIR}")


if __name__ == "__main__":
    main()
