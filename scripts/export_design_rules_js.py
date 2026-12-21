#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
=============================================================================
ADVISION AI - EXPORT DESIGN RULES DATA (JSON -> JS SINGLE SOURCE OF TRUTH)
=============================================================================
Doc data/design_rules.json (Knowledge Base v2 - schema nhieu tang) va xuat
client/js/designRulesData.js dinh nghia window.DESIGN_RULES_DATA de
rulesService.js tieu thu. Dam bao runtime frontend va tai lieu biên dich
luon dong bo voi mot nguon JSON duy nhat.
Chay: python scripts/export_design_rules_js.py
=============================================================================
"""
import json
import sys
from pathlib import Path

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BASE_DIR = Path(__file__).resolve().parent.parent
RULES_JSON_PATH = BASE_DIR / "data" / "design_rules.json"
OUTPUT_JS_PATH = BASE_DIR / "client" / "js" / "designRulesData.js"

HEADER = """/**
 * =============================================================================
 * ADVISION AI - DESIGN RULES DATA (GENERATED FILE - DO NOT EDIT)
 * =============================================================================
 * File nay duoc sinh tu dong boi scripts/export_design_rules_js.py
 * Nguon du lieu duy nhat: data/design_rules.json (Knowledge Base v2)
 * Schema: principle -> metric -> checklist -> anti-pattern -> vi du
 *          -> audit hint -> remediation -> nguon trich dan.
 * =============================================================================
 */

"""


def main() -> int:
    if not RULES_JSON_PATH.exists():
        print(f"Khong tim thay {RULES_JSON_PATH}")
        return 1

    with open(RULES_JSON_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    rules = data.get("rules", [])
    if not rules:
        print("design_rules.json khong chua rule nao.")
        return 1

    payload = {
        "rulebook_version": data.get("rulebook_version", "2.0"),
        "schema": data.get("schema", "advision-rulebook/v2"),
        "generated_source": data.get("generated_source", ""),
        "categories": data.get("categories", {}),
        "rules": rules,
    }

    js = HEADER + "window.DESIGN_RULES_DATA = " + json.dumps(payload, ensure_ascii=False, indent=2) + ";\n"
    OUTPUT_JS_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_JS_PATH.write_text(js, encoding="utf-8")

    print(f"OK  {OUTPUT_JS_PATH.name}: {len(rules)} quy chuan / {len(payload['categories'])} danh muc")
    return 0


if __name__ == "__main__":
    sys.exit(main())
