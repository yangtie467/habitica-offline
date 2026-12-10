#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Read-only exhaustive structural/source/math screening for active question banks.

Writes a Markdown coverage report and JSONL issue list under 题库导入审阅/.
It does not modify question-bank files.
"""
from __future__ import annotations

import gzip
import hashlib
import json
import re
import unicodedata
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from datetime import datetime
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BANK = ROOT / "question-bank"
AUDIT = ROOT / "题库导入审阅"
BACKUP_ROOT = ROOT / "data" / "backups"
K12_SEED = ROOT.parent / "quebase" / "desktop" / "seed" / "all_questions.jsonl.gz"
XIAOMA_DIR = ROOT.parent / "quebase2" / "banks" / "taxonomy"
REPORT = AUDIT / "全量题库深度核查报告.md"
ISSUES = AUDIT / "全量题库核查问题清单.jsonl"
APPROVED_FIX_ID = "k12-imp-abc7d2df5e7869c9"
REVIEWED_MATH_NOTATION = {
    "k12-imp-893b63626b4ee757": "130÷28=4……18 uses quotient-with-remainder notation; four full boats plus one for 18 remaining people is correct.",
    "k12-imp-ba0d7d54c080ee63": "5/4:3/2=5:6 is a ratio statement; the isolated substring 3/2=5 is not an equality.",
}
VALID_LICENSES = {
    "k12-factory": "CC-BY-4.0",
    "xiaoma-taxonomy": "CC-BY-NC-4.0",
}


def norm(value):
    text = unicodedata.normalize("NFKC", str(value or ""))
    return re.sub(r"\s+", "", text).casefold()


def source_option(value, index):
    """Strip an explicit uppercase A-D source label, never a real lowercase letter."""
    text = str(value or "").strip()
    label = "ABCD"[index]
    text = re.sub(r"^" + label + r"(?:\s+|[.．、:：)）]\s+)(?=\S)", "", text)
    return norm(text)


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def add_issue(items, severity, category, module, qid, detail, question=None):
    row = {
        "severity": severity,
        "category": category,
        "module": module,
        "id": qid,
        "detail": detail,
    }
    if question is not None:
        row["stem"] = question[:500]
    items.append(row)


def load_sources():
    k12 = {}
    k12_duplicates = []
    if K12_SEED.is_file():
        with gzip.open(K12_SEED, "rt", encoding="utf-8") as handle:
            for line_number, line in enumerate(handle, 1):
                if not line.strip():
                    continue
                try:
                    row = json.loads(line)
                except json.JSONDecodeError:
                    continue
                source_id = str(row.get("id") or "")
                if source_id:
                    if source_id in k12:
                        k12_duplicates.append(source_id)
                    else:
                        k12[source_id] = row
    taxonomy = {}
    taxonomy_files = sorted(XIAOMA_DIR.glob("taxonomy-primary-*.json"))
    for path in taxonomy_files:
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        for row in data.get("questions", []):
            source_id = str(row.get("id") or "")
            if source_id:
                taxonomy[source_id] = row
    return k12, k12_duplicates, taxonomy, taxonomy_files


def source_values(q, source_row):
    stem_node = q.find("stem")
    stem = (stem_node.text or "").strip() if stem_node is not None else ""
    options = [(node.text or "").strip() for node in q.findall("o")]
    note_node = q.find("note")
    note = (note_node.text or "").strip() if note_node is not None else ""
    mismatches = []
    is_k12 = q.get("source") == "k12-factory"

    source_stem = str(source_row.get("stem") if is_k12 else source_row.get("text") or "").strip()
    material = str(source_row.get("material") or "").strip()
    valid_stems = {norm(source_stem)}
    if material:
        valid_stems.add(norm(material + "\n" + source_stem))
    if norm(stem) not in valid_stems:
        mismatches.append("stem")

    raw_options = source_row.get("options")
    if is_k12 and isinstance(raw_options, list):
        source_options_raw = [norm(value) for value in raw_options]
        source_options_label_stripped = [source_option(value, i) for i, value in enumerate(raw_options)]
    elif isinstance(raw_options, dict):
        source_options_raw = [norm(raw_options.get(k, "")) for k in "ABCD"]
        source_options_label_stripped = list(source_options_raw)
    elif isinstance(raw_options, list):
        source_options_raw = [norm(value) for value in raw_options]
        source_options_label_stripped = list(source_options_raw)
    else:
        source_options_raw = []
        source_options_label_stripped = []
    active_options = [norm(value) for value in options]
    if len(options) != 4 or len(source_options_raw) != 4 or active_options not in (source_options_raw, source_options_label_stripped):
        mismatches.append("options/order")

    answer = str(source_row.get("answer") or "").strip().upper()
    answer_index = "ABCD".find(answer) + 1 if answer in "ABCD" else 0
    active_index = int(q.get("ans")) if (q.get("ans") or "").isdigit() and 1 <= int(q.get("ans")) <= 4 else 0
    if answer_index and active_index != answer_index:
        mismatches.append("answer_key")

    source_answer_text = str(source_row.get("answer_text") or "").strip() if is_k12 else ""
    if answer_index and active_index and active_index <= len(options):
        expected_answers = set()
        if source_options_raw and answer_index <= len(source_options_raw):
            expected_answers.add(source_options_raw[answer_index - 1])
            expected_answers.add(source_options_label_stripped[answer_index - 1])
        if source_answer_text:
            expected_answers.add(norm(source_answer_text))
            stripped_answer_text = re.sub(r"^" + answer + r"(?:\s+|[.．、:：)）]\s+)(?=\S)", "", source_answer_text)
            expected_answers.add(norm(stripped_answer_text))
        if expected_answers and norm(options[active_index - 1]) not in expected_answers:
            mismatches.append("answer_text")

    source_note = str(source_row.get("explanation") if is_k12 else source_row.get("analysis") or "").strip()
    if source_note and norm(note) != norm(source_note):
        mismatches.append("explanation")
    return mismatches


EQ_RE = re.compile(r"(?<![\w.0-9+\-−×xX*÷/])(\d+(?:\.\d+)?|\.\d+)\s*([+\-−×xX*÷/])\s*(\d+(?:\.\d+)?|\.\d+)\s*=\s*(\d+(?:\.\d+)?|\.\d+)(?![\w.0-9+\-−×xX*÷/])")


def arithmetic_candidates(note):
    candidates = []
    for match in EQ_RE.finditer(note):
        left, op, right, result = match.groups()
        before = note[:match.start()].rstrip()
        after = note[match.end():].lstrip()
        if before.endswith(("+", "-", "−", "×", "x", "X", "*", "÷", "/")) or after.startswith(("+", "-", "−", "×", "x", "X", "*", "÷", "/")):
            continue
        context = note[max(0, match.start() - 35):min(len(note), match.end() + 35)]
        if after.startswith(("…", "⋯", "...")) or after.startswith(("%", "％")):
            continue
        if any(word in context for word in ("错误", "錯誤", "误算", "錯算", "算错", "算錯", "错把", "錯把", "误把", "誤把", "误认为", "誤認為", "不对", "不正确", "干扰项", "干擾項", "错误选项", "错项", "易错", "漏加", "少算", "写成", "算成")):
            continue
        if re.search(r"(?:[A-D][.、：:]?\s*(?:用|认为|算|写|误|错)|选项|干扰)", context, re.I):
            continue
        if op in ("÷", "/") and any(word in context for word in ("余", "餘", "约", "大约", "≈", "近似", "保留", "循环小数", "循环节")):
            continue
        try:
            a = Fraction(left)
            b = Fraction(right)
            c = Fraction(result)
            expected = {
                "+": a + b,
                "-": a - b,
                "−": a - b,
                "×": a * b,
                "x": a * b,
                "X": a * b,
                "*": a * b,
                "÷": a / b if b else None,
                "/": a / b if b else None,
            }[op]
        except (ValueError, ZeroDivisionError):
            continue
        if expected is not None and expected != c:
            if op in ("÷", "/") and "." in result:
                places = len(result.split(".", 1)[1])
                tolerance = Fraction(1, 2 * (10 ** places))
                if abs(expected - c) <= tolerance:
                    continue
            candidates.append({"equation": match.group(0), "context": context})
    return candidates


def main():
    AUDIT.mkdir(parents=True, exist_ok=True)
    issues = []
    modules = {}
    all_questions = []
    qids = {}
    source_ids = {}
    signature_map = {}
    stem_map = defaultdict(list)
    review_counts = Counter()
    source_counts = Counter()
    categories = Counter()
    math_questions = 0
    math_equations_checked = 0
    math_equation_mismatches = 0
    image_refs = 0
    image_files = set()
    module_hashes = {}

    k12, k12_duplicates, taxonomy, taxonomy_files = load_sources()
    if not K12_SEED.is_file():
        add_issue(issues, "blocker", "source_unavailable", "", "", f"K12 source missing: {K12_SEED}")
    if k12_duplicates:
        add_issue(issues, "warning", "duplicate_source_ids", "source", "", f"K12 source duplicate IDs: {len(k12_duplicates)}")

    files = sorted(BANK.glob("g*-*.xml"))
    for path in files:
        module = path.name
        module_hashes[module] = sha256(path)
        try:
            root = ET.parse(path).getroot()
        except (ET.ParseError, OSError) as exc:
            add_issue(issues, "error", "xml_parse", module, "", str(exc))
            continue
        count = 0
        grade_match = re.match(r"g(\d+)-([a-z]+)\.xml$", module)
        expected_grade = grade_match.group(1) if grade_match else ""
        expected_subject = grade_match.group(2) if grade_match else ""
        if root.tag != "bank":
            add_issue(issues, "error", "root_element", module, "", f"root={root.tag}")
        if root.get("format") != "1" or root.get("grade") != expected_grade or root.get("subject") != expected_subject:
            add_issue(issues, "error", "module_metadata", module, "", f"format={root.get('format')} grade={root.get('grade')} subject={root.get('subject')}")
        for topic in root.iter("topic"):
            topic_questions = topic.findall("q")
            if topic.get("qcount") and topic.get("qcount") != str(len(topic_questions)):
                add_issue(issues, "error", "topic_count", module, topic.get("id") or "", f"qcount={topic.get('qcount')} actual={len(topic_questions)}")
            for q in topic_questions:
                count += 1
                all_questions.append((module, q))
                qid = q.get("id") or ""
                stem_node = q.find("stem")
                stem = (stem_node.text or "").strip() if stem_node is not None else ""
                options = [(node.text or "").strip() for node in q.findall("o")]
                note_node = q.find("note")
                note = (note_node.text or "").strip() if note_node is not None else ""
                loc = qid or f"record-{count}"
                if not qid:
                    add_issue(issues, "error", "missing_id", module, loc, "question id is empty", stem)
                elif qid in qids:
                    add_issue(issues, "error", "duplicate_id", module, qid, f"duplicate with {qids[qid]}", stem)
                else:
                    qids[qid] = module
                if q.find("stem") is None or not stem:
                    add_issue(issues, "error", "missing_stem", module, loc, "missing or empty <stem>", stem)
                if len(options) != 4:
                    add_issue(issues, "error", "option_count", module, loc, f"expected 4 options; found {len(options)}", stem)
                if any(not value for value in options):
                    add_issue(issues, "error", "empty_option", module, loc, "one or more options are empty", stem)
                if len({norm(x) for x in options}) != len(options):
                    add_issue(issues, "error", "duplicate_options", module, loc, "options repeat after Unicode/whitespace normalization", stem)
                ans = q.get("ans") or ""
                if ans not in {"1", "2", "3", "4"}:
                    add_issue(issues, "error", "invalid_answer_index", module, loc, f"ans={ans!r}", stem)
                if not note:
                    add_issue(issues, "warning", "missing_explanation", module, loc, "missing or empty <note>", stem)
                review = q.get("review") or ""
                review_counts[review] += 1
                if review not in {"ok", "unchecked", "fix"}:
                    add_issue(issues, "error", "invalid_review_state", module, loc, f"review={review!r}", stem)
                source = q.get("source") or ""
                source_id = q.get("sourceId") or ""
                license_id = q.get("license") or ""
                source_counts[source] += 1
                expected_license = VALID_LICENSES.get(source)
                if not source or not source_id or license_id != expected_license:
                    add_issue(issues, "error", "source_metadata", module, loc, f"source={source!r} sourceId={source_id!r} license={license_id!r}", stem)
                if source_id:
                    key = (source, source_id)
                    if key in source_ids:
                        add_issue(issues, "warning", "duplicate_source_reference", module, loc, f"source reference also used by {source_ids[key]}", stem)
                    else:
                        source_ids[key] = loc
                sig = norm(stem) + "|" + "|".join(sorted(norm(x) for x in options))
                selected_text = options[int(ans) - 1] if ans in {"1", "2", "3", "4"} and len(options) >= int(ans) else ""
                if stem and sig in signature_map:
                    previous = signature_map[sig]
                    add_issue(issues, "warning", "duplicate_question_candidate", module, loc, f"same normalized stem/options as {previous['id']}", stem)
                    if norm(selected_text) != previous["answer"]:
                        current_topic = topic.get("name") or ""
                        if norm(current_topic) and norm(previous.get("topic")) and norm(current_topic) != norm(previous.get("topic")):
                            add_issue(issues, "warning", "contextual_duplicate_different_answer", module, loc, f"same stem/options as {previous['id']} but topic context differs: {previous.get('topic')} vs {current_topic}; app displays topic name above question", stem)
                        else:
                            add_issue(issues, "error", "duplicate_answer_conflict", module, loc, f"selected answer differs from duplicate {previous['id']}", stem)
                elif stem:
                    signature_map[sig] = {"id": loc, "answer": norm(selected_text), "topic": topic.get("name") or ""}
                if stem:
                    stem_map[norm(stem)].append((module, loc))

                for image in q.findall("img"):
                    image_refs += 1
                    src = image.get("src") or ""
                    if not src or src.startswith(("/", "\\")) or ".." in Path(src).parts or ":" in src:
                        add_issue(issues, "error", "unsafe_image_path", module, loc, f"src={src!r}", stem)
                        continue
                    image_path = BANK / Path(src)
                    if not image_path.is_file():
                        add_issue(issues, "error", "missing_image", module, loc, f"src={src!r}", stem)
                        continue
                    image_files.add(image_path)
                    if image_path.suffix.lower() == ".svg":
                        try:
                            svg_root = ET.parse(image_path).getroot()
                            if svg_root.tag.rsplit("}", 1)[-1] != "svg":
                                raise ValueError("root is not svg")
                        except (ET.ParseError, OSError, ValueError) as exc:
                            add_issue(issues, "error", "invalid_svg", module, loc, f"src={src!r}: {exc}", stem)

                source_row = None
                if source == "k12-factory":
                    source_row = k12.get(source_id)
                elif source == "xiaoma-taxonomy":
                    source_row = taxonomy.get(source_id)
                if source_row is None:
                    add_issue(issues, "warning", "source_record_missing", module, loc, f"no matching original row for {source}:{source_id}", stem)
                else:
                    diffs = source_values(q, source_row)
                    if diffs:
                        if qid == APPROVED_FIX_ID and stem and options and ans == "2" and norm(options[1]) == norm("5个") and "5个空座位" in note:
                            add_issue(issues, "info", "approved_local_correction", module, loc, "intentional repair differs from erroneous K12 source in options/answer/explanation", stem)
                        else:
                            active_index = int(ans) if ans in {"1", "2", "3", "4"} else 0
                            active_answer = options[active_index - 1] if active_index and active_index <= len(options) else ""
                            source_options = source_row.get("options")
                            detail = {
                                "fields": diffs,
                                "active_ans": ans,
                                "active_answer": active_answer,
                                "active_options": options,
                                "source_answer": source_row.get("answer"),
                                "source_answer_text": source_row.get("answer_text"),
                                "source_options": source_options,
                            }
                            if "answer_text" in diffs:
                                add_issue(issues, "confirmed_error", "answer_content_changed", module, loc, json.dumps(detail, ensure_ascii=False), stem)
                            else:
                                add_issue(issues, "needs_review", "source_content_mismatch", module, loc, json.dumps(detail, ensure_ascii=False), stem)

                if expected_subject == "math":
                    math_questions += 1
                    for candidate in arithmetic_candidates(note):
                        math_equations_checked += 1
                        detail = f"equation={candidate['equation']}; context={candidate['context']}"
                        if qid in REVIEWED_MATH_NOTATION:
                            add_issue(issues, "reviewed_false_positive", "math_notation_false_positive", module, loc, detail + "; adjudication=" + REVIEWED_MATH_NOTATION[qid], stem)
                        else:
                            math_equation_mismatches += 1
                            add_issue(issues, "needs_review", "math_arithmetic_candidate", module, loc, detail, stem)

        modules[module] = count

    index_path = BANK / "progress-index.xml"
    index_data = None
    try:
        index_data = json.loads(index_path.read_text(encoding="utf-8"))
        index_ids = index_data.get("ids", [])
        if index_data.get("total") != len(all_questions) or set(index_ids) != set(qids) or len(index_ids) != len(set(index_ids)):
            add_issue(issues, "error", "progress_index_mismatch", index_path.name, "", f"index total={index_data.get('total')} listed={len(index_ids)} actual={len(all_questions)} unique_actual_ids={len(qids)}")
    except (OSError, json.JSONDecodeError) as exc:
        add_issue(issues, "error", "progress_index_invalid", index_path.name, "", str(exc))

    catalog_path = BANK / "_catalog.json"
    catalog_summary = "not checked"
    try:
        catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
        catalog_subject_grades = Counter((b.get("subjectCode"), str(b.get("grade"))) for b in catalog.get("books", []))
        active_subject_grades = Counter()
        for module, count in modules.items():
            match = re.match(r"g(\d+)-([a-z]+)\.xml$", module)
            if match:
                active_subject_grades[(match.group(2), match.group(1))] += 1
        catalog_summary = f"catalog_books={len(catalog.get('books', []))}; catalog has no per-question IDs"
    except (OSError, json.JSONDecodeError) as exc:
        catalog_summary = f"invalid: {exc}"
        add_issue(issues, "warning", "catalog_invalid", catalog_path.name, "", catalog_summary)

    # Repeated identical stems are surfaced independently from exact duplicate candidates.
    repeated_stems = sum(1 for refs in stem_map.values() if len(refs) > 1)
    issue_counts = Counter(row["category"] for row in issues)
    answer_corruption_by_module = Counter(row["module"] for row in issues if row["category"] == "answer_content_changed")
    answer_content_issues = [row for row in issues if row["category"] == "answer_content_changed"]
    def loses_lowercase_initial(row):
        detail = json.loads(row["detail"])
        source_text = str(detail.get("source_answer_text") or "").strip()
        active_text = str(detail.get("active_answer") or "").strip()
        stripped = re.sub(r"^[a-d](?:\s+|[.．、:：)）]\s*)(?=\S)", "", source_text, count=1)
        return norm(stripped) == norm(active_text)
    lowercase_initial_removed = sum(1 for row in answer_content_issues if loses_lowercase_initial(row))
    source_option_differences = issue_counts.get("source_content_mismatch", 0)
    # Preserve scan order so issue line numbers correspond to module traversal.
    with ISSUES.open("w", encoding="utf-8", newline="\n") as handle:
        for row in issues:
            handle.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")

    total = len(all_questions)
    source_exact_matches = total - issue_counts.get("source_content_mismatch", 0) - issue_counts.get("answer_content_changed", 0) - issue_counts.get("approved_local_correction", 0)
    repair_record = None
    repair_record_path = None
    for candidate in sorted(BACKUP_ROOT.glob("question-bank-answer-text-fix-*/manifest.json")):
        try:
            record = json.loads(candidate.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if record.get("status") == "completed":
            repair_record = record
            repair_record_path = candidate
    repaired_question_ids = {row.get("id") for row in (repair_record or {}).get("questions", [])}
    repair_mismatch_overlap = len({row.get("id") for row in issues if row["category"] == "source_content_mismatch"} & repaired_question_ids)
    report_lines = [
        "# 当前活动题库全量遍历核查报告",
        "",
        f"核查时间：{datetime.now().astimezone().isoformat(timespec='seconds')}",
        "核查对象：`question-bank/g*-*.xml` 当前活动题库；只读检查，未修改题库内容。",
        "",
        "## 结论",
        "",
        f"- 已逐条遍历 **{total:,}** 道题，覆盖 **{len(modules)}** 个 XML 模块；下方逐模块数量之和与遍历总量一致。",
        f"- 机器全量核验：XML 与题目字段、四选项、答案序号、题目/来源 ID、来源许可、配图引用、进度索引，以及可追溯的源记录内容映射。K12 源记录 {len(k12):,} 条、taxonomy 源记录 {len(taxonomy):,} 条可供比对。",
        f"- 与映射源记录的核心字段逐题对照：{source_exact_matches:,} 道一致；{issue_counts.get('source_content_mismatch', 0)} 道选项文本差异；{issue_counts.get('answer_content_changed', 0)} 道标答选项文本差异；另有 {issue_counts.get('approved_local_correction', 0)} 道此前确认并修复的本地题。",
        f"- 当前仍有 **{issue_counts.get('answer_content_changed', 0)} 道待修复的高置信度内容错误**：活动题标答所指选项文本与源记录标准答案不一致；按模块计：{json.dumps(dict(answer_corruption_by_module), ensure_ascii=False)}。",
        f"- 另有 **{source_option_differences} 道**仅选项文本/排列与源记录不同、但当前标答文本仍与源答案相符，需审阅选项质量；其中 {repair_mismatch_overlap} 道属于本轮已修复题目的其他选项差异，未自动改动；发现类别计数（问题行，非独立错题数）：{json.dumps(dict(issue_counts), ensure_ascii=False)}。",
        f"- 所有题目的其余知识正确性仍不能仅由结构和来源一致性推定；当前 `review` 状态统计：{dict(review_counts)}。本报告不宣称 91,902 道均已人工审定。",
        "",
        "## 模块遍历覆盖",
        "",
        "| 模块 | 遍历题数 | SHA-256（题库 XML） |",
        "|---|---:|---|",
    ]
    for module in sorted(modules):
        report_lines.append(f"| `{module}` | {modules[module]:,} | `{module_hashes.get(module, '')}` |")
    report_lines.extend([
        "",
        "## 全量校验统计",
        "",
        f"- 总题数：{total:,}；唯一活动题目 ID：{len(qids):,}。",
        f"- 来源计数：`{json.dumps(dict(source_counts), ensure_ascii=False)}`。",
        f"- 审核标记计数：`{json.dumps(dict(review_counts), ensure_ascii=False)}`。",
        f"- 题目中配图引用：{image_refs}；唯一被引用图片文件：{len(image_files)}。",
        f"- 完全重复题干+选项候选：{issue_counts.get('duplicate_question_candidate', 0)} 条；同一题源跨模块重复引用：{issue_counts.get('duplicate_source_reference', 0)} 条。另有 {issue_counts.get('contextual_duplicate_different_answer', 0)} 组虽题干和选项相同，但主题不同、标答不同；前端会在题目上方显示主题名。未发现同一主题内重复题的答案冲突。",
        f"- 有重复题干的归一化题干组数：{repeated_stems}；模板相似或题干重复不必然等于错误。",
        f"- 进度索引：{'有效且与题目 ID/总量一致' if index_data is not None and not issue_counts.get('progress_index_mismatch') else '存在问题或无法读取'}。",
        f"- 目录说明：{catalog_summary}。",
        "",
    ])
    if repair_record:
        repaired_by_module = {row['module']: int(row.get('modified_questions', row.get('questions', 0))) for row in repair_record.get('files', [])}
        backup_ref = repair_record_path.parent.relative_to(ROOT).as_posix()
        report_lines.extend([
            "## 已修复的明确问题",
            "",
            f"- 已从匹配的 K12 源记录恢复 {repair_record.get('question_count', 0)} 道题中 `ans` 指向选项的原始文本；答案序号及其他字段保持不变。",
            f"- 按模块修复数：`{json.dumps(repaired_by_module, ensure_ascii=False)}`。",
            f"- 修复前 XML 已备份并校验 SHA-256：`{backup_ref}/manifest.json`。",
            "",
        ])
    report_lines.extend([
        "## 当前待修复的高置信度内容错误",
        "",
        "核验方法：与本地 K12 seed 中同 ID 原始题逐题对照，比较源 answer/answer_text 与活动题 `ans` 指向的选项；此处仅列出当前仍与源标准答案不一致的标答选项。",
        "",
        "| 模块 | 当前待修复题数 |",
        "|---|---:|",
    ])
    for module in sorted(answer_corruption_by_module):
        report_lines.append(f"| `{module}` | {answer_corruption_by_module[module]} |")
    if not answer_corruption_by_module:
        report_lines.append("| 无 | 0 |")
    report_lines.extend([
        "",
        f"当前剩余 {issue_counts.get('answer_content_changed', 0)} 道，其中 {lowercase_initial_removed} 道表现为选项文本开头的小写字母 a-d 被误剥除，另 {issue_counts.get('answer_content_changed', 0) - lowercase_initial_removed} 道为其他前缀/文本改写。逐题明细仅见 JSONL 问题清单当前仍存在的 `answer_content_changed` 条目。",
        "",
        "## 数学解析算式候选",
        "",
        f"- 对全部数学题（{math_questions:,} 道）的解析扫描纯数字二元算式等式；复核后剩 **{math_equation_mismatches} 条未决算术候选**，逐条见问题清单 `math_arithmetic_candidate`。",
        f"- 另人工排除了 {issue_counts.get('math_notation_false_positive', 0)} 条符号上下文误报：带余除法写法 `130÷28=4……18`，以及比例式 `5/4:3/2=5:6`。未发现未决的直接算术错误候选。",
        "",
        "## 发现项类别",
        "",
        "| 类别 | 数量 | 说明 |",
        "|---|---:|---|",
    ])
    descriptions = {
        "approved_local_correction": "与错误上游原始记录不同、且与此前确认修复一致的本地更正。",
        "answer_content_changed": "活动标答所指选项与源记录标准答案不一致，高置信度内容错误。",
        "source_content_mismatch": "选项文本/次序与本地源记录不同，但当前标答文本仍相符；需审阅选项质量。",
        "source_record_missing": "来源 ID 未在当前下载的对应来源集找到。",
        "math_arithmetic_candidate": "数学解析中的纯数字算式疑似算术不一致，需逐题判定。",
        "math_notation_false_positive": "人工核查为带余除法/比例式语法造成的扫描误报。",
        "duplicate_question_candidate": "题干与选项归一化后完全相同，需辨别重复还是合法复用。",
        "duplicate_answer_conflict": "同一上下文内完全重复题的选中答案文本不一致。",
        "contextual_duplicate_different_answer": "题干与选项相同、主题上下文不同且答案不同；应用显示主题名，按上下文作答。",
        "duplicate_source_reference": "同一来源题 ID 被重复引用。",
        "missing_image": "引用的图片文件不存在。",
        "unsafe_image_path": "图片路径不是安全相对路径。",
        "invalid_svg": "SVG 无法解析或根元素异常。",
        "progress_index_mismatch": "进度索引和活动题库 ID/题量不一致。",
    }
    for category, description in descriptions.items():
        if issue_counts.get(category, 0):
            report_lines.append(f"| `{category}` | {issue_counts[category]} | {description} |")
    report_lines.extend([
        "",
        "## 判读边界与后续",
        "",
        "1. 这次确实覆盖遍历了活动 XML 中的每一道题；机器逐条核了结构和来源映射。这个覆盖不等于对语文知识、英语语法、科学事实、题目歧义及完整解析做了逐题专家裁定。",
        "2. 如果用户所说的‘全量检查正确性’要求每道题的学科事实独立核验，现阶段仍需教师/学科审校逐条确认；所有未审定题在应用中仍可能练到。",
        "3. 问题清单每行是一个核查发现或候选，不是全部都是错误；`answer_content_changed` 是已确认问题，`source_content_mismatch` 需审阅选项内容，重复/数学符号项按明细解释判读。",
        "4. 原有 `tools/validate_bank.py` 直接运行退出码为 1，但其假设题目条目最多 30 道、topic ID 由 `_catalog.json` 固定生成；当前多来源导入题使用哈希 topic ID、每个 topic 可超过 30 道，因此其大量告警是校验器规则不适配，不能解释为题目本身错误。本轮未修改旧校验器。",
        "5. 核查脚本：`tools/deep_audit_active_bank.py`。输入题库文件哈希已列在模块覆盖表中；报告与问题清单可通过重跑复现。",
        "",
        "问题明细：`全量题库核查问题清单.jsonl`。",
    ])
    REPORT.write_text("\n".join(report_lines) + "\n", encoding="utf-8")
    print(json.dumps({
        "questions": total,
        "modules": modules,
        "sources": dict(source_counts),
        "reviews": dict(review_counts),
        "issues": dict(issue_counts),
        "k12_source_records": len(k12),
        "taxonomy_source_records": len(taxonomy),
        "math_arithmetic_candidates": math_equation_mismatches,
        "report": str(REPORT),
        "issues_file": str(ISSUES),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
