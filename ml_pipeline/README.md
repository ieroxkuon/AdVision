# AdVision ML Pipeline (Local Training & Inference)

Pipeline huấn luyện và phục vụ cục bộ cho **AdVision AI** trên dữ liệu thực tế `CGL-Dataset` (CC BY-NC-SA 4.0).  
Thư mục này được loại trừ khỏi Vercel qua `.vercelignore`.

## 1. Cấu trúc

```
ml_pipeline/
├── 01_prepare_dataset.py   # Tải CGL-Dataset, làm sạch, nhãn YOLO + nhãn CNN, biểu đồ EDA
├── 02_train_detector.py    # Huấn luyện YOLOv8s / YOLOv8n (finetune & scratch)
├── 03_train_classifier.py  # Huấn luyện CNN EfficientNet-B0 / MobileNetV3-Small (PyTorch)
├── 04_evaluate_all.py      # Đánh giá tập test, so sánh các mô hình, đối chứng Sobel vs YOLO
├── 05_serve_local_ai.py    # FastAPI server: /health, /detect, /classify, /optimize, /analyze
├── run_local_server.bat    # Khởi chạy nhanh server cổng 8000 trên Windows
└── requirements.txt
```

## 2. Chạy tuần tự

```powershell
python ml_pipeline/01_prepare_dataset.py --train 1600 --val 400 --test 300
python ml_pipeline/02_train_detector.py --arch yolov8s --mode finetune --epochs 25 --batch 4
python ml_pipeline/02_train_detector.py --arch yolov8n --mode scratch  --epochs 25 --batch 8
python ml_pipeline/03_train_classifier.py --arch efficientnet_b0 --epochs 20 --batch 16
python ml_pipeline/04_evaluate_all.py
```

## 3. Chạy server & kết nối với Vercel

```powershell
python ml_pipeline/05_serve_local_ai.py
```

Mở tunnel HTTPS (khi demo qua Vercel):

```powershell
cloudflared tunnel --url http://localhost:8000
```

Dán URL HTTPS vào **Cài đặt → Địa chỉ mô hình cục bộ** (tài khoản Admin) hoặc biến môi trường `LOCAL_MODEL_PUBLIC_URL` trên Vercel.
