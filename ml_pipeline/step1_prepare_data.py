"""
BƯỚC 1 & 2: THU THẬP, KHÁM PHÁ DỮ LIỆU (EDA) VÀ TIỀN XỬ LÝ CHUẨN YOLO
=======================================================================
Nguồn: creative-graphic-design/CGL-Dataset (Hugging Face)
Nhãn sử dụng (3 lớp phục vụ thẩm định quảng cáo):
  0: logo     (category_id = 1)
  1: text     (category_id = 2)
  2: underlay (category_id = 3 - khung nền chữ / nút CTA)
"""

import argparse
import concurrent.futures
import json
import os
import urllib.parse
import urllib.request
from collections import Counter

import yaml

DATASET = "creative-graphic-design/CGL-Dataset"
CAT_MAP = {1: 0, 2: 1, 3: 2}  # COCO category_id -> YOLO class_id
CLASS_NAMES = ["logo", "text", "underlay"]
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "dataset")


def fetch_rows(split: str, offset: int, length: int) -> list:
    url = (
        f"https://datasets-server.huggingface.co/rows?"
        f"dataset={urllib.parse.quote(DATASET)}&config=default"
        f"&split={urllib.parse.quote(split)}&offset={offset}&length={length}"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "AdVision-ML/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode()).get("rows", [])


def process_row(row_obj: dict, split_out: str, idx: int):
    row = row_obj.get("row", {})
    img_info = row.get("image") or {}
    img_url = img_info.get("src")
    w = float(row.get("width") or img_info.get("width") or 0)
    h = float(row.get("height") or img_info.get("height") or 0)
    ann = row.get("annotations") or {}
    bboxes = ann.get("bbox") or []
    cats = ann.get("category") or []
    if not img_url or w <= 0 or h <= 0 or not bboxes:
        return None

    yolo_lines = []
    class_counts = Counter()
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

    if not yolo_lines:
        return None

    stem = f"{split_out}_{idx:05d}"
    img_path = os.path.join(DATA_DIR, "images", split_out, f"{stem}.jpg")
    lbl_path = os.path.join(DATA_DIR, "labels", split_out, f"{stem}.txt")

    if not os.path.exists(img_path):
        urllib.request.urlretrieve(img_url, img_path)
    with open(lbl_path, "w", encoding="utf-8") as f:
        f.write("\n".join(yolo_lines) + "\n")

    return {"w": int(w), "h": int(h), "counts": class_counts}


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
        print(f"  [{out_split}] Đã lấy metadata {len(rows)}/{target_count}...")

    stats = {"images": 0, "classes": Counter(), "widths": [], "heights": []}
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        futs = [pool.submit(process_row, r, out_split, i) for i, r in enumerate(rows)]
        for fut in concurrent.futures.as_completed(futs):
            res = fut.result()
            if res:
                stats["images"] += 1
                stats["classes"].update(res["counts"])
                stats["widths"].append(res["w"])
                stats["heights"].append(res["h"])
    return stats


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--train", type=int, default=600)
    parser.add_argument("--val", type=int, default=150)
    parser.add_argument("--test", type=int, default=100)
    args = parser.parse_args()

    print("=== BƯỚC 1 & 2: THU THẬP & TIỀN XỬ LÝ DỮ LIỆU (CGL-DATASET) ===")
    eda = {}
    for hf_s, out_s, n, off in [
        ("train", "train", args.train, 0),
        ("validation", "val", args.val, 0),
        ("validation", "test", args.test, args.val),
    ]:
        s = download_split(hf_s, out_s, n, off)
        eda[out_s] = {
            "images": s["images"],
            "instances": dict(s["classes"]),
            "avg_width": round(sum(s["widths"]) / max(1, len(s["widths"])), 1),
            "avg_height": round(sum(s["heights"]) / max(1, len(s["heights"])), 1),
        }
        print(f"-> Hoàn tất {out_s}: {eda[out_s]}")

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

    eda_path = os.path.join(DATA_DIR, "eda_summary.json")
    with open(eda_path, "w", encoding="utf-8") as f:
        json.dump(eda, f, ensure_ascii=False, indent=2)
    print(f"Đã tạo {yaml_path} và {eda_path}")


if __name__ == "__main__":
    main()
