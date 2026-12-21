#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ADVISION AI - TRICH XUAT VAN BAN TU PDF NGUON NGHIEN CUU
Doc toan bo *.pdf trong thu muc trainingdocs ben ngoai repo
(../../trainingdocs tinh tu goc du an) va xuat .txt cung ten
sang ../trainingdocs_txt de phuc vu chung cat tri thuc quy chuan.
"""
import sys
import pdfplumber
from pathlib import Path

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BASE_DIR = Path(__file__).resolve().parent.parent          # repo root
SRC_DIR = BASE_DIR.parent / "trainingdocs"                  # TN/trainingdocs
OUT_DIR = BASE_DIR.parent / "trainingdocs_txt"              # TN/trainingdocs_txt


def extract_one(pdf_path: Path, out_path: Path) -> int:
    pages = 0
    with pdfplumber.open(str(pdf_path)) as pdf, open(out_path, "w", encoding="utf-8") as out:
        out.write(f"# SOURCE: {pdf_path.name}\n")
        for i, page in enumerate(pdf.pages, 1):
            text = page.extract_text() or ""
            out.write(f"\n===== PAGE {i} =====\n{text}\n")
            pages = i
            if i % 50 == 0:
                print(f"  ... {pdf_path.name}: page {i}")
    return pages


def main():
    if not SRC_DIR.exists():
        print(f"Khong tim thay thu muc nguon: {SRC_DIR}")
        sys.exit(1)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    pdfs = sorted(SRC_DIR.glob("*.pdf"))
    # Bo qua file hop nhat 40MB (trung lap noi dung 16 file)
    pdfs = [p for p in pdfs if not p.name.startswith("TAI_LIEU_NGHIEN_CUU_HOP_NHAT")]
    print(f"Tim thay {len(pdfs)} PDF nguon tai {SRC_DIR}")
    for pdf in pdfs:
        out_path = OUT_DIR / (pdf.stem + ".txt")
        try:
            n = extract_one(pdf, out_path)
            size_kb = out_path.stat().st_size / 1024
            print(f"OK  {pdf.name}: {n} trang -> {size_kb:.0f} KB text")
        except Exception as e:
            print(f"ERR {pdf.name}: {e}")
    print(f"\nHoan tat. Text da xuat tai: {OUT_DIR}")


if __name__ == "__main__":
    main()
