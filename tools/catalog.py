#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
教材目录解析器
把 中国小学1-6年级四科教材目录.xlsx 的「全目录」表解析成结构化 JSON，
作为题库生成与校验的唯一骨架来源。

用法：  python tools/catalog.py  （输出 question-bank/_catalog.json）

口径（与 教学模块最终方案-v2.0.md §2.2 一致）：
  条目 = 层级为「课/节」的行
       + 层级为「单元」且该单元下没有任何「课/节」行的行（即「单元本身即条目」）
"""
import json
import os
import sys
import xml.etree.ElementTree as ET
import zipfile
from collections import OrderedDict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
XLSX = os.path.join(ROOT, '中国小学1-6年级四科教材目录.xlsx')

NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'

SUBJECT_CODE = {'语文': 'chinese', '数学': 'math', '科学': 'science', '英语': 'english'}
SUBJECT_LETTER = {'语文': 'C', '数学': 'M', '科学': 'S', '英语': 'E'}

TERM_RE = ('上', '下')


def col_index(ref):
    """A1 -> 0, B1 -> 1 ..."""
    s = ''.join(c for c in ref if c.isalpha())
    n = 0
    for c in s:
        n = n * 26 + ord(c) - 64
    return n - 1


def read_sheet(z, name):
    root = ET.fromstring(z.read(name))
    rows = []
    for row in root.iter(NS + 'row'):
        cells = {}
        for c in row.findall(NS + 'c'):
            v = c.find(NS + 'v')
            isn = c.find(NS + 'is')
            text = ''
            if v is not None:
                text = v.text or ''
            elif isn is not None:
                text = ''.join(t.text or '' for t in isn.iter(NS + 't'))
            if text != '':
                cells[col_index(c.get('r'))] = text
        if cells:
            rows.append([cells.get(i, '') for i in range(max(cells) + 1)])
    return rows


def split_book(book):
    """一年级上册 -> (1, 'up')

    注意：'一年级上册' 的字符序列是 一/年/级/上/册，
    册别在索引 3，不是 2。
    """
    grade_map = {'一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6}
    g = grade_map[book[0]]
    term_char = book[3]
    if term_char == '上':
        term = 'up'
    elif term_char == '下':
        term = 'down'
    else:
        raise ValueError('无法识别册别: ' + book)
    return g, term


def build():
    z = zipfile.ZipFile(XLSX)
    rows = read_sheet(z, 'xl/worksheets/sheet1.xml')
    header, data = rows[0], rows[1:]
    idx = {name: i for i, name in enumerate(header)}
    need = ['学科', '课/节/条目', '单元/模块', '单元类型', '册别', '层级', '备注']
    for k in need:
        if k not in idx:
            raise SystemExit('缺少列: ' + k + '  实际表头: ' + str(header))

    # 按 (学科, 册, 单元) 分组，保持目录顺序
    # 「单元/模块」列为空的行（如数学「数学游戏」准备活动）归入一个隐含单元
    books = OrderedDict()
    for r in data:
        def get(k):
            i = idx[k]
            return r[i] if i < len(r) else ''
        subject = get('学科').strip()
        book = get('册别').strip()
        unit = get('单元/模块').strip()
        entry = get('课/节/条目').strip()
        level = get('层级').strip()
        if not (subject and book and entry and level):
            continue
        if not unit:
            unit = '（准备活动）'
        bkey = (subject, book)
        if bkey not in books:
            books[bkey] = OrderedDict()
        books[bkey].setdefault(unit, {'type': get('单元类型').strip(), 'rows': []})
        books[bkey][unit]['rows'].append({
            'entry': entry, 'level': level, 'note': get('备注').strip()
        })

    out = {'books': []}
    total = 0
    childless_total = 0
    for (subject, book), units in books.items():
        grade, term = split_book(book)
        code = SUBJECT_CODE[subject]
        letter = SUBJECT_LETTER[subject]
        book_obj = {
            'subject': subject, 'subjectCode': code, 'letter': letter,
            'grade': grade, 'term': term, 'book': book, 'units': []
        }
        for unit_name, u in units.items():
            has_child = any(x['level'] == '课/节' for x in u['rows'])
            topics = []
            if has_child:
                for x in u['rows']:
                    if x['level'] == '课/节':
                        topics.append({'name': x['entry'], 'note': x['note'], 'unitLevel': False})
            else:
                # 单元本身即条目：用单元行（通常是「单元」层级那一行）作为唯一条目
                first = u['rows'][0]
                topics.append({'name': first['entry'], 'note': first['note'], 'unitLevel': True})
                childless_total += 1
            book_obj['units'].append({
                'name': unit_name, 'type': u['type'], 'topics': topics
            })
        n = sum(len(x['topics']) for x in book_obj['units'])
        book_obj['entryCount'] = n
        total += n
        out['books'].append(book_obj)

    # 分配稳定 ID：C1a-U1-01 形式（a=上册 d=下册）
    for b in out['books']:
        term_letter = 'a' if b['term'] == 'up' else 'd'
        for ui, u in enumerate(b['units'], start=1):
            for ti, t in enumerate(u['topics'], start=1):
                t['id'] = '%s%d%s-U%d-%02d' % (
                    b['letter'], b['grade'], term_letter, ui, ti)

    # 自检：ID 必须全局唯一，否则进度记录会串
    seen = {}
    for b in out['books']:
        for u in b['units']:
            for t in u['topics']:
                if t['id'] in seen:
                    raise SystemExit('ID 冲突: %s  (%s / %s 与 %s / %s)' % (
                        t['id'], b['book'], t['name'],
                        seen[t['id']][0], seen[t['id']][1]))
                seen[t['id']] = (b['book'], t['name'])

    out['meta'] = {
        'bookCount': len(out['books']),
        'entryCount': total,
        'childlessUnits': childless_total,
        'questionCount': total * 30,
    }
    return out


def main():
    data = build()
    out_path = os.path.join(ROOT, 'question-bank', '_catalog.json')
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    m = data['meta']
    print('册数 %d  条目 %d  单元即条目 %d  ×30 = %d 题' % (
        m['bookCount'], m['entryCount'], m['childlessUnits'], m['questionCount']))
    print('写入', out_path)
    # 分学科汇总
    agg = OrderedDict()
    for b in data['books']:
        a = agg.setdefault(b['subject'], [0, 0])
        a[0] += 1
        a[1] += b['entryCount']
    for s, (bc, ec) in agg.items():
        print('  %-4s %2d 册  %4d 条目' % (s, bc, ec))


if __name__ == '__main__':
    main()
