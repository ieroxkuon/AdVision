@echo off
title AdVision Local AI Server (YOLOv8n + MobileNetV3-Small)
echo ============================================================
echo   Khoi dong AdVision Local Trained AI Server (Port 8000)
echo ============================================================
cd /d "%~dp0.."
python ml_pipeline/05_serve_local_ai.py
pause
