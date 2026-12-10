#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""读取 _catalog.json，提供按年级/学科筛选条目的接口。"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CATALOG = os.path.join(ROOT, 'question-bank', '_catalog.json')

_cache = None


def load_catalog():
    global _cache
    if _cache is None:
        if not os.path.exists(CATALOG):
            raise SystemExit('缺少 %s，请先运行 python tools/catalog.py' % CATALOG)
        with open(CATALOG, encoding='utf-8') as f:
            _cache = json.load(f)
    return _cache


def books(subject_code=None, grade=None):
    cat = load_catalog()
    out = []
    for b in cat['books']:
        if subject_code and b['subjectCode'] != subject_code:
            continue
        if grade and b['grade'] != grade:
            continue
        out.append(b)
    return out


def topics(subject_code=None, grade=None):
    """返回 [(book, unit, topic), ...]"""
    out = []
    for b in books(subject_code, grade):
        for u in b['units']:
            for t in u['topics']:
                out.append((b, u, t))
    return out
