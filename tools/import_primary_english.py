#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build grade 1-2 English banks from the retained source review records.

Default mode is a read-only preview. Use --apply to write the two XML modules,
refresh the latest unimported-question list, and rebuild progress-index.xml.
"""
import argparse
import hashlib
import json
import re
import xml.etree.ElementTree as ET
from collections import Counter, OrderedDict
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

ROOT = Path(__file__).resolve().parents[1]
BANK = ROOT / "question-bank"
AUDIT = ROOT / "题库导入审阅"
OLD_REVIEW = AUDIT / "待审阅题目.jsonl"
LATEST_REVIEW = AUDIT / "待审阅题目-最新版.jsonl"
TAXONOMY = ROOT.parent / "quebase2" / "banks" / "taxonomy" / "taxonomy-primary-english.json"
NO_MODULE = "应用当前没有一年级/二年级英语模块"
LETTER_KEYS = ("A", "B", "C", "D")

# The taxonomy source only labels its primary English questions as grades 3-6.
# These selected, basic grade-3 items are therefore marked sourceGrade=3 and
# shown as low-grade enrichment, not represented as original grade-1/2 items.
XIAOMA_SELECTION = {
    1: {
        "cne_p001_q2", "cne_p002_q1", "cne_p005_q1", "cne_p005_q2",
        "cne_p009_q1", "cne_p009_q2",
    },
    2: {
        "cne_p010_q1", "cne_p011_q1", "cne_p011_q2",
        "cne_p014_q1", "cne_p014_q2",
    },
}

SVG_BAD_TAG_RE = re.compile(r"<\s*(script|foreignObject|iframe|object|embed|image|use|style)\b", re.I)
SVG_EVENT_RE = re.compile(r"\son[a-z0-9_-]+\s*=", re.I)
SVG_DANGEROUS_RE = re.compile(r"javascript:|data:|@import|url\(\s*(?!['\"]?#)", re.I)
ALLOWED_SVG_TAGS = {
    "svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline",
    "polygon", "text", "tspan", "title", "desc", "defs", "linearGradient",
    "radialGradient", "stop", "clipPath", "mask",
}


def normalized(text):
    return re.sub(r"\s+", "", str(text or "")).casefold()


def xml_text(value):
    return escape(str(value or ""), {'"': "&quot;"})


def local_name(tag):
    return tag.rsplit("}", 1)[-1]


def sanitize_svg(raw):
    if not isinstance(raw, str) or not raw.strip():
        return None
    if SVG_BAD_TAG_RE.search(raw) or SVG_EVENT_RE.search(raw) or SVG_DANGEROUS_RE.search(raw):
        return None
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        return None
    if local_name(root.tag) != "svg":
        return None
    for node in root.iter():
        if local_name(node.tag) not in ALLOWED_SVG_TAGS:
            return None
        for attr, value in node.attrib.items():
            attr_name = local_name(attr).lower()
            if attr_name in ("href", "src"):
                return None
            if "javascript:" in value.lower() or "data:" in value.lower():
                return None
            if re.search(r"url\(\s*(?!['\"]?#)", value, re.I):
                return None
            if re.search(r"https?://", value, re.I) and not (
                local_name(node.tag) == "svg" and attr_name == "xmlns"
                and value in ("http://www.w3.org/2000/svg", "http://www.w3.org/1999/xlink")
            ):
                return None
    root.attrib.setdefault("width", "480")
    root.attrib.setdefault("height", "320")
    return ET.tostring(root, encoding="unicode")


def options_in_order(raw):
    if isinstance(raw, dict):
        mapped = {}
        for key, value in raw.items():
            label = str(key).strip().upper()
            if label.startswith("选项"):
                label = label[-1:]
            mapped[label] = value
        if set(mapped) != set(LETTER_KEYS):
            raise ValueError("选项键不是完整的 A-D")
        values = [str(mapped[k] or "").strip() for k in LETTER_KEYS]
    elif isinstance(raw, list) and len(raw) == 4:
        values = [str(x or "").strip() for x in raw]
    else:
        raise ValueError("不是四选一选项结构")
    if any(not x for x in values):
        raise ValueError("存在空选项")
    if len({normalized(x) for x in values}) != 4:
        raise ValueError("四个选项存在重复")
    return values


def answer_index(answer, options):
    value = str(answer or "").strip()
    if value.upper() in LETTER_KEYS:
        return LETTER_KEYS.index(value.upper()) + 1
    matches = [i + 1 for i, option in enumerate(options) if normalized(option) == normalized(value)]
    if len(matches) == 1:
        return matches[0]
    raise ValueError("答案不是有效选项字母，也不能唯一对应选项内容")


def group_fields(row, grade):
    original = row.get("originalRecord") or {}
    semester = str(row.get("semester") or original.get("册") or "上册")
    term = "down" if "下" in semester else "up"
    if grade == 1:
        grade_name = "一年级"
    else:
        grade_name = "二年级"
    book_title = str(original.get("册") or (grade_name + ("下册" if term == "down" else "上册") + "英语（启蒙）"))
    unit = str(original.get("单元") or "综合启蒙")
    points = row.get("knowledgePoints") or []
    topic = str((points[0] if points else None) or original.get("知识点") or "综合练习")
    return term, book_title, unit, topic


def image_reference(row, source_key):
    raw = row.get("figureSvg")
    if not raw:
        return None, None
    svg = sanitize_svg(raw)
    if not svg:
        raise ValueError("配图无法通过安全 SVG 检查")
    source_id = str(row.get("originalId") or row.get("id") or "question")
    digest = hashlib.sha256((source_key + "|" + source_id).encode("utf-8")).hexdigest()[:14]
    return "img/primary-english-" + digest + ".svg", svg


def make_question(row, grade, source_type, seen_ids, seen_signatures):
    original = row.get("originalRecord") or {}
    qtype = str(row.get("questionType") or "")
    if qtype not in ("单选题", "单选", "单项选择题", "single_choice"):
        raise ValueError("题型不是单选题")
    options = options_in_order(row.get("options"))
    ans = answer_index(row.get("answer"), options)
    answer_content = str(original.get("答案内容") or "").strip()
    if answer_content and normalized(answer_content) != normalized(options[ans - 1]):
        raise ValueError("答案内容与标注选项不一致")
    stem = str(row.get("text") or "").strip()
    material = str(row.get("material") or "").strip()
    if material and normalized(material) not in normalized(stem):
        stem = material + "\n" + stem
    if not stem:
        raise ValueError("缺少题干")
    note = str(row.get("analysis") or original.get("解析") or "").strip()
    if not note:
        raise ValueError("缺少解析")
    original_id = str(row.get("originalId") or original.get("题目ID") or row.get("id") or "").strip()
    if not original_id:
        raise ValueError("缺少来源题目 ID")
    source_id = original_id
    if source_type == "k12-factory":
        qid = "k12-" + original_id
        source = "k12-factory"
        license_id = "CC-BY-4.0"
        extra = None
    else:
        qid = "xiaoma-low-g" + str(grade) + "-" + original_id
        source = "xiaoma-taxonomy"
        license_id = "CC-BY-NC-4.0"
        extra = 3
    if qid in seen_ids:
        raise ValueError("题目 ID 重复：" + qid)
    signature = (grade, str(row.get("semester") or ""), normalized(stem), tuple(sorted(normalized(x) for x in options)))
    if signature in seen_signatures:
        raise ValueError("与本批已选题目完全重复")
    image_path, svg = image_reference(row, source)
    term, book_title, unit_name, topic_name = group_fields(row, grade)
    question = {
        "id": qid, "source": source, "sourceId": source_id, "license": license_id,
        "answer": ans, "stem": stem, "options": options, "note": note,
        "img": image_path, "svg": svg, "extraSourceGrade": extra,
        "term": term, "bookTitle": book_title, "unit": unit_name, "topic": topic_name,
    }
    seen_ids.add(qid)
    seen_signatures.add(signature)
    return question


def add_reason(row, reason):
    reasons = list(row.get("exclusionReasons") or [])
    if reason not in reasons:
        reasons.append(reason)
    row["exclusionReasons"] = reasons


def load_k12(review_path):
    records = []
    with review_path.open("r", encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, 1):
            if not line.strip():
                continue
            row = json.loads(line)
            records.append((line_number, row))
    return records


def read_existing_ids():
    ids = set()
    for path in BANK.glob("g*-*.xml"):
        if path.name in ("g1-english.xml", "g2-english.xml"):
            continue
        root = ET.parse(path).getroot()
        for q in root.iter("q"):
            qid = q.get("id")
            if qid:
                if qid in ids:
                    raise ValueError("现有题库中题目 ID 重复：" + qid)
                ids.add(qid)
    return ids


def load_taxonomy(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    by_id = {str(q.get("id")): q for q in data.get("questions", [])}
    rows = []
    for grade, wanted in XIAOMA_SELECTION.items():
        for qid in sorted(wanted):
            row = by_id.get(qid)
            if not row:
                raise ValueError("小马题库找不到选定题目：" + qid)
            if int(row.get("grade") or 0) != 3 or int(row.get("difficultyStars") or 9) > 2:
                raise ValueError("小马启蒙补充题不满足三年级低难度筛选：" + qid)
            if row.get("questionType") != "single_choice":
                raise ValueError("小马启蒙补充题不是单选题：" + qid)
            # Map the taxonomy schema into the same neutral record shape as K12.
            rows.append((grade, {
                "questionType": "single_choice", "options": row.get("options"),
                "answer": row.get("answer"), "text": row.get("text"),
                "material": row.get("material"), "analysis": row.get("analysis"),
                "knowledgePoints": row.get("knowledgePoints"), "semester": row.get("semester"),
                "figureSvg": row.get("figureSvg"), "originalId": row.get("id"),
                "originalRecord": {
                    "册": ("一年级" if grade == 1 else "二年级") + ("下册" if str(row.get("semester") or "").startswith("下") else "上册") + "英语（启蒙拓展）",
                    "单元": "启蒙拓展（源题册：三年级）",
                },
                "source": row.get("source"),
            }))
    return rows


def choose_questions(review_path, existing_ids):
    seen_ids = set(existing_ids)
    seen_signatures = set()
    grouped = {1: [], 2: []}
    latest_rows = []
    reasons_count = Counter()
    imported_k12 = Counter()
    imported_svg = Counter()
    candidate_count = Counter()
    records = load_k12(review_path)
    for line_number, row in records:
        is_target = row.get("subject") == "english" and int(row.get("grade") or 0) in (1, 2)
        reasons = list(row.get("exclusionReasons") or [])
        if not is_target or NO_MODULE not in reasons:
            latest_rows.append(row)
            continue
        grade = int(row["grade"])
        candidate_count[grade] += 1
        other_reasons = [r for r in reasons if r != NO_MODULE]
        if other_reasons:
            row["exclusionReasons"] = other_reasons
            latest_rows.append(row)
            continue
        try:
            question = make_question(row, grade, "k12-factory", seen_ids, seen_signatures)
        except (ValueError, TypeError) as exc:
            row["exclusionReasons"] = [str(exc)]
            latest_rows.append(row)
            for reason in row["exclusionReasons"]:
                reasons_count[reason] += 1
            continue
        grouped[grade].append(question)
        imported_k12[grade] += 1
        if question["img"]:
            imported_svg[grade] += 1
    return grouped, latest_rows, candidate_count, imported_k12, imported_svg, reasons_count, seen_ids, seen_signatures


def insert_taxonomy(grouped, existing_ids, signatures):
    rows = load_taxonomy(TAXONOMY)
    ids = set(existing_ids)
    counts = Counter()
    svg_counts = Counter()
    for grade, row in rows:
        question = make_question(row, grade, "xiaoma-taxonomy", ids, signatures)
        # Keep the source's grade visible in the question XML for review.
        grouped[grade].append(question)
        counts[grade] += 1
        if question["img"]:
            svg_counts[grade] += 1
    return counts, svg_counts


def topic_id(grade, term, book_title, unit_name, topic_name):
    value = "|".join((str(grade), term, book_title, unit_name, topic_name))
    return "T-" + hashlib.sha256(value.encode("utf-8")).hexdigest()[:14]


def build_xml(grade, questions):
    books = OrderedDict()
    for q in questions:
        key = (q["term"], q["bookTitle"])
        books.setdefault(key, OrderedDict()).setdefault(q["unit"], OrderedDict()).setdefault(q["topic"], []).append(q)
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<bank format="1" subject="english" grade="%d" textbook="多来源英语启蒙题库">' % grade,
    ]
    for (term, title), units in sorted(books.items(), key=lambda item: (item[0][0] != "up", item[0][1])):
        lines.append("  <book term=%s title=%s>" % (quoteattr(term), quoteattr(title)))
        for unit_name, topics in units.items():
            lines.append("    <unit name=%s type=%s>" % (quoteattr(unit_name), quoteattr("启蒙")))
            for topic_name, qs in topics.items():
                tid = topic_id(grade, term, title, unit_name, topic_name)
                lines.append("      <topic id=%s name=%s qcount=%s>" % (quoteattr(tid), quoteattr(topic_name), quoteattr(str(len(qs)))))
                for q in qs:
                    attrs = [
                        ("id", q["id"]), ("ans", str(q["answer"])), ("review", "unchecked"),
                        ("source", q["source"]), ("sourceId", q["sourceId"]), ("license", q["license"]),
                    ]
                    if q["extraSourceGrade"] is not None:
                        attrs.append(("sourceGrade", str(q["extraSourceGrade"])))
                    attr_text = " ".join(name + "=" + quoteattr(value) for name, value in attrs)
                    lines.append("        <q %s>" % attr_text)
                    if q["img"]:
                        lines.append("          <img src=%s/>" % quoteattr(q["img"]))
                    lines.append("          <stem>%s</stem>" % xml_text(q["stem"]))
                    for option in q["options"]:
                        lines.append("          <o>%s</o>" % xml_text(option))
                    lines.append("          <note>%s</note>" % xml_text(q["note"]))
                    lines.append("        </q>")
                lines.append("      </topic>")
            lines.append("    </unit>")
        lines.append("  </book>")
    lines.append("</bank>")
    return "\n".join(lines) + "\n"


def write_assets(questions):
    for q in questions:
        if not q["img"]:
            continue
        target = BANK / q["img"]
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(q["svg"], encoding="utf-8")


def update_progress_index():
    ids = []
    seen = set()
    modules = {}
    for path in sorted(BANK.glob("g*-*.xml")):
        root = ET.parse(path).getroot()
        topics = []
        for topic in root.iter("topic"):
            topic_id = topic.get("id")
            if not topic_id:
                raise ValueError("条目缺少 ID：" + path.name)
            topic_ids = []
            for q in topic.iter("q"):
                qid = q.get("id")
                if not qid:
                    raise ValueError("题目缺少 ID：" + path.name)
                if qid in seen:
                    raise ValueError("全库题目 ID 重复：" + qid)
                seen.add(qid)
                topic_ids.append(qid)
            topics.append({"id": topic_id, "start": len(ids), "count": len(topic_ids)})
            ids.extend(topic_ids)
        modules[path.stem] = topics
    data = {"total": len(ids), "ids": ids, "modules": modules}
    (BANK / "progress-index.xml").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(ids)


def validate_outputs():
    seen = read_existing_ids()
    module_counts = {}
    for grade in (1, 2):
        path = BANK / ("g%d-english.xml" % grade)
        root = ET.parse(path).getroot()
        if root.get("format") != "1" or root.get("subject") != "english" or root.get("grade") != str(grade):
            raise ValueError("题库根节点字段错误：" + path.name)
        count = 0
        for topic in root.iter("topic"):
            questions = topic.findall("q")
            if topic.get("qcount") != str(len(questions)):
                raise ValueError("题目数与 qcount 不一致：" + topic.get("id", ""))
            for q in questions:
                qid = q.get("id") or ""
                if not qid or qid in seen:
                    raise ValueError("题目 ID 缺失或重复：" + qid)
                seen.add(qid)
                options = [(o.text or "").strip() for o in q.findall("o")]
                if len(options) != 4 or any(not option for option in options) or len({normalized(x) for x in options}) != 4:
                    raise ValueError("四个选项缺失或重复：" + qid)
                answer = q.get("ans") or ""
                if answer not in ("1", "2", "3", "4") or not (q.findtext("stem") or "").strip() or not (q.findtext("note") or "").strip():
                    raise ValueError("答案、題干或解析不完整：" + qid)
                source = q.get("source")
                license_id = q.get("license")
                if (source, license_id) not in (("k12-factory", "CC-BY-4.0"), ("xiaoma-taxonomy", "CC-BY-NC-4.0")):
                    raise ValueError("来源与许可字段不一致：" + qid)
                image = q.find("img")
                if image is not None and (not image.get("src") or not (BANK / image.get("src")).is_file()):
                    raise ValueError("配图路径无效或文件不存在：" + qid)
                if source == "xiaoma-taxonomy" and q.get("sourceGrade") != "3":
                    raise ValueError("小馬拓展題缺少源年級標記：" + qid)
                count += 1
        module_counts[str(grade)] = count
    index = json.loads((BANK / "progress-index.xml").read_text(encoding="utf-8"))
    if index.get("total") != len(seen) or set(index.get("ids", [])) != seen or len(index.get("ids", [])) != len(seen):
        raise ValueError("进度索引与活动题库 ID/题量不一致")
    latest_count = 0
    with LATEST_REVIEW.open("r", encoding="utf-8") as handle:
        for line in handle:
            if line.strip():
                json.loads(line)
                latest_count += 1
    return {"module_counts": module_counts, "total_question_ids": len(seen), "latest_review_records": latest_count}


def write_latest_review(rows):
    reason_counts = Counter()
    for row in rows:
        for reason in row.get("exclusionReasons") or []:
            reason_counts[reason] += 1
    with LATEST_REVIEW.open("w", encoding="utf-8", newline="\n") as handle:
        for row in rows:
            handle.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
    return reason_counts


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="write modules, latest review list, and progress index")
    args = parser.parse_args()
    existing_ids = read_existing_ids()
    grouped, latest_rows, candidate_count, imported_k12, imported_svg, reasons_count, seen_ids, signatures = choose_questions(OLD_REVIEW, existing_ids)
    xiaoma_count, xiaoma_svg = insert_taxonomy(grouped, existing_ids, signatures)
    for grade in (1, 2):
        if not grouped[grade]:
            raise ValueError("一年级/二年级英语没有可导入题目：g%d" % grade)
    preview = {
        "mode": "apply" if args.apply else "dry-run",
        "source_review_records": sum(1 for _ in OLD_REVIEW.open("r", encoding="utf-8")),
        "low_grade_module_questions": {str(g): len(grouped[g]) for g in (1, 2)},
        "k12_candidates_by_grade": {str(g): candidate_count[g] for g in (1, 2)},
        "k12_imported_by_grade": {str(g): imported_k12[g] for g in (1, 2)},
        "xiaoma_enrichment_by_grade": {str(g): xiaoma_count[g] for g in (1, 2)},
        "svg_by_grade": {str(g): imported_svg[g] + xiaoma_svg[g] for g in (1, 2)},
        "remaining_review_records": len(latest_rows),
        "remaining_new_validation_reasons": dict(reasons_count),
        "sample_questions": {
            str(g): [{"id": q["id"], "stem": q["stem"], "answer": q["options"][q["answer"] - 1], "source": q["source"]} for q in grouped[g][:2]]
            for g in (1, 2)
        },
    }
    if not args.apply:
        print(json.dumps(preview, ensure_ascii=False, indent=2))
        return
    for grade in (1, 2):
        write_assets(grouped[grade])
        (BANK / ("g%d-english.xml" % grade)).write_text(build_xml(grade, grouped[grade]), encoding="utf-8")
    review_reason_counts = write_latest_review(latest_rows)
    total = update_progress_index()
    preview["progress_index_total"] = total
    preview["remaining_review_reasons"] = dict(review_reason_counts)
    preview["validation"] = validate_outputs()
    print(json.dumps(preview, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
