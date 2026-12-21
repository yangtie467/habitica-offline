#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
导入 CSQ 中文小学科学题库
==========================

数据源
------
CSQ（Chinese Science Question），华中师范大学团队，Nature《Scientific Data》(2026)。
仓库：https://github.com/D-Lee419/CSQ
数据文件：CSQ_V1.5.json（12,039 条）
许可：数据集 CC BY 4.0（README 声明）；仓库代码 Apache-2.0。

本脚本做什么
------------
1. 读取 CSQ_V1.5.json，清洗并校验；
2. 按「年级 × 学期」分组，再按「领域 → 类别」建 topic，每个 topic 最多 30 题；
3. 追加到 question-bank/g{1..6}-science.xml 对应 <book> 内，不动原有题目；
4. 重建 question-bank/progress-index.xml。

清洗规则（宁可少收，不可错收）
------------------------------
- 题干必须非空；
- 选项 2–4 个（应用渲染支持 2–4），非空、互不重复；
- 答案索引 0-based → 转成 XML 的 1-based，且必须落在选项范围内；
- 判断题选项统一为「正确 / 错误」（原库有 Yes/No、yes/no、对/错 四种写法）；
- 年级从「1小学一年级上册」「小学三年级上册」「三年级上册」等 6 种写法中解析；
- 领域归一到四类，无法识别的归入「综合」；
- 同年级同学期内，题干+选项完全相同的题只保留一条。

ID 规则（沿用 validate_bank.py 的 C1a-U1-01-001 形式）
------------------------------------------------------
- CSQ 占用 U90–U94 段，避开教材单元：
  U90 生命科学 / U91 物质科学 / U92 地球与宇宙科学 / U93 技术与工程 / U94 综合
- topic：S{年级}{a|d}-U9x-{两位序号}
- 题目：{topic_id}-{三位序号}

用法
----
    python tools/import_csq_science.py --source <CSQ_V1.5.json> [--dry-run]
"""
import argparse
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from collections import OrderedDict, defaultdict
from pathlib import Path

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BANK = Path(ROOT) / 'question-bank'

Q_PER_TOPIC = 30          # 与 validate_bank.py 保持一致
CSQ_UNIT_BASE = 90        # U90 起，避开教材单元 U1–U8

DOMAINS = OrderedDict([
    ('生命科学', ('U90', 'life')),
    ('物质科学', ('U91', 'phys')),
    ('地球与宇宙科学', ('U92', 'earth')),
    ('技术与工程', ('U93', 'tech')),
    ('综合', ('U94', 'mix')),
])

DOMAIN_ALIAS = {
    '生命科学': '生命科学',
    '物质科学': '物质科学',
    '地球与宇宙科学': '地球与宇宙科学',
    '地球系统与宇宙科学': '地球与宇宙科学',
    '地球与宇宙': '地球与宇宙科学',
    '技术与工程': '技术与工程',
    '技术科学': '技术与工程',
    '技术工程与社会': '技术与工程',
}

CN_NUM = {'一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6}
GRADE_RE = re.compile(r'([1-6一二三四五六])年级')
TERM_RE = re.compile(r'(上|下)册')

JUDGE_TRUE = {'yes', 'y', '对', '正确', 'true', '是'}
JUDGE_FALSE = {'no', 'n', '错', '错误', 'false', '否'}


def esc(text):
    s = str(text)
    s = s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    s = s.replace('"', '&quot;')
    return s


def parse_options(value):
    """CSQ 的选项字段有三种形态：list、'[a,b,c]'、'a,b,c'。"""
    if isinstance(value, list):
        return [str(x).strip() for x in value]
    text = str(value if value is not None else '').strip()
    if not text or text.lower() == 'undefined':
        return None
    if text.startswith('[') and text.endswith(']'):
        text = text[1:-1]
    if not text:
        return None
    return [part.strip() for part in text.split(',')]


def parse_grade(value):
    text = str(value or '')
    m = GRADE_RE.search(text)
    if not m:
        return None
    raw = m.group(1)
    grade = CN_NUM.get(raw) or int(raw)
    if not 1 <= grade <= 6:
        return None
    t = TERM_RE.search(text)
    term = 'down' if (t and t.group(1) == '下') else 'up'
    return grade, term


def normalize_domain(value):
    text = str(value or '').strip()
    if not text:
        return '综合'
    # 多主题（含换行或斜杠）时取第一个可识别项
    parts = re.split(r'[\n/、,，]', text)
    for part in parts:
        key = part.strip()
        if key in DOMAIN_ALIAS:
            return DOMAIN_ALIAS[key]
    return '综合'


def normalize_category(value):
    text = str(value or '').strip()
    text = re.sub(r'\s+', ' ', text)
    if not text or text.lower() == 'undefined' or text == '0':
        return '综合知识'
    return text[:40]


def normalize_judge(options):
    """判断题选项统一成 正确/错误；识别不了就返回 None。"""
    if len(options) != 2:
        return None
    out = []
    for opt in options:
        key = opt.strip().lower()
        if key in JUDGE_TRUE:
            out.append('正确')
        elif key in JUDGE_FALSE:
            out.append('错误')
        else:
            return None
    if out[0] == out[1]:
        return None
    return out


def clean_records(raw):
    """返回 (可导入列表, 统计字典)。"""
    stats = defaultdict(int)
    kept = []
    seen = set()
    for key, item in raw.items():
        stats['total'] += 1
        stem = str(item.get('题目') or '').strip()
        if not stem:
            stats['drop_empty_stem'] += 1
            continue
        grade_info = parse_grade(item.get('年级'))
        if not grade_info:
            stats['drop_bad_grade'] += 1
            continue
        grade, term = grade_info

        task = str(item.get('任务') or '').strip()
        options = parse_options(item.get('选项'))
        if not options:
            stats['drop_no_options'] += 1
            continue

        if task == '判断题':
            options = normalize_judge(options)
            if not options:
                stats['drop_bad_judge'] += 1
                continue
        elif task == '选择题':
            if not 2 <= len(options) <= 4:
                stats['drop_option_count'] += 1
                continue
        else:
            stats['drop_unknown_type'] += 1
            continue

        if any(not o for o in options):
            stats['drop_empty_option'] += 1
            continue
        if len(set(options)) != len(options):
            stats['drop_dup_option'] += 1
            continue

        try:
            ans0 = int(item.get('答案'))
        except (TypeError, ValueError):
            stats['drop_bad_answer'] += 1
            continue
        if not 0 <= ans0 < len(options):
            stats['drop_bad_answer'] += 1
            continue

        domain = normalize_domain(item.get('主题'))
        category = normalize_category(item.get('类别'))
        note = str(item.get('解题思路') or '').strip()
        knowledge = str(item.get('知识点') or '').strip()
        if knowledge and knowledge not in note:
            note = (note + ' ' if note else '') + '知识点：' + knowledge

        sig = (grade, term, re.sub(r'\s+', '', stem), '|'.join(options))
        if sig in seen:
            stats['drop_duplicate'] += 1
            continue
        seen.add(sig)

        kept.append({
            'source_id': str(key),
            'grade': grade,
            'term': term,
            'domain': domain,
            'category': category,
            'stem': stem,
            'options': options,
            'ans': ans0 + 1,
            'note': note,
        })
        stats['kept'] += 1
    return kept, stats


def build_blocks(records):
    """按 (年级,学期) → 领域 → 类别 分组，每个 topic 最多 Q_PER_TOPIC 题。"""
    # tree[grade][term][domain][category] = [records]
    tree = defaultdict(lambda: defaultdict(lambda: defaultdict(lambda: defaultdict(list))))
    for r in records:
        tree[r['grade']][r['term']][r['domain']][r['category']].append(r)

    # 同一类别内按题干去重：CSQ 里有同一道题被重复收录（选项可能不同），
    # 同一 topic 内出现相同题干会让练习反复遇到同一问法，只保留第一条。
    for grade in tree:
        for term in tree[grade]:
            for domain in tree[grade][term]:
                for category, items in tree[grade][term][domain].items():
                    seen_stems = set()
                    uniq = []
                    for it in items:
                        key = re.sub(r'\s+', '', it['stem'])
                        if key in seen_stems:
                            continue
                        seen_stems.add(key)
                        uniq.append(it)
                    tree[grade][term][domain][category] = uniq

    out = {}
    for grade in sorted(tree):
        for term in ('up', 'down'):
            if term not in tree[grade]:
                continue
            blocks = []
            for domain, (unit_code, _slug) in DOMAINS.items():
                cats = tree[grade][term].get(domain)
                if not cats:
                    continue
                topics = []
                seq = 0
                for category in sorted(cats, key=lambda c: (-len(cats[c]), c)):
                    items = cats[category]
                    for start in range(0, len(items), Q_PER_TOPIC):
                        seq += 1
                        chunk = items[start:start + Q_PER_TOPIC]
                        tid = 'S%d%s-%s-%02d' % (grade, 'a' if term == 'up' else 'd', unit_code, seq)
                        chunk_no = start // Q_PER_TOPIC
                        name = category if chunk_no == 0 else '%s（%d）' % (category, chunk_no + 1)
                        topics.append({'id': tid, 'name': name, 'questions': chunk})
                if topics:
                    blocks.append({'domain': domain, 'topics': topics})
            if blocks:
                out[(grade, term)] = blocks
    return out


def topic_xml(topic):
    lines = ['      <topic id="%s" name="%s" qcount="%d">' % (
        topic['id'], esc(topic['name']), len(topic['questions']))]
    for i, q in enumerate(topic['questions'], start=1):
        qid = '%s-%03d' % (topic['id'], i)
        lines.append('        <q id="%s" ans="%d" review="unchecked" source="csq" sourceId="%s" license="CC-BY-4.0">'
                     % (qid, q['ans'], esc(q['source_id'])))
        lines.append('          <stem>%s</stem>' % esc(q['stem']))
        for opt in q['options']:
            lines.append('          <o>%s</o>' % esc(opt))
        if q['note']:
            lines.append('          <note>%s</note>' % esc(q['note']))
        lines.append('        </q>')
    lines.append('      </topic>')
    return lines


def insert_into_xml(path, blocks_for_file):
    """把 CSQ 的 unit 块插入到对应 <book> 的 </book> 之前。"""
    with open(path, encoding='utf-8') as f:
        lines = f.read().split('\n')

    out = []
    current_term = None
    inserted = set()
    for line in lines:
        m = re.match(r'\s*<book\s+term="(up|down)"', line)
        if m:
            current_term = m.group(1)
        if re.match(r'\s*</book>', line) and current_term:
            for block in blocks_for_file.get(current_term, []):
                out.append('    <unit name="%s" type="领域">' % esc(block['domain']))
                for topic in block['topics']:
                    out.extend(topic_xml(topic))
                out.append('    </unit>')
                inserted.add(current_term)
            current_term = None
        out.append(line)
    return '\n'.join(out), inserted


def rebuild_progress_index():
    ids = []
    seen = set()
    modules = {}
    for path in sorted(BANK.glob('g*-*.xml')):
        root = ET.parse(path).getroot()
        topics = []
        for topic in root.iter('topic'):
            topic_id = topic.get('id')
            if not topic_id:
                raise ValueError('条目缺少 ID：' + path.name)
            topic_ids = []
            for q in topic.iter('q'):
                qid = q.get('id')
                if not qid:
                    raise ValueError('题目缺少 ID：' + path.name)
                if qid in seen:
                    raise ValueError('全库题目 ID 重复：' + qid)
                seen.add(qid)
                topic_ids.append(qid)
            topics.append({'id': topic_id, 'start': len(ids), 'count': len(topic_ids)})
            ids.extend(topic_ids)
        modules[path.stem] = topics
    data = {'total': len(ids), 'ids': ids, 'modules': modules}
    (BANK / 'progress-index.xml').write_text(
        json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    return len(ids)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--source', required=True, help='CSQ_V1.5.json 路径')
    ap.add_argument('--dry-run', action='store_true', help='只统计，不写文件')
    args = ap.parse_args()

    with open(args.source, encoding='utf-8') as f:
        raw = json.load(f)
    if not isinstance(raw, dict):
        raise SystemExit('数据格式不符合预期：顶层应为对象')

    records, stats = clean_records(raw)
    print('原始 %d 条，保留 %d 条' % (stats['total'], stats['kept']))
    for key in sorted(stats):
        if key.startswith('drop_'):
            print('  丢弃 %-20s %d' % (key[5:], stats[key]))

    by_grade = defaultdict(int)
    by_term = defaultdict(int)
    by_domain = defaultdict(int)
    for r in records:
        by_grade[r['grade']] += 1
        by_term[(r['grade'], r['term'])] += 1
        by_domain[r['domain']] += 1
    print('\n分年级：', {g: by_grade[g] for g in sorted(by_grade)})
    print('分学期：', {'%d%s' % (g, t[0]): by_term[(g, t)] for (g, t) in sorted(by_term)})
    print('分领域：', dict(by_domain))

    blocks = build_blocks(records)
    total_topics = sum(len(b['topics']) for g in blocks for b in blocks[g])
    print('生成 topic %d 个' % total_topics)

    if args.dry_run:
        print('\n[dry-run] 未写入任何文件')
        return

    for grade in range(1, 7):
        path = BANK / ('g%d-science.xml' % grade)
        per_file = {}
        for term in ('up', 'down'):
            if (grade, term) in blocks:
                per_file[term] = blocks[(grade, term)]
        if not per_file:
            print('g%d-science.xml 无新增' % grade)
            continue
        text, inserted = insert_into_xml(str(path), per_file)
        with open(path, 'w', encoding='utf-8') as f:
            f.write(text)
        n = sum(len(t['questions']) for blocks in per_file.values() for b in blocks for t in b['topics'])
        print('g%d-science.xml 追加 %d 题（学期：%s）' % (grade, n, ','.join(sorted(inserted))))

    total = rebuild_progress_index()
    print('\nprogress-index 重建完成，全库 %d 题' % total)


if __name__ == '__main__':
    sys.exit(main())
