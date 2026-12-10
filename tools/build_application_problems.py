#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build the independent open-answer mathematics problem sidecar."""
from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REVIEW_LIST = ROOT / "题库导入审阅" / "待审阅题目-最新版.jsonl"
OUTPUT = ROOT / "question-bank" / "application-problems.json"
SOLUTION_REASON = "主观解答题"
FILL_BLANK_REASON = "填空题"

# The text screen is intentionally conservative: it selects regular shared-bank
# problems with a concrete everyday/measurement context and a numeric question.
SCENE_RE = re.compile(
    r"小明|小红|小华|小丽|小军|小美|妈妈|爸爸|老师|同学|全班|一班|二班|学校|图书馆|书店|商店|超市|仓库|果园|操场|公园|农场|花坛|菜地|水龙头|火车|汽车|自行车|电梯|医院|家里|从家|从学校|一袋|一盒|一箱|一瓶|一辆|一根绳|一段绳|彩带|橡皮|笔记本|铅笔|故事书|本子|水池|花盆|蛋糕|饼干|苹果|梨|水果|红花|气球|每.{0,8}(人|本|支|个|盒|箱|元|小时|米|千克)|买|卖|付出|找回|借出|归还|运来|拿走|送出|吃掉|飞来|开来|开走|分给|装满|装箱|种了|修了|跑了|行了|工作|生产|浇水|节约|购买|价格|原价|利息|打.{0,2}折|小时行|每小时|经过"
)
ASK_RE = re.compile(
    r"多少|几|一共|总共|合计|还剩|剩下|多.{0,3}少|少.{0,3}多|比.*长|比.*短|比.*高|比.*矮|比.*重|比.*轻|面积|周长|体积|需要|应付|找回|要.*元|可.*买|还能|至少|平均|共"
)

# Manually reviewed contextual prompts that the conservative text screen misses.
FILL_BLANK_EXTRA_INCLUDES = set("""
cnm_p006_q1 cnm_p006_q3 cnm_p010_q2 cnm_p010_q3 cnm_p018_q1 cnm_p019_q3
cnm_p020_q1 cnm_p020_q2 cnm_p021_q3 cnm_p030_q1 cnm_p030_q2 cnm_p030_q3
cnm_p033_q2 cnm_p034_q1 cnm_p034_q2 cnm_p034_q3 cnm_p251_q1 cnm_p251_q2
cnm_p259_q4 cnm_p005_q3 cnm_p037_q3 cnm_p040_q3 cnm_p041_q4 cnm_p045_q2
cnm_p045_q3 cnm_p045_q4 cnm_p047_q3 cnm_p050_q2 cnm_p050_q3 cnm_p051_q1
cnm_p051_q2 cnm_p051_q3 cnm_p052_q1 cnm_p052_q2 cnm_p063_q3 cnm_p065_q1
cnm_p072_q1 cnm_p072_q2 cnm_p266_q2 cnm_p266_q3 cnm_p266_q4 cnm_p272_q2
cnm_p273_q2 cnm_p273_q3 cnm_p273_q4 cnm_p079_q2 cnm_p079_q3 cnm_p080_q3
cnm_p081_q2 cnm_p081_q3 cnm_p081_q4 cnm_p089_q3 cnm_p091_q4 cnm_p095_q2
cnm_p095_q4 cnm_p227_q4 cnm_p278_q2 cnm_p103_q3 cnm_p130_q2 cnm_p130_q3
cnm_p235_q1 cnm_p098_q4 cnm_p147_q3 cnm_p148_q3 cnm_p149_q3 cnm_p150_q2
cnm_p150_q3 cnm_p150_q4 cnm_p160_q4 cnm_p161_q4 cnm_p163_q3 cnm_p164_q4
cnm_p165_q2 cnm_p165_q4 cnm_p169_q3 cnm_p173_q3 cnm_p173_q4 cnm_p174_q3
cnm_p174_q4 cnm_p243_q3 cnm_p243_q4 cnm_p177_q3 cnm_p178_q3 cnm_p178_q4
cnm_p179_q3 cnm_p183_q3 cnm_p184_q4 cnm_p187_q4 cnm_p191_q2 cnm_p191_q4
cnm_p194_q4 cnm_p196_q4 cnm_p197_q1 cnm_p197_q2 cnm_p197_q3 cnm_p197_q4
cnm_p198_q3 cnm_p202_q2 cnm_p202_q4 cnm_p212_q2 cnm_p212_q3 cnm_p212_q4
cnm_p213_q2 cnm_p241_q2 cnm_p242_q2 cnm_p250_q2
""".split())
FILL_BLANK_EXCLUDES = set("""
cnm_p024_q4 cnm_p047_q1 cnm_p047_q4 cnm_p274_q2 cnm_p280_q4 cnm_p144_q4
cnm_p152_q4 cnm_p176_q2 cnm_p239_q1 cnm_p239_q2 cnm_p239_q3 cnm_p200_q2
cnm_p216_q3 cnm_p216_q4 cnm_p237_q3
""".split())
# These three AI-thinking records are explicitly tagged as application/economic
# problems and remain in their original grade; the other olympiad-style blanks
# are not swept into the regular application section.
AI_APPLICATION_IDS = {
    "amt-ff1883608a7cd9689dc00e6c-v1",
    "amt-2a35c65768ee34e6c4a4fc91-v1",
    "amt-899580feadf36b2f04d6047a-v1",
}


def is_application_fill_blank(row: dict) -> bool:
    source_id = str(row.get("originalId") or "").strip()
    if source_id in FILL_BLANK_EXCLUDES:
        return False
    if source_id in AI_APPLICATION_IDS:
        return True
    if row.get("source") != "小马错题本共享题库":
        return False
    if source_id in FILL_BLANK_EXTRA_INCLUDES:
        return True
    text = str(row.get("text") or "")
    return bool(SCENE_RE.search(text) and ASK_RE.search(text))


def main() -> None:
    if not REVIEW_LIST.is_file():
        raise FileNotFoundError(f"Review list not found: {REVIEW_LIST}")
    if not OUTPUT.parent.is_dir():
        raise FileNotFoundError(f"Question-bank directory not found: {OUTPUT.parent}")

    by_grade = {str(grade): [] for grade in range(1, 7)}
    seen_ids: set[str] = set()
    selected = 0
    with REVIEW_LIST.open("r", encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, 1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSONL at line {line_number}: {exc}") from exc

            reasons = row.get("exclusionReasons") or []
            if row.get("subject") != "math":
                continue

            if SOLUTION_REASON in reasons:
                if row.get("questionType") != "solution":
                    raise ValueError(f"Expected a solution question at line {line_number}")
                adaptation = "subjective_solution"
            elif FILL_BLANK_REASON in reasons and is_application_fill_blank(row):
                if row.get("questionType") != "fill_blank":
                    raise ValueError(f"Expected a fill_blank question at line {line_number}")
                adaptation = "contextual_fill_blank"
            else:
                continue

            grade = str(row.get("grade") or "")
            if grade not in by_grade:
                raise ValueError(f"Unsupported grade at line {line_number}: {grade!r}")
            source_id = str(row.get("originalId") or "").strip()
            if not source_id or source_id in seen_ids:
                raise ValueError(f"Missing or duplicate source ID at line {line_number}: {source_id!r}")
            seen_ids.add(source_id)

            stem = str(row.get("text") or "").strip()
            answer = str(row.get("answer") or "").strip()
            solution = str(row.get("analysis") or "").strip()
            if not stem or not answer or not solution:
                raise ValueError(f"Missing stem/answer/analysis at line {line_number}: {source_id}")

            by_grade[grade].append({
                "id": source_id,
                "adaptation": adaptation,
                "grade": int(grade),
                "semester": str(row.get("semester") or ""),
                "stem": stem,
                "answer": answer,
                "solution": solution,
                "knowledgePoints": row.get("knowledgePoints") or [],
                "source": str(row.get("source") or ""),
                "sourceFile": str(row.get("sourceFile") or ""),
                "license": str(row.get("license") or ""),
            })
            selected += 1

    counts = Counter({grade: len(items) for grade, items in by_grade.items()})
    if selected != sum(counts.values()):
        raise AssertionError("Question count does not match grade totals")
    if selected == 0:
        raise ValueError("No matching subjective mathematics problems were found")

    payload = {
        "format": 1,
        "selection": {
            "subject": "math",
            "questionGroups": [
                {"exclusionReason": SOLUTION_REASON, "questionType": "solution"},
                {
                    "exclusionReason": FILL_BLANK_REASON,
                    "questionType": "fill_blank",
                    "policy": "Select concrete contextual quantity/measurement problems, preserve source grade, and leave abstract computation, pattern, geometry-recall, and most olympiad-style problems in the review list.",
                },
            ],
        },
        "total": selected,
        "gradeCounts": {str(grade): counts[str(grade)] for grade in range(1, 7)},
        "byGrade": by_grade,
    }
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(OUTPUT), "total": selected, "gradeCounts": payload["gradeCounts"]}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
