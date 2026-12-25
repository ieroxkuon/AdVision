# Mô hình phát hiện thành phần ảnh quảng cáo (YOLOv8n)

Nhánh thực nghiệm này **fine-tune** (tinh chỉnh) mô hình phát hiện đối tượng
YOLOv8n từ trọng số có sẵn để nhận diện ba thành phần trên ảnh quảng cáo:
`logo`, `text` (vùng chữ) và `underlay` (khung nền / nút nhấn).

Mô hình đóng vai trò **nguồn đầu vào bổ trợ** cho hệ thống: nó cung cấp vị trí
và độ tin cậy của các thành phần, còn phân tích ngữ nghĩa, chấm điểm và hội
thoại vẫn do AI Agent đảm nhiệm. Đây không phải mô hình ngôn ngữ và không
được huấn luyện từ đầu.

## 1. Pipeline tổng quan

```
CGL-Dataset (COCO)          YOLOv8n pretrained        FastAPI server
      │                          │                        │
      ▼                          ▼                        ▼
step1_prepare_data.py ──► dataset/ (YOLO format) ──► step2_train.py
 (tải + chuyển nhãn)      images/ + labels/          fine-tune 3 lớp
                                                        │
                              ┌─────────────────────────┘
                              ▼
                     runs/advision_yolo/weights/best.pt
                              │
              ┌───────────────┼────────────────┐
              ▼               ▼                ▼
      step3_evaluate.py  step4_serve.py    web app (chế độ Local Model)
      (P/R/mAP trên      (/predict,        gọi POST /analyze
       tập test)          /analyze)        → nhận xét + REGION
```

## 2. Dữ liệu

- Nguồn: [CGL-Dataset](https://huggingface.co/datasets/creative-graphic-design/CGL-Dataset)
  (giấy phép CC BY-NC-SA 4.0 — cần kiểm tra điều kiện trước khi phân phối).
- Chuyển nhãn COCO → YOLO: `category_id` 1→`logo`, 2→`text`, 3→`underlay`;
  hộp `[x, y, w, h]` pixel → `[class, xc, yc, w, h]` chuẩn hóa.
- Tập test lấy từ phần validation nguồn với offset tiếp theo (không phải test
  chính thức của dataset gốc).

| Tập | Ảnh | Instance (logo / text / underlay) |
|-----|-----|-----------------------------------|
| train | 600 | 396 / 1818 / 687 |
| val   | 150 | 92 / 455 / 168 |
| test  | 100 | 56 / 289 / 100 |

Chi tiết: `dataset/eda_summary.json`.

## 3. Huấn luyện

```powershell
python ml_pipeline/step1_prepare_data.py --train 600 --val 150 --test 100
python ml_pipeline/step2_train.py --epochs 20 --imgsz 640 --batch 8
python ml_pipeline/step3_evaluate.py
python ml_pipeline/step4_serve.py
```

- Trọng số khởi tạo: `yolov8n.pt` (pretrained COCO) — **fine-tune**, không
  train từ đầu.
- Cấu hình: epochs 20, ảnh 640×640, batch 8, early stopping `patience=8`,
  GPU nếu có (CUDA) nếu không chạy CPU.
- Do khởi tạo từ trọng số pretrained, mô hình hội tụ nhanh: kết quả ghi nhận
  trong `runs/advision_yolo/results.csv` cho thấy metric tăng rõ sau các
  epoch đầu; trọng số tốt nhất lưu tại `weights/best.pt`.

## 4. Kết quả đánh giá (tập test 100 ảnh)

Nguồn: `runs/advision_yolo/evaluation_metrics.json`

| Chỉ số | Giá trị |
|--------|---------|
| Precision | 0.673 |
| Recall | 0.685 |
| mAP@50 | 0.736 |
| mAP@50-95 | 0.541 |
| mAP50 — logo | 0.621 |
| mAP50 — text | 0.813 |
| mAP50 — underlay | 0.774 |

Artifact trực quan trong `runs/advision_yolo/val/`: đường cong
Precision–Recall/F1, confusion matrix, và ảnh `val_batch*_pred.jpg`
(prediction) đối chiếu `val_batch*_labels.jpg` (ground truth).

## 5. Cấu trúc thư mục

```
ml_pipeline/
├── README.md                  # tài liệu này
├── requirements.txt           # fastapi, ultralytics, torch, pillow...
├── step1_prepare_data.py      # tải CGL-Dataset, chuyển nhãn COCO→YOLO, EDA
├── step2_train.py             # fine-tune YOLOv8n
├── step3_evaluate.py          # đánh giá trên tập test, xuất metrics JSON
├── step4_serve.py             # FastAPI inference server (cổng 8000)
├── dataset/                   # dữ liệu YOLO format (gitignored, ~46 MB)
│   ├── data.yaml              #   cấu hình dataset cho ultralytics
│   ├── eda_summary.json       #   thống kê số ảnh/instance từng tập
│   ├── images/{train,val,test}/
│   └── labels/{train,val,test}/
└── runs/advision_yolo/        # kết quả huấn luyện (gitignored, ~62 MB)
    ├── args.yaml              #   toàn bộ tham số huấn luyện
    ├── results.csv            #   metric theo từng epoch
    ├── weights/{best,last}.pt #   trọng số mô hình
    ├── evaluation_metrics.json#   kết quả đánh giá tập test
    └── val/                   #   đường cong PR, confusion matrix, ảnh pred
```

## 6. Chạy dịch vụ suy luận

```powershell
python ml_pipeline/step4_serve.py
Invoke-RestMethod http://localhost:8000/health
```

- `POST /predict` — trả danh sách detection thô (label, confidence, box).
- `POST /analyze` — trả kết quả dạng văn bản + dòng `REGION` (hoặc JSON
  Rubric khi `mode="rubric"`) để tương thích luồng xử lý của web app.
- Trên web: Cài đặt → bật "Mô hình tự huấn luyện". URL mặc định lấy từ
  biến môi trường `LOCAL_MODEL_PUBLIC_URL` (admin có thể nhập URL riêng).
  Khi deploy Vercel cần expose server này qua HTTPS public (ví dụ tunnel).

## 7. Giới hạn đã biết

- Mô hình chỉ phát hiện **vị trí và loại** thành phần; không đọc nội dung
  chữ, không đánh giá ngữ nghĩa thông điệp.
- `underlay` không mặc nhiên là nút CTA; không phát hiện được một thành
  phần không chứng minh thành phần đó không tồn tại.
- Dữ liệu nguồn thiên về poster tiếng Trung — khả năng khái quát sang quảng
  cáo tiếng Việt cần thêm dữ liệu kiểm chứng.
- FastAPI hiện chưa có xác thực, `allow_origins=["*"]` — chỉ dùng trong môi
  trường demo được kiểm soát; cần bổ sung auth, giới hạn dung lượng/tốc độ
  trước khi mở công khai.
