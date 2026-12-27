"""
BƯỚC 3: HUẤN LUYỆN MÔ HÌNH CNN PHÂN LOẠI MẬT ĐỘ CHỮ & ĐỘ THOÁNG BỐ CỤC
======================================================================
Hỗ trợ 2 kiến trúc để so sánh: EfficientNet-B0 (chính) và MobileNetV3-Small (đối chứng nhẹ).
Nhãn 3 lớp khách quan từ ground-truth bounding box của CGL-Dataset (union mask):
  0: thoang_it_chu  (≤ 12% diện tích chữ)
  1: can_bang       (12% – 25% diện tích chữ)
  2: day_nhieu_chu  (> 25% diện tích chữ)

Kỹ thuật tối ưu:
  - Mixed Precision (AMP FP16) cho GTX 1650 4GB
  - Class-weighted CrossEntropyLoss + Label Smoothing (0.05)
  - AdamW + CosineAnnealingLR + Data Augmentation
  - Xuất đầy đủ: best_classifier.pt, history.csv, loss_accuracy_curves.png,
    confusion_matrix_test.png, evaluation_metrics.json
"""

import argparse
import csv
import json
import os
import random

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import torch
import torch.nn as nn
from PIL import Image
from sklearn.metrics import classification_report, confusion_matrix, f1_score
from torch.utils.data import DataLoader, Dataset
from torchvision import models, transforms

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "dataset")
CSV_PATH = os.path.join(DATA_DIR, "cnn_labels.csv")
RUNS_DIR = os.path.join(BASE_DIR, "runs")
CLASS_NAMES = ["thoang_it_chu", "can_bang", "day_nhieu_chu"]
LABELS_VI = ["Thoáng (≤12%)", "Cân bằng (12–25%)", "Dày chữ (>25%)"]


def set_seed(seed: int = 42):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


class AdDensityDataset(Dataset):
    def __init__(self, csv_path: str, split: str, transform=None):
        self.samples = []
        self.transform = transform
        with open(csv_path, "r", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                if row["split"] == split:
                    full_p = os.path.join(DATA_DIR, row["image_path"])
                    if os.path.exists(full_p):
                        self.samples.append((full_p, int(row["cnn_class_id"])))

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        path, label = self.samples[idx]
        img = Image.open(path).convert("RGB")
        if self.transform:
            img = self.transform(img)
        return img, label


def build_model(arch: str = "efficientnet_b0", num_classes: int = 3, pretrained: bool = True):
    if arch == "efficientnet_b0":
        weights = models.EfficientNet_B0_Weights.DEFAULT if pretrained else None
        model = models.efficientnet_b0(weights=weights)
        in_f = model.classifier[1].in_features
        model.classifier[1] = nn.Linear(in_f, num_classes)
        return model
    weights = models.MobileNet_V3_Small_Weights.DEFAULT if pretrained else None
    model = models.mobilenet_v3_small(weights=weights)
    in_f = model.classifier[3].in_features
    model.classifier[3] = nn.Linear(in_f, num_classes)
    return model


def save_curves(history: list, arch_label: str, out_path: str):
    epochs = [h["epoch"] for h in history]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 4.4), dpi=300)
    ax1.plot(epochs, [h["train_loss"] for h in history], "-o", markersize=4, color="#111827", label="Train Loss")
    ax1.plot(epochs, [h["val_loss"] for h in history], "--s", markersize=4, color="#6b7280", label="Val Loss")
    ax1.set_xlabel("Epoch")
    ax1.set_ylabel("Cross-Entropy Loss")
    ax1.set_title(f"Đường cong hàm mất mát ({arch_label})")
    ax1.legend()
    ax1.grid(True, linestyle="--", alpha=0.35)

    ax2.plot(epochs, [h["train_acc"] for h in history], "-o", markersize=4, color="#111827", label="Train Accuracy")
    ax2.plot(epochs, [h["val_acc"] for h in history], "--s", markersize=4, color="#6b7280", label="Val Accuracy")
    ax2.plot(epochs, [h["val_macro_f1"] for h in history], ":^", markersize=4, color="#9ca3af", label="Val Macro-F1")
    ax2.set_xlabel("Epoch")
    ax2.set_ylabel("Tỷ lệ (0 – 1)")
    ax2.set_ylim(0, 1.02)
    ax2.set_title("Độ chính xác & Macro-F1 theo Epoch")
    ax2.legend()
    ax2.grid(True, linestyle="--", alpha=0.35)
    fig.tight_layout()
    fig.savefig(out_path, dpi=300)
    plt.close(fig)


def save_confusion_matrix(y_true, y_pred, arch_label: str, out_path: str):
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1, 2])
    cm_norm = cm.astype(float) / np.maximum(1, cm.sum(axis=1, keepdims=True))

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 4.4), dpi=300)
    for ax, mat, fmt, title in [
        (ax1, cm, "d", f"Ma trận nhầm lẫn ({arch_label})"),
        (ax2, cm_norm, ".2f", "Ma trận nhầm lẫn (Chuẩn hóa theo hàng)"),
    ]:
        ax.imshow(mat, cmap="Greys", vmin=0, vmax=mat.max() if fmt == "d" else 1.0)
        ax.set_xticks(range(3))
        ax.set_yticks(range(3))
        ax.set_xticklabels(LABELS_VI, rotation=15, ha="right", fontsize=9)
        ax.set_yticklabels(LABELS_VI, fontsize=9)
        ax.set_xlabel("Dự đoán")
        ax.set_ylabel("Nhãn thực tế")
        ax.set_title(title)
        thresh = (mat.max() if fmt == "d" else 1.0) * 0.55
        for i in range(3):
            for j in range(3):
                val = mat[i, j]
                color = "white" if val > thresh else "black"
                ax.text(j, i, format(val, fmt), ha="center", va="center", color=color, fontsize=11, fontweight="bold")
    fig.tight_layout()
    fig.savefig(out_path, dpi=300)
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--arch", choices=["efficientnet_b0", "mobilenet_v3_small"], default="efficientnet_b0")
    parser.add_argument("--epochs", type=int, default=20)
    parser.add_argument("--batch", type=int, default=16)
    parser.add_argument("--lr", type=float, default=3e-4)
    parser.add_argument("--imgsz", type=int, default=224)
    args = parser.parse_args()

    set_seed(42)
    out_dir = os.path.join(RUNS_DIR, f"classifier_{args.arch}")
    os.makedirs(out_dir, exist_ok=True)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    use_amp = device.type == "cuda"
    arch_label = "EfficientNet-B0" if args.arch == "efficientnet_b0" else "MobileNetV3-Small"

    print(f"=== BƯỚC 3: HUẤN LUYỆN CNN {arch_label} | device={device} | AMP={use_amp} ===")

    train_tf = transforms.Compose([
        transforms.Resize((args.imgsz, args.imgsz)),
        transforms.RandomHorizontalFlip(p=0.5),
        transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.12),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])
    eval_tf = transforms.Compose([
        transforms.Resize((args.imgsz, args.imgsz)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])

    train_ds = AdDensityDataset(CSV_PATH, "train", train_tf)
    val_ds = AdDensityDataset(CSV_PATH, "val", eval_tf)
    test_ds = AdDensityDataset(CSV_PATH, "test", eval_tf)
    print(f"Dataset size -> train: {len(train_ds)}, val: {len(val_ds)}, test: {len(test_ds)}")

    class_counts = np.bincount([y for _, y in train_ds.samples], minlength=3).astype(float)
    class_weights = class_counts.sum() / np.maximum(1.0, 3.0 * class_counts)
    weights_tensor = torch.tensor(class_weights, dtype=torch.float32, device=device)

    train_loader = DataLoader(train_ds, batch_size=args.batch, shuffle=True, num_workers=2, pin_memory=use_amp)
    val_loader = DataLoader(val_ds, batch_size=args.batch, shuffle=False, num_workers=2)
    test_loader = DataLoader(test_ds, batch_size=args.batch, shuffle=False, num_workers=2)

    model = build_model(args.arch, num_classes=3, pretrained=True).to(device)
    criterion = nn.CrossEntropyLoss(weight=weights_tensor, label_smoothing=0.05)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs)
    scaler = torch.amp.GradScaler("cuda", enabled=use_amp)

    history = []
    best_f1 = -1.0
    best_pt = os.path.join(out_dir, "best_classifier.pt")

    for epoch in range(1, args.epochs + 1):
        model.train()
        tr_loss, tr_correct, tr_total = 0.0, 0, 0
        for imgs, labels in train_loader:
            imgs, labels = imgs.to(device, non_blocking=True), labels.to(device, non_blocking=True)
            optimizer.zero_grad(set_to_none=True)
            with torch.amp.autocast("cuda", enabled=use_amp):
                logits = model(imgs)
                loss = criterion(logits, labels)
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
            tr_loss += loss.item() * imgs.size(0)
            tr_correct += (logits.argmax(1) == labels).sum().item()
            tr_total += imgs.size(0)
        scheduler.step()

        model.eval()
        va_loss, va_preds, va_true = 0.0, [], []
        with torch.no_grad():
            for imgs, labels in val_loader:
                imgs, labels = imgs.to(device, non_blocking=True), labels.to(device, non_blocking=True)
                with torch.amp.autocast("cuda", enabled=use_amp):
                    logits = model(imgs)
                    loss = criterion(logits, labels)
                va_loss += loss.item() * imgs.size(0)
                va_preds.extend(logits.argmax(1).cpu().tolist())
                va_true.extend(labels.cpu().tolist())

        tr_loss /= max(1, tr_total)
        tr_acc = tr_correct / max(1, tr_total)
        va_loss /= max(1, len(va_true))
        va_acc = float(np.mean(np.array(va_preds) == np.array(va_true)))
        va_f1 = float(f1_score(va_true, va_preds, average="macro", zero_division=0))

        row = {
            "epoch": epoch,
            "train_loss": round(tr_loss, 4),
            "train_acc": round(tr_acc, 4),
            "val_loss": round(va_loss, 4),
            "val_acc": round(va_acc, 4),
            "val_macro_f1": round(va_f1, 4),
        }
        history.append(row)
        print(f"Epoch {epoch:02d}/{args.epochs} | tr_loss={tr_loss:.4f} tr_acc={tr_acc:.4f} | va_loss={va_loss:.4f} va_acc={va_acc:.4f} va_f1={va_f1:.4f}")

        if va_f1 > best_f1:
            best_f1 = va_f1
            torch.save({
                "model_arch": args.arch,
                "num_classes": 3,
                "class_names": CLASS_NAMES,
                "imgsz": args.imgsz,
                "best_val_macro_f1": best_f1,
                "state_dict": model.state_dict(),
            }, best_pt)

    with open(os.path.join(out_dir, "history.csv"), "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(history[0].keys()))
        writer.writeheader()
        writer.writerows(history)
    save_curves(history, arch_label, os.path.join(out_dir, "loss_accuracy_curves.png"))

    ckpt = torch.load(best_pt, map_location=device, weights_only=True)
    model.load_state_dict(ckpt["state_dict"])
    model.eval()
    te_preds, te_true = [], []
    with torch.no_grad():
        for imgs, labels in test_loader:
            imgs = imgs.to(device)
            te_preds.extend(model(imgs).argmax(1).cpu().tolist())
            te_true.extend(labels.tolist())

    report = classification_report(te_true, te_preds, target_names=CLASS_NAMES, output_dict=True, zero_division=0)
    save_confusion_matrix(te_true, te_preds, arch_label, os.path.join(out_dir, "confusion_matrix_test.png"))

    metrics = {
        "model": f"{arch_label} (Text Density Classifier)",
        "arch": args.arch,
        "train_images": len(train_ds),
        "val_images": len(val_ds),
        "test_images": len(test_ds),
        "best_val_macro_f1": round(best_f1, 4),
        "test_accuracy": round(float(report["accuracy"]), 4),
        "test_macro_precision": round(float(report["macro avg"]["precision"]), 4),
        "test_macro_recall": round(float(report["macro avg"]["recall"]), 4),
        "test_macro_f1": round(float(report["macro avg"]["f1-score"]), 4),
        "test_weighted_f1": round(float(report["weighted avg"]["f1-score"]), 4),
        "per_class": {
            c: {
                "precision": round(float(report[c]["precision"]), 4),
                "recall": round(float(report[c]["recall"]), 4),
                "f1": round(float(report[c]["f1-score"]), 4),
                "support": int(report[c]["support"]),
            }
            for c in CLASS_NAMES
        },
    }
    with open(os.path.join(out_dir, "evaluation_metrics.json"), "w", encoding="utf-8") as f:
        json.dump(metrics, f, ensure_ascii=False, indent=2)
    print(f"=== KẾT QUẢ TEST {arch_label} ===")
    print(json.dumps(metrics, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
