# AdVision ML Pipeline (Local Training & Inference)

Pipeline huấn luyện và phục vụ cục bộ cho **AdVision AI** trên dữ liệu thực tế `CGL-Dataset` (CC BY-NC-SA 4.0).  
Thư mục này được loại trừ khỏi Vercel qua `.vercelignore`.

## 1. Dữ liệu (`dataset/` & `raw_csv/`)
- **Nguồn:** `creative-graphic-design/CGL-Dataset` (Hugging Face, `CC BY-NC-SA 4.0`) — ảnh quảng cáo thương mại còn nguyên chữ, logo, khung nền. *(Lưu ý: `RADM_dataset` / CGL-Dataset v2 chứa ảnh đã xóa chữ `_mask002.jpg`, chỉ dùng cho bài toán tạo bố cục trên nền trống.)*
- **Raw CSV (mở trực tiếp bằng Excel):** `ml_pipeline/raw_csv/` gồm 15 tệp CSV gốc (`test_0000.csv`, `validation_0000.csv`, `train_0000.csv`..`train_0012.csv`).
- **Tập huấn luyện / đánh giá đã chuẩn hóa:** `1.600 train / 400 val / 300 test` (tổng 2.300 ảnh, 11.192 bounding box gốc).

## 2. Kết quả thực nghiệm (tập Test độc lập: 300 ảnh, 1.440 đối tượng)

### 2.1. So sánh các mô hình Object Detection (logo, text, underlay)

| Mô hình | Precision | Recall | mAP@50 | mAP@50-95 | `logo` | `text` | `underlay` |
|---|---:|---:|---:|---:|---:|---:|---:|
| **YOLOv8s (Transfer Learning)** | 0,8434 | **0,8686** | 0,8920 | **0,7570** | 0,8378 | 0,9208 | 0,9175 |
| YOLOv8n (Transfer Learning) | **0,8754** | 0,8537 | **0,8952** | 0,7459 | 0,8446 | 0,9195 | **0,9216** |
| YOLO26s (Transfer Learning) | 0,8662 | 0,8511 | 0,8950 | 0,7189 | **0,8478** | **0,9219** | 0,9154 |

→ Mô hình tốt nhất theo `mAP@50-95` là **YOLOv8s (`0,7570`)**.

### 2.2. Phân loại mật độ chữ (CNN — EfficientNet-B0, 3 lớp theo phân vị train P33=7,8%, P67=10,4%)
- Best Val Macro-F1: **`0,6966`** (Epoch 4/15)
- Test Accuracy: **`59,0%`** | Macro-F1: **`0,5852`** | Weighted-F1: **`0,5939`**
- F1 từng lớp: `Thấp (≤7,8%)` = `0,6701`, `Trung bình (7,8–10,4%)` = `0,4127`, `Cao (>10,4%)` = `0,6728`.

### 2.3. Đối chứng đo mật độ chữ so với Ground Truth (300 ảnh test)

| Phương pháp | MAE (điểm %) | RMSE (điểm %) |
|---|---:|---:|
| Sobel 10×10 (Heuristic cũ) | 54,01% | 56,03% |
| **YOLOv8s (Tự huấn luyện)** | **1,25%** | **2,12%** |

→ Giảm **97,7%** sai số tuyệt đối trung bình (MAE).

## 3. Chạy server cục bộ & kết nối với Vercel

```powershell
python ml_pipeline/05_serve_local_ai.py
```

Hoặc nhấn đúp `ml_pipeline/run_local_server.bat`.  
Mở tunnel HTTPS khi demo qua Vercel:

```powershell
cloudflared tunnel --url http://localhost:8000
```
