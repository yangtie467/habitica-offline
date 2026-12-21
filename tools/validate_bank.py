#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
题库校验器
只读 question-bank/*.xml，不改任何文件。

用法：
    python tools/validate_bank.py               校验全部
    python tools/validate_bank.py --grade 1     只校验一年级
    python tools/validate_bank.py --strict      把警告也算作失败

退出码：0 全部通过；1 存在致命或错误；2 仅存在警告（--strict 时为 1）
"""
import argparse
import glob
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BANK = os.path.join(ROOT, 'question-bank')
CATALOG = os.path.join(BANK, '_catalog.json')

Q_PER_TOPIC = 30
# 同一骨架最多出现多少次，超过仅提示多样性不足（不阻断）。
# 练习册本就是"同一格式、不同数字"，因此这不是错误。
SKELETON_WARN = 20
SUBJECTS = {'chinese', 'math', 'science', 'english'}
REVIEWS = {'ok', 'unchecked', 'fix'}
QID_RE = re.compile(r'^[CMS E][1-6][ad]-U\d{1,2}-\d{2}-\d{3}$'.replace(' ', ''))
TID_RE = re.compile(r'^[CMSE][1-6][ad]-U\d{1,2}-\d{2}$')
# CSQ 科学补充题库占用 U90–U94 段（见 tools/import_csq_science.py），不对应教材目录骨架
CSQ_TOPIC_RE = re.compile(r'^S[1-6][ad]-U9[0-4]-\d{2}$')

FATAL, ERROR, WARN = '致命', '错误', '警告'


class Report:
    def __init__(self):
        self.items = []

    def add(self, level, where, message):
        self.items.append((level, where, message))

    def count(self, level):
        return sum(1 for x in self.items if x[0] == level)

    def dump(self):
        order = {FATAL: 0, ERROR: 1, WARN: 2}
        for level, where, msg in sorted(self.items, key=lambda x: order[x[0]]):
            print('[%s] %-28s %s' % (level, where, msg))
        n_f, n_e, n_w = self.count(FATAL), self.count(ERROR), self.count(WARN)
        print('-' * 70)
        print('致命 %d  错误 %d  警告 %d' % (n_f, n_e, n_w))


def norm_stem(text):
    """题干骨架：去掉数字与空白后比较，用于查同模板重复。"""
    if not text:
        return ''
    t = re.sub(r'\d+', '#', text)
    t = re.sub(r'[０-９]+', '#', t)
    t = re.sub(r'\s+', '', t)
    return t


def load_catalog():
    if not os.path.exists(CATALOG):
        return None
    with open(CATALOG, encoding='utf-8') as f:
        return json.load(f)


def expected_topics(catalog, grade=None):
    """{topic_id: (subject, book, topic_name, qcount)}"""
    out = {}
    if not catalog:
        return out
    for b in catalog['books']:
        if grade and b['grade'] != grade:
            continue
        for u in b['units']:
            for t in u['topics']:
                out[t['id']] = (b['subjectCode'], b['book'], t['name'])
    return out


def check_file(path, rep, catalog_topics):
    where = os.path.basename(path)
    try:
        tree = ET.parse(path)
    except ET.ParseError as e:
        rep.add(FATAL, where, 'XML 无法解析: %s' % e)
        return []
    root = tree.getroot()
    if root.tag != 'bank':
        rep.add(FATAL, where, '根元素必须是 <bank>，实际 <%s>' % root.tag)
        return []

    if root.get('format') != '1':
        rep.add(ERROR, where, 'bank/@format 必须是 1，实际 %r' % root.get('format'))
    subject = root.get('subject')
    if subject not in SUBJECTS:
        rep.add(ERROR, where, 'bank/@subject 非法: %r' % subject)
    grade = root.get('grade')
    if not (grade or '').isdigit() or not 1 <= int(grade or 0) <= 6:
        rep.add(ERROR, where, 'bank/@grade 必须是 1-6，实际 %r' % grade)

    topics = []
    seen_topic_id = {}
    for book in root.findall('book'):
        term = book.get('term')
        if term not in ('up', 'down'):
            rep.add(ERROR, where, 'book/@term 必须是 up 或 down，实际 %r' % term)
        for unit in book.findall('unit'):
            uname = unit.get('name')
            if not uname:
                rep.add(ERROR, where, '<unit> 缺少 name')
            for tp in unit.findall('topic'):
                tid = tp.get('id')
                tname = tp.get('name') or ''
                loc = '%s %s' % (where, tid)
                if not tid:
                    rep.add(FATAL, where, '<topic> 缺少 id（单元 %s / %s）' % (uname, tname))
                    continue
                if not TID_RE.match(tid):
                    rep.add(ERROR, loc, 'topic id 不符合规则 C1a-U1-01')
                if tid in seen_topic_id:
                    rep.add(FATAL, loc, 'topic id 重复（另一处：%s）' % seen_topic_id[tid])
                seen_topic_id[tid] = tname
                if tid not in catalog_topics and not CSQ_TOPIC_RE.match(tid):
                    rep.add(ERROR, loc, 'topic id 不在目录骨架里（%s）' % tname)

                qs = tp.findall('q')
                qcount_attr = tp.get('qcount')
                if qcount_attr is not None and qcount_attr.isdigit():
                    if int(qcount_attr) != len(qs):
                        rep.add(ERROR, loc, 'qcount=%s 但实际 %d 题' % (qcount_attr, len(qs)))
                # 口径：题目不足 30 时取该条目能出的最大数量，总数允许少于 30。
                # 因此只检查上限与空条目，不要求恰好等于 Q_PER_TOPIC。
                if len(qs) > Q_PER_TOPIC:
                    rep.add(ERROR, loc, '题数 %d 超过上限 %d' % (len(qs), Q_PER_TOPIC))
                elif len(qs) == 0:
                    rep.add(ERROR, loc, '该条目没有任何题目')

                topics.append({'id': tid, 'name': tname, 'q': qs, 'loc': loc})
    return topics


def check_questions(topics, rep, where):
    seen_qid = {}
    stem_index = defaultdict(list)
    exact_sig = {}
    skeleton_counter = Counter()
    for t in topics:
        ans_positions = []
        for q in t['q']:
            qid = q.get('id')
            loc = '%s %s' % (where, qid)
            if not qid:
                rep.add(FATAL, t['loc'], '有题目缺少 id')
                continue
            if not QID_RE.match(qid):
                rep.add(ERROR, loc, '题目 id 不符合规则 C1a-U1-01-001')
            if not qid.startswith(t['id'] + '-'):
                rep.add(ERROR, loc, '题目 id 前缀与所属 topic(%s) 不一致' % t['id'])
            if qid in seen_qid:
                rep.add(FATAL, loc, '题目 id 重复（另一处：%s）' % seen_qid[qid])
            seen_qid[qid] = True

            ans = q.get('ans')
            if ans is None or not ans.isdigit():
                rep.add(FATAL, loc, 'ans 必须是数字，实际 %r' % ans)
                ans_i = None
            else:
                ans_i = int(ans)

            review = q.get('review')
            if review not in REVIEWS:
                rep.add(ERROR, loc, 'review 必须是 ok/unchecked/fix，实际 %r' % review)

            stem = q.find('stem')
            stem_text = (stem.text or '').strip() if stem is not None else ''
            if not stem_text and q.find('img') is None:
                rep.add(ERROR, loc, '缺少题干，且没有图片')
            if stem_text:
                stem_index[re.sub(r'\s+', '', stem_text)].append(qid)

            opts = [ (o.text or '').strip() for o in q.findall('o') ]
            # 应用渲染与判题支持 2–4 个选项：CSQ 科学题含判断题（2 项）与三选一，
            # 教材生成题库仍统一为四选一。此处按实际能力校验，不再硬性要求 4 个。
            if not 2 <= len(opts) <= 4:
                rep.add(FATAL, loc, '选项必须是 2–4 个，实际 %d' % len(opts))
            if ans_i is not None and not 1 <= ans_i <= len(opts):
                rep.add(FATAL, loc, 'ans=%d 超出选项范围（共 %d 项）' % (ans_i, len(opts)))
            if ans_i is not None and 1 <= ans_i <= len(opts):
                ans_positions.append((ans_i, len(opts)))
            if len(set(opts)) != len(opts):
                rep.add(ERROR, loc, '存在重复选项')
            if any(x == '' for x in opts):
                rep.add(ERROR, loc, '存在空选项')

            # 题干 + 选项全同 → 完全重复的题
            if stem_text:
                sig = re.sub(r'\s+', '', stem_text) + '|' + '|'.join(sorted(opts))
                if sig in exact_sig:
                    other = exact_sig[sig]
                    same_topic = other.rsplit('-', 1)[0] == qid.rsplit('-', 1)[0]
                    # 同条目内全同 → 错误；跨条目全同 → 警告（不同条目可考同一知识点）
                    rep.add(ERROR if same_topic else WARN, loc,
                            '与 %s 完全重复（题干与选项全同）' % other)
                else:
                    exact_sig[sig] = qid
                skeleton_counter[(qid.rsplit('-', 1)[0], norm_stem(stem_text))] += 1

            for img in q.findall('img'):
                src = img.get('src')
                if not src:
                    rep.add(ERROR, loc, '<img> 缺少 src')
                    continue
                if src.startswith('/') or '..' in src or ':' in src:
                    rep.add(ERROR, loc, 'img src 必须是相对路径: %s' % src)
                    continue
                full = os.path.join(BANK, src.replace('\\', '/'))
                if not os.path.exists(full):
                    rep.add(ERROR, loc, 'img 文件不存在: %s' % src)

        # 答案位置分布：只对四选一题检查（2–3 选项的题没有 1–4 的均衡口径）
        four_positions = [a for a, n_opt in ans_positions if n_opt == 4]
        if len(four_positions) >= 10:
            c = Counter(four_positions)
            for pos in (1, 2, 3, 4):
                ratio = c[pos] / len(four_positions)
                if abs(ratio - 0.25) > 0.15:
                    rep.add(WARN, t['loc'], '答案位置 %d 占比 %.0f%%（应约 25%%）' % (pos, ratio * 100))

    # 重复检查（口径见 bank_common.TopicGen 的注释）：
    #   1) 同一条目内题干一字不差        → 错误
    #   2) 题干与选项全同                → 错误
    #   3) 同一骨架出现次数过多          → 警告（仅提示多样性）
    for stem_key, qids in stem_index.items():
        by_topic = defaultdict(list)
        for qid in qids:
            by_topic[qid.rsplit('-', 1)[0]].append(qid)
        for tp, lst in by_topic.items():
            if len(lst) > 1:
                rep.add(ERROR, '%s %s' % (where, tp),
                        '同一条目内题干完全相同 %d 次: %s' % (
                            len(lst), ', '.join(x[-3:] for x in lst)))
    for (tp, sk), cnt in skeleton_counter.items():
        if cnt > SKELETON_WARN:
            rep.add(WARN, '%s %s' % (where, tp),
                    '同一题干骨架出现 %d 次（>%d），多样性偏低：%s' % (
                        cnt, SKELETON_WARN, sk[:30]))
    return seen_qid


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--grade', type=int, default=None)
    ap.add_argument('--strict', action='store_true')
    args = ap.parse_args()

    rep = Report()
    catalog = load_catalog()
    if catalog is None:
        rep.add(WARN, 'catalog', '未找到 _catalog.json，跳过目录比对（先运行 tools/catalog.py）')
    exp = expected_topics(catalog, args.grade)

    files = sorted(glob.glob(os.path.join(BANK, 'g*.xml')))
    if args.grade:
        files = [f for f in files if re.match(r'g%d-' % args.grade, os.path.basename(f))]
    if not files:
        rep.add(WARN, 'bank', '没有找到任何题库文件（question-bank/g*.xml）')
        rep.dump()
        return 0

    all_topics = []
    all_qids = {}
    for path in files:
        where = os.path.basename(path)
        topics = check_file(path, rep, exp)
        all_topics.extend([(where, t) for t in topics])
        qids = check_questions(topics, rep, where)
        for qid in qids:
            if qid in all_qids:
                rep.add(FATAL, '%s %s' % (where, qid),
                        '题目 id 跨文件重复（另一处：%s）' % all_qids[qid])
            all_qids[qid] = where

    # 目录覆盖：每个条目都应有题
    found = {t['id'] for _, t in all_topics}
    missing = [tid for tid in exp if tid not in found]
    if missing:
        rep.add(WARN, 'catalog', '%d 个条目还没有题库（如 %s）' % (
            len(missing), ', '.join(missing[:5])))

    rep.dump()
    print('文件 %d 个，条目 %d 个，题目 %d 道' % (len(files), len(all_topics), len(all_qids)))
    if rep.count(FATAL) or rep.count(ERROR):
        return 1
    if args.strict and rep.count(WARN):
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
