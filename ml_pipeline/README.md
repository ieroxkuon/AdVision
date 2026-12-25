# AdVision — Ad Component Detector

Fine-tuned **YOLOv8n** object detector for advertising creatives. Detects
three component classes — `logo`, `text`, `underlay` — and serves results
to the AdVision web app as an optional local inference backend.

This is a detection model only: it localizes components, it does not read
text or analyze marketing semantics. Semantic analysis remains the role of
the vision-language model in the main application.

## Pipeline

```
CGL-Dataset (COCO)     YOLOv8n pretrained      FastAPI server
      │                       │                      │
      ▼                       ▼                      ▼
step1_prepare_data.py ─► dataset/ (YOLO fmt) ─► step2_train.py
  download + convert        images/ labels/      fine-tune
                                                   │
                              ┌────────────────────┘
                              ▼
                    runs/advision_yolo/weights/best.pt
                              │
              ┌───────────────┼─────────────────┐
              ▼               ▼                 ▼
      step3_evaluate.py  step4_serve.py   web app (Local Model mode)
       test metrics       /predict /analyze   POST /analyze
```

## Dataset

Source: [CGL-Dataset](https://huggingface.co/datasets/creative-graphic-design/CGL-Dataset)
(CC BY-NC-SA 4.0 — verify license terms before redistribution).

COCO → YOLO conversion in `step1_prepare_data.py`:

| COCO `category_id` | YOLO class | Meaning            |
|--------------------|------------|--------------------|
| 1                  | 0 `logo`   | brand logo         |
| 2                  | 1 `text`   | text region        |
| 3                  | 2 `underlay` | text/button backdrop |

Bounding boxes are converted from pixels to normalized
`(class, xc, yc, w, h)` format. The test split is drawn from the source
validation split at a non-overlapping offset.

| Split | Images | Instances (logo / text / underlay) |
|-------|--------|------------------------------------|
| train | 600    | 396 / 1818 / 687                   |
| val   | 150    | 92 / 455 / 168                     |
| test  | 100    | 56 / 289 / 100                     |

See `dataset/eda_summary.json` for full statistics.

## Training

```powershell
python ml_pipeline/step1_prepare_data.py --train 600 --val 150 --test 100
python ml_pipeline/step2_train.py --epochs 20 --imgsz 640 --batch 8
python ml_pipeline/step3_evaluate.py
```

- Initializes from pretrained `yolov8n.pt` (COCO) — fine-tuning, not
  training from scratch.
- Config: 20 epochs, 640×640 input, batch 8, early stopping `patience=8`,
  CUDA when available, CPU fallback.
- All hyperparameters are logged to `runs/advision_yolo/args.yaml`;
  per-epoch metrics to `results.csv`; best weights to `weights/best.pt`.

## Evaluation (test split, 100 images)

Source: `runs/advision_yolo/evaluation_metrics.json`

| Metric    | Value |
|-----------|-------|
| Precision | 0.788 |
| Recall    | 0.782 |
| mAP@50    | 0.809 |
| mAP@50-95 | 0.687 |

Per-class mAP50: logo 0.712, text 0.888, underlay 0.828.

Visual artifacts in `runs/advision_yolo/val/`: precision–recall and F1
curves, confusion matrix, and prediction-vs-ground-truth batch images.

## Serving

```powershell
python ml_pipeline/step4_serve.py   # FastAPI on :8000
```

| Endpoint    | Purpose                                                        |
|-------------|----------------------------------------------------------------|
| `GET /health`  | Liveness + `modelReady` flag                                  |
| `POST /predict`| Raw detections: label, confidence, normalized box            |
| `POST /analyze`| App-compatible output: review text + `REGION` lines, or Rubric JSON (`mode="rubric"`) |

The web app calls `/analyze` when "Local model" mode is enabled in
Settings. The public URL is provided by `LOCAL_MODEL_PUBLIC_URL` on the
hosting platform or entered manually by an admin user. The Python service
is not deployed to Vercel — it must run on a separate host reachable over
HTTPS.

## Project structure

```
ml_pipeline/
├── step1_prepare_data.py   # download CGL-Dataset, COCO→YOLO, EDA
├── step2_train.py          # fine-tune YOLOv8n
├── step3_evaluate.py       # test-split evaluation → metrics JSON
├── step4_serve.py          # FastAPI inference server
├── requirements.txt
├── dataset/                # YOLO-format data (gitignored)
│   ├── data.yaml
│   ├── eda_summary.json
│   └── images|labels/{train,val,test}/
└── runs/advision_yolo/     # training output (gitignored)
    ├── args.yaml           #   full training config
    ├── results.csv/.svg    #   per-epoch metrics / curves
    ├── weights/{best,last}.pt
    ├── evaluation_metrics.json
    └── val/                #   PR curves, confusion matrix, pred images
```

## Limitations

- Detects **location and class only** — no OCR, no semantic analysis.
- `underlay` is not necessarily a CTA button; a missed detection does not
  prove the component is absent.
- Training data skews toward Chinese-language posters; generalization to
  Vietnamese ad creatives needs further validation.
- The FastAPI server currently has no authentication and allows all
  origins — restrict access before any public deployment.
