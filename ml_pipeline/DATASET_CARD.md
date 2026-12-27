# Dataset Card — CGL-Dataset (Subset 2.300 ảnh)

## 1. Nguồn gốc & Bản quyền
- **Tên gốc:** CGL-Dataset (Creative Graphic Design Layout Dataset)
- **Nguồn tải:** https://huggingface.co/datasets/creative-graphic-design/CGL-Dataset
- **Giấy phép:** CC BY-NC-SA 4.0 (nghiên cứu học thuật)
- **Tính nguyên bản:** Ảnh quảng cáo thương mại thực tế kèm tọa độ bounding box do người gán nhãn (ground truth). Không chỉnh sửa ảnh gốc, không dùng AI sinh ảnh hay sinh nhãn.

## 2. Quy mô & Phân chia tập dữ liệu (`dataset/eda_summary.json`)

| Tập | Số ảnh | `logo` | `text` | `underlay` | Tổng đối tượng | Kích thước TB | Tỷ lệ chữ TB |
|---|---:|---:|---:|---:|---:|---:|---:|
| `train` | 1.600 | 1.059 | 4.943 | 1.871 | 7.873 | 513 × 750 | 9,51% |
| `val` | 400 | 256 | 1.186 | 437 | 1.879 | 513 × 750 | 9,40% |
| `test` | 300 | 183 | 918 | 339 | 1.440 | 512 × 749 | 10,17% |
| **Tổng** | **2.300** | **1.498** | **7.047** | **2.647** | **11.192** | — | — |

Tập `test` lấy từ split `validation` của nguồn gốc với `offset = 400..700`, hoàn toàn tách biệt với `val` (`offset = 0..400`) và `train` — đảm bảo không rò rỉ dữ liệu.

## 3. Nhãn cho hai bài toán học sâu

### 3.1. Phát hiện đối tượng (Object Detection — YOLO26s / YOLO26n / YOLOv8n)
- `0: logo` — Biểu tượng thương hiệu
- `1: text` — Vùng chứa văn bản quảng cáo
- `2: underlay` — Khung nền trang trí chữ / vùng nhấn CTA

### 3.2. Phân loại mật độ chữ (Image Classification — EfficientNetV2-S / EfficientNet-B0 / MobileNetV3-Small)
Nhãn được tính trực tiếp từ hợp mặt nạ nhị phân (union mask) của các bounding box `text` ground truth, chia theo phân vị tam phân (tertiles) của **tập `train`** (**P33 = 7,8%**, **P67 = 10,4%**), lưu cố định trong `dataset/eda_summary.json` và dùng chung cho toàn bộ script huấn luyện và suy luận:

| Lớp | Ngưỡng diện tích chữ | `train` | `val` | `test` |
|---|---|---:|---:|---:|
| `0: thap_toi_gian` | ≤ 7,8% | 535 | 146 | 94 |
| `1: trung_binh_can_bang` | 7,8% – 10,4% | 530 | 127 | 90 |
| `2: cao_nhieu_chu` | > 10,4% | 535 | 127 | 116 |

## 4. Biểu đồ EDA (`artifacts/eda/`)
- `dataset_samples_grid.png`: Ảnh mẫu thực tế kèm bounding box gốc và nhãn mật độ chữ
- `eda_class_distribution.png`: Phân bố đối tượng theo tập train/val/test
- `eda_cnn_label_distribution.png`: Histogram tỷ lệ diện tích chữ và phân bố 3 lớp CNN
- `eda_bbox_analysis.png`: Phân bố kích thước tương đối bounding box
