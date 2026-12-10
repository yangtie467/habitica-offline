#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
数学题库生成器 · 分发层
=======================
按 topic id / 名称把每个条目分派到具体出题函数。
答案一律由程序计算。

用法：
    python tools/gen_math.py --grade 1
    python tools/gen_math.py --grade 1 --dry   只统计不写文件
"""
import argparse
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bank_common import BANK, Q, TopicGen, seeded_rng, write_bank, fill_from_table, TRY_LIMIT
from catalog_api import books, topics
import math_lib as M


# ---------------------------------------------------------------- 一年级上册

def g1_up_handlers():
    """{topic_id: fn(tg, rng)}"""
    H = {}

    # U1 准备活动：幼小衔接，用最基础的数数与比较
    H['M1a-U1-01'] = lambda tg, r: M.count_questions(tg, r, 1, 10)
    H['M1a-U1-02'] = lambda tg, r: M.count_questions(tg, r, 1, 10)
    H['M1a-U1-03'] = lambda tg, r: M.compare_mixed(tg, r, 1, 10)
    H['M1a-U1-04'] = lambda tg, r: M.shape_questions(tg, r, 'solid')
    H['M1a-U1-05'] = lambda tg, r: M.ordinal_questions(tg, r, 1, 10)
    H['M1a-U1-06'] = lambda tg, r: M.count_questions(tg, r, 1, 10)

    # U2 5以内数的认识和加减法
    H['M1a-U2-01'] = lambda tg, r: M.count_questions(tg, r, 1, 5)
    H['M1a-U2-02'] = lambda tg, r: M.compare_mixed(tg, r, 0, 5)
    H['M1a-U2-03'] = lambda tg, r: M.ordinal_questions(tg, r, 1, 5)
    H['M1a-U2-04'] = lambda tg, r: M.compose_questions(tg, r, 5)
    H['M1a-U2-05'] = lambda tg, r: M.add_questions(tg, r, 0, 5, total_max=5, allow_zero=True)
    H['M1a-U2-06'] = lambda tg, r: M.sub_questions(tg, r, 0, 5, minuend_max=5)
    H['M1a-U2-07'] = lambda tg, r: M.add_questions(tg, r, 0, 5, total_max=5, allow_zero=True)
    # 整理和复习：混合
    H['M1a-U2-08'] = lambda tg, r: _mixed(tg, r, [
        lambda: M.add_questions(tg, r, 0, 5, total_max=5, allow_zero=True),
        lambda: M.sub_questions(tg, r, 0, 5, minuend_max=5),
        lambda: M.compare_mixed(tg, r, 0, 5),
    ], 10)

    # U3 6~10 的认识和加减法
    H['M1a-U3-01'] = lambda tg, r: M.count_questions(tg, r, 6, 9)
    H['M1a-U3-02'] = lambda tg, r: _compose_range(tg, r, 6, 7)
    H['M1a-U3-03'] = lambda tg, r: _compose_range(tg, r, 8, 9)
    H['M1a-U3-04'] = lambda tg, r: _addsub_range(tg, r, 6, 7)
    H['M1a-U3-05'] = lambda tg, r: M.word_problem_add_sub(tg, r, 9, 'add')
    H['M1a-U3-06'] = lambda tg, r: M.word_problem_add_sub(tg, r, 9, 'sub')
    H['M1a-U3-07'] = lambda tg, r: _addsub_range(tg, r, 8, 9)
    H['M1a-U3-08'] = lambda tg, r: _mixed(tg, r, [
        lambda: M.word_problem_add_sub(tg, r, 9, 'add'),
        lambda: M.word_problem_add_sub(tg, r, 9, 'sub'),
    ], 15)
    H['M1a-U3-09'] = lambda tg, r: _count_ten(tg, r)
    H['M1a-U3-10'] = lambda tg, r: M.add_questions(tg, r, 0, 10, total_max=10, allow_zero=True)
    H['M1a-U3-11'] = lambda tg, r: M.add_sub_mixed(tg, r, 1, 9)
    H['M1a-U3-12'] = lambda tg, r: _mixed(tg, r, [
        lambda: M.add_questions(tg, r, 0, 10, total_max=10, allow_zero=True),
        lambda: M.sub_questions(tg, r, 0, 10, minuend_max=10),
        lambda: M.add_sub_mixed(tg, r, 1, 9),
    ], 10)

    # U4 立体图形
    H['M1a-U4-01'] = lambda tg, r: M.shape_questions(tg, r, 'solid')
    H['M1a-U4-02'] = lambda tg, r: M.shape_questions(tg, r, 'solid')
    H['M1a-U4-03'] = lambda tg, r: M.shape_questions(tg, r, 'solid')

    # U5 11~20 的认识
    H['M1a-U5-01'] = lambda tg, r: _count_ten(tg, r)
    H['M1a-U5-02'] = lambda tg, r: _eleven_twenty(tg, r)
    H['M1a-U5-03'] = lambda tg, r: _addsub_20(tg, r)
    H['M1a-U5-04'] = lambda tg, r: _mixed(tg, r, [
        lambda: M.word_problem_add_sub(tg, r, 20, 'add'),
        lambda: M.word_problem_add_sub(tg, r, 20, 'sub'),
    ], 15)
    H['M1a-U5-05'] = lambda tg, r: _mixed(tg, r, [
        lambda: _eleven_twenty(tg, r),
        lambda: _addsub_20(tg, r),
    ], 15)

    # U6 20以内进位加法
    H['M1a-U6-01'] = lambda tg, r: _carry_add(tg, r, [9])
    H['M1a-U6-02'] = lambda tg, r: _carry_add(tg, r, [8, 7, 6])
    H['M1a-U6-03'] = lambda tg, r: _carry_add(tg, r, [5, 4, 3, 2])
    H['M1a-U6-04'] = lambda tg, r: M.word_problem_add_sub(tg, r, 9, 'add')
    H['M1a-U6-05'] = lambda tg, r: _reverse_add(tg, r)
    H['M1a-U6-06'] = lambda tg, r: _mixed(tg, r, [
        lambda: _carry_add(tg, r, [9, 8, 7, 6, 5, 4, 3, 2]),
        lambda: M.sub_questions(tg, r, 1, 9, minuend_max=18),
    ], 15)

    # U7 复习与关联
    H['M1a-U7-01'] = lambda tg, r: _mixed(tg, r, [
        lambda: M.add_questions(tg, r, 0, 9, total_max=10, allow_zero=True),
        lambda: M.sub_questions(tg, r, 0, 10, minuend_max=10),
        lambda: _carry_add(tg, r, [9, 8, 7, 6, 5, 4, 3, 2]),
    ], 10)
    H['M1a-U7-02'] = lambda tg, r: _mixed(tg, r, [
        lambda: M.word_problem_add_sub(tg, r, 20, 'add'),
        lambda: M.word_problem_add_sub(tg, r, 20, 'sub'),
    ], 15)
    H['M1a-U7-03'] = lambda tg, r: M.shape_questions(tg, r, 'solid')
    return H


# ---------------------------------------------------------------- 一年级下册

def g1_down_handlers():
    H = {}
    # U1 平面图形
    H['M1d-U1-01'] = lambda tg, r: M.shape_questions(tg, r, 'flat')
    H['M1d-U1-02'] = lambda tg, r: M.shape_questions(tg, r, 'flat')
    H['M1d-U1-03'] = lambda tg, r: M.shape_questions(tg, r, 'flat')
    H['M1d-U1-04'] = lambda tg, r: M.shape_questions(tg, r, 'flat')

    # U2 20以内退位减法
    H['M1d-U2-01'] = lambda tg, r: _borrow_sub(tg, r, [9])
    H['M1d-U2-02'] = lambda tg, r: _borrow_sub(tg, r, [8, 7, 6])
    H['M1d-U2-03'] = lambda tg, r: _borrow_sub(tg, r, [5, 4, 3, 2])
    H['M1d-U2-04'] = lambda tg, r: M.word_problem_add_sub(tg, r, 9, 'sub')
    H['M1d-U2-05'] = lambda tg, r: _mixed(tg, r, [
        lambda: _borrow_sub(tg, r, [9, 8, 7, 6, 5, 4, 3, 2]),
        lambda: M.word_problem_add_sub(tg, r, 9, 'sub'),
    ], 15)

    # U3 100以内数的认识
    H['M1d-U3-01'] = lambda tg, r: M.count_questions(tg, r, 20, 100)
    H['M1d-U3-02'] = lambda tg, r: M.place_value_questions(tg, r, 99)
    H['M1d-U3-03'] = lambda tg, r: _hundred(tg, r)
    H['M1d-U3-04'] = lambda tg, r: _order_100(tg, r)
    H['M1d-U3-05'] = lambda tg, r: M.compare_mixed(tg, r, 10, 99)
    H['M1d-U3-06'] = lambda tg, r: _more_less_words(tg, r)
    H['M1d-U3-07'] = lambda tg, r: _tens_add(tg, r)
    H['M1d-U3-08'] = lambda tg, r: M.place_value_questions(tg, r, 99)
    H['M1d-U3-09'] = lambda tg, r: _mixed(tg, r, [
        lambda: M.place_value_questions(tg, r, 99),
        lambda: _order_100(tg, r),
        lambda: M.compare_mixed(tg, r, 10, 99),
    ], 10)

    # U4 100以内口算
    H['M1d-U4-01'] = lambda tg, r: _two_add_one(tg, r, carry=False)
    H['M1d-U4-02'] = lambda tg, r: _two_add_one(tg, r, carry=True)
    H['M1d-U4-03'] = lambda tg, r: _two_sub_one(tg, r, borrow=False)
    H['M1d-U4-04'] = lambda tg, r: _two_sub_one(tg, r, borrow=True)
    H['M1d-U4-05'] = lambda tg, r: _chain_sub(tg, r)
    H['M1d-U4-06'] = lambda tg, r: _mixed(tg, r, [
        lambda: _two_add_one(tg, r, carry=False),
        lambda: _two_add_one(tg, r, carry=True),
        lambda: _two_sub_one(tg, r, borrow=False),
        lambda: _two_sub_one(tg, r, borrow=True),
    ], 8)

    # U5 100以内笔算
    H['M1d-U5-01'] = lambda tg, r: _two_add_two(tg, r, carry=False)
    H['M1d-U5-02'] = lambda tg, r: _two_sub_two(tg, r, borrow=False)
    H['M1d-U5-03'] = lambda tg, r: _mixed(tg, r, [
        lambda: _two_add_two(tg, r, carry=False),
        lambda: _two_sub_two(tg, r, borrow=False),
    ], 15)

    # U6 数量间的加减关系
    H['M1d-U6-01'] = lambda tg, r: _diff_problem(tg, r)
    H['M1d-U6-02'] = lambda tg, r: _more_less_problem(tg, r)
    H['M1d-U6-03'] = lambda tg, r: _two_step_problem(tg, r)
    H['M1d-U6-04'] = lambda tg, r: _mixed(tg, r, [
        lambda: _diff_problem(tg, r),
        lambda: _more_less_problem(tg, r),
    ], 15)
    H['M1d-U6-05'] = lambda tg, r: M.money_questions(tg, r)
    H['M1d-U6-06'] = lambda tg, r: M.money_questions(tg, r)
    H['M1d-U6-07'] = lambda tg, r: M.money_questions(tg, r)
    H['M1d-U6-08'] = lambda tg, r: M.money_questions(tg, r)

    # U7 复习
    H['M1d-U7-01'] = lambda tg, r: _mixed(tg, r, [
        lambda: _two_add_one(tg, r, carry=True),
        lambda: _two_sub_one(tg, r, borrow=True),
        lambda: _borrow_sub(tg, r, [9, 8, 7, 6, 5, 4, 3, 2]),
    ], 10)
    H['M1d-U7-02'] = lambda tg, r: _mixed(tg, r, [
        lambda: _diff_problem(tg, r),
        lambda: _more_less_problem(tg, r),
        lambda: M.word_problem_add_sub(tg, r, 20, 'add'),
    ], 10)
    H['M1d-U7-03'] = lambda tg, r: M.shape_questions(tg, r, 'flat')
    return H


# ---------------------------------------------------------------- 辅助出题

def _mixed(tg, rng, fns, per_fn):
    """按顺序轮流调用多个子生成器，每个贡献 per_fn 道题。"""
    for fn in fns:
        target = len(tg.questions) + per_fn
        guard = 0
        while len(tg.questions) < target and guard < 200:
            before = len(tg.questions)
            fn()
            guard += 1
            if len(tg.questions) == before:
                break
    # 不足用最后一个补齐
    guard = 0
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        before = len(tg.questions)
        fns[len(tg.questions) % len(fns)]()
        guard += 1
        if len(tg.questions) == before:
            break


def _compose_range(tg, rng, lo, hi):
    """指定范围内数的分与合（交给 M.compose_questions 覆盖整段数域）"""
    M.compose_questions(tg, rng, list(range(max(2, lo), hi + 1)))


def _num_dist(value, extra=None):
    from bank_common import numeric_distractors
    return numeric_distractors(value, extra=extra)


def _addsub_range(tg, rng, lo, hi):
    """指定数域内的加减混合（穷举 + 打乱，保证不重不漏、能填满 30 题）"""
    combos = []
    for a in range(0, hi + 1):
        for b in range(0, hi + 1):
            if a + b <= hi:
                combos.append(('+', a, b))
    for a in range(lo, hi + 1):
        for b in range(1, a + 1):
            combos.append(('-', a, b))
    rng.shuffle(combos)
    for op, a, b in combos:
        if tg.full:
            break
        r = a + b if op == '+' else a - b
        tg.try_add('%d %s %d = ？' % (a, op, b), r,
                   _num_dist(r, extra=[a + b, abs(a - b)]),
                   note='%d %s %d = %d' % (a, op, b, r))


def _count_ten(tg, rng):
    """10 的认识（有限题表，用 fill_from_table）"""
    facts = [
        ('10 里面有几个一？', '10 个', ['9 个', '1 个', '100 个', '5 个', '20 个']),
        ('10 个一是多少？', '10', ['1', '100', '20', '5', '9']),
        ('10 个一是一个（ ）', '十', ['百', '一', '千', '万', '个']),
        ('9 再添上 1 是几？', '10', ['8', '9', '11', '7', '12']),
        ('10 的前一个数是几？', '9', ['8', '10', '11', '7', '12']),
        ('10 的后一个数是几？', '11', ['9', '10', '12', '8', '13']),
        ('比 10 少 1 的数是几？', '9', ['8', '10', '11', '7', '12']),
        ('10 和 12 中间的数是几？', '11', ['9', '10', '13', '8', '14']),
    ]
    fill_from_table(tg, rng, facts)


def _eleven_twenty(tg, rng):
    """11~20 的认识"""
    ph = [
        '1 个十和 3 个一合起来是几？',
        '{n} 是由 1 个十和几个一组成的？',
        '{n} 的十位上是几？',
        '{n} 的个位上是几？',
        '{n} 里面有几个十和几个一？',
    ]
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        idx = len(tg.questions) % len(ph)
        n = rng.randint(11, 20)
        t, o = divmod(n, 10)
        if idx == 0:
            tg.try_add('1 个十和 %d 个一合起来是几？' % o, n, _num_dist(n), note='%d' % n)
        elif idx == 1:
            tg.try_add('%d 是由 1 个十和几个一组成的？' % n, o, _num_dist(o, extra=[t]), note='%d' % o)
        elif idx == 2:
            tg.try_add('%d 的十位上是几？' % n, t, [o, n, t + 1], note='十位是 %d' % t)
        elif idx == 3:
            tg.try_add('%d 的个位上是几？' % n, o, [t, n, o + 1 if o < 9 else 0], note='个位是 %d' % o)
        else:
            r = '1 个十和 %d 个一' % o
            tg.try_add('%d 里面有几个十和几个一？' % n, r,
                   ['%d 个十和 1 个一' % o, '1 个十', '%d 个一' % n, '2 个十和 %d 个一' % o],
                   note='%d = 10 + %d' % (n, o))


def _addsub_20(tg, rng):
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        i = len(tg.questions)
        if i % 2 == 0:
            a = rng.randint(10, 19)
            b = rng.randint(1, 20 - a)
            r = a + b
            tg.try_add('%d + %d = ？' % (a, b), r, _num_dist(r, extra=[a - b]),
                   note='%d + %d = %d' % (a, b, r))
        else:
            a = rng.randint(11, 20)
            b = rng.randint(1, 9)
            if a - b < 0:
                continue
            r = a - b
            tg.try_add('%d - %d = ？' % (a, b), r, _num_dist(r, extra=[a + b]),
                   note='%d - %d = %d' % (a, b, r))


def _carry_add(tg, rng, bs):
    """20 以内进位加法：b 从给定集合取"""
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        b = rng.choice(bs)
        a = rng.randint(10 - b + 1, 9)   # 保证进位
        if a + b > 20:
            continue
        r = a + b
        wrong = [a + b - 10, a + b + 1, abs(a - b)]  # 忘加十位、差1、错当减法
        tg.try_add('%d + %d = ？' % (a, b), r, _num_dist(r, extra=wrong),
               note='%d + %d = %d（凑十法）' % (a, b, r))


def _reverse_add(tg, rng):
    """逆向加法：已知和与一个加数"""
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        total = rng.randint(11, 18)
        a = rng.randint(2, 9)
        b = total - a
        if b < 2 or b > 9:
            continue
        ph = len(tg.questions) % 3
        if ph == 0:
            stem = '（ ）+ %d = %d，括号里填几？' % (a, total)
        elif ph == 1:
            stem = '%d + （ ）= %d，括号里填几？' % (b, total)
        else:
            stem = '两个数相加得 %d，其中一个数是 %d，另一个数是几？' % (total, a)
        tg.try_add(stem, b, _num_dist(b, extra=[total, total + b]),
               note='%d = %d + %d' % (total, b, a))


def _borrow_sub(tg, rng, bs):
    """20 以内退位减法：十几减 b，且个位不够减（必须破十）

    穷举所有 (a, b)，不用随机采样，避免“条件永远不满足”导致的死循环。
    退位条件：a 的个位 < b，且 a 为 11~18，结果 a-b 在 1~9 之间。
    """
    combos = []
    for b in bs:
        for a in range(11, 19):
            if a % 10 < b and a - b >= 1:
                combos.append((a, b))
    rng.shuffle(combos)
    for a, b in combos:
        if tg.full:
            break
        r = a - b
        tg.try_add('%d - %d = ？' % (a, b), r, _num_dist(r, extra=[a + b, r + 10]),
                   note='%d - %d = %d（破十法）' % (a, b, r))


def _hundred(tg, rng):
    """100 的认识（有限题表）"""
    facts = [
        ('100 里面有几个十？', '10 个', ['1 个', '100 个', '20 个', '5 个', '50 个']),
        ('10 个十是多少？', '100', ['10', '1000', '20', '50', '90']),
        ('100 的百位上是几？', '1', ['0', '10', '100', '2', '9']),
        ('99 再添上 1 是多少？', '100', ['98', '99', '101', '90', '110']),
        ('100 的前一个数是几？', '99', ['98', '100', '101', '90', '89']),
        ('比 100 少 1 的数是几？', '99', ['98', '100', '101', '90', '89']),
        ('100 里面有几个一？', '100 个', ['10 个', '1 个', '1000 个', '50 个', '90 个']),
        ('最大的两位数是几？', '99', ['100', '98', '90', '89', '999']),
    ]
    fill_from_table(tg, rng, facts)


def _order_100(tg, rng):
    """数的顺序"""
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        i = len(tg.questions)
        n = rng.randint(11, 98)
        if i % 3 == 0:
            tg.try_add('%d 的前一个数是几？' % n, n - 1, _num_dist(n - 1, extra=[n + 1]), note='%d' % (n - 1))
        elif i % 3 == 1:
            tg.try_add('%d 的后一个数是几？' % n, n + 1, _num_dist(n + 1, extra=[n - 1]), note='%d' % (n + 1))
        else:
            a = rng.randint(10, 60)
            b = a + rng.randint(1, 5)
            c = b + rng.randint(1, 5)
            r = '%d、%d、%d' % (a, b, c)
            tg.try_add('按顺序数：%d、%d、（ ）、%d，括号里填几？' % (a, b, c + 1), c,
                   _num_dist(c), note='每次加 1，填 %d' % c)


def _more_less_words(tg, rng):
    """大得多、大一些"""
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        a = rng.randint(20, 80)
        i = len(tg.questions)
        if i % 3 == 0:
            b = a + rng.randint(30, 60)
            stem = '%d 和 %d 相比，%d 比 %d 怎么样？' % (a, b, b, a)
            tg.try_add(stem, '大得多', ['大一些', '小一些', '小得多'],
                   note='%d 比 %d 大很多，是大得多' % (b, a))
        elif i % 3 == 1:
            b = a + rng.randint(1, 5)
            stem = '%d 和 %d 相比，%d 比 %d 怎么样？' % (a, b, b, a)
            tg.try_add(stem, '大一些', ['大得多', '小一些', '小得多'],
                   note='%d 比 %d 只大一点，是大一些' % (b, a))
        else:
            b = a - rng.randint(1, 5)
            if b < 1:
                continue
            stem = '%d 和 %d 相比，%d 比 %d 怎么样？' % (a, b, b, a)
            tg.try_add(stem, '小一些', ['小得多', '大一些', '大得多'],
                   note='%d 比 %d 只小一点，是小一些' % (b, a))


def _tens_add(tg, rng):
    """整十数加减整十数、整十数加一位数"""
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        i = len(tg.questions) % 3
        if i == 0:
            a = rng.randint(1, 8) * 10
            b = rng.randint(1, 9 - a // 10) * 10
            r = a + b
            tg.try_add('%d + %d = ？' % (a, b), r, _num_dist(r, extra=[abs(a - b)]),
                   note='%d + %d = %d' % (a, b, r))
        elif i == 1:
            a = rng.randint(2, 9) * 10
            b = rng.randint(1, a // 10 - 1) * 10
            r = a - b
            tg.try_add('%d - %d = ？' % (a, b), r, _num_dist(r, extra=[a + b]),
                   note='%d - %d = %d' % (a, b, r))
        else:
            a = rng.randint(1, 9) * 10
            b = rng.randint(1, 9)
            r = a + b
            tg.try_add('%d + %d = ？' % (a, b), r, _num_dist(r, extra=[a, b]),
                   note='%d + %d = %d' % (a, b, r))


def _two_add_one(tg, rng, carry):
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        if carry:
            a = rng.randint(1, 8) * 10 + rng.randint(1, 9)
            b = rng.randint(10 - (a % 10), 9)
            if (a % 10) + b < 10:
                continue
        else:
            a = rng.randint(1, 8) * 10 + rng.randint(0, 8)
            b = rng.randint(1, 9 - (a % 10))
        r = a + b
        tg.try_add('%d + %d = ？' % (a, b), r,
               _num_dist(r, extra=[r - 10, a - b if a > b else r + 10]),
               note='%d + %d = %d' % (a, b, r))


def _two_sub_one(tg, rng, borrow):
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        if borrow:
            a = rng.randint(1, 9) * 10 + rng.randint(0, 8)
            if a % 10 == 0:
                a += 1
            b = rng.randint((a % 10) + 1, 9)
            if (a % 10) >= b:
                continue
        else:
            a = rng.randint(2, 9) * 10 + rng.randint(1, 9)
            b = rng.randint(1, a % 10)
        r = a - b
        tg.try_add('%d - %d = ？' % (a, b), r,
               _num_dist(r, extra=[r + 10, a + b]), note='%d - %d = %d' % (a, b, r))


def _chain_sub(tg, rng):
    """用连减解决问题"""
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        total = rng.randint(20, 60)
        k = rng.randint(3, 6)
        times = total // k
        if times < 2 or times > 9:
            continue
        r = times
        tg.try_add('%d 个苹果，每 %d 个装一袋，可以装几袋？' % (times * k, k), r,
               _num_dist(r, extra=[times + 1]), note='%d ÷ %d = %d' % (times * k, k, r))
        if len(tg.questions) < tg.count:
            tg.try_add('%d 里面有几个 %d？' % (times * k, k), r,
                   _num_dist(r, extra=[times + 1]), note='%d ÷ %d = %d' % (times * k, k, r))


def _two_add_two(tg, rng, carry):
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        a = rng.randint(10, 60)
        b = rng.randint(10, 39)
        r = a + b
        tg.try_add('%d + %d = ？' % (a, b), r,
               _num_dist(r, extra=[abs(a - b), r + 10, r - 10]),
               note='%d + %d = %d' % (a, b, r))


def _two_sub_two(tg, rng, borrow):
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        a = rng.randint(30, 99)
        b = rng.randint(10, a - 1)
        r = a - b
        tg.try_add('%d - %d = ？' % (a, b), r,
               _num_dist(r, extra=[a + b, r + 10]), note='%d - %d = %d' % (a, b, r))


def _diff_problem(tg, rng):
    """求两数相差几"""
    names = ['小明', '小红', '小刚', '小丽']
    objs = ['苹果', '铅笔', '贴纸', '糖果']
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        a = rng.randint(5, 40)
        b = rng.randint(1, a - 1)
        n = names[len(tg.questions) % len(names)]
        o = objs[len(tg.questions) % len(objs)]
        stem = '%s有 %d 个%s，%s有 %d 个，%s比%s多几个？' % (n, a, o, '小华', b, n, '小华')
        r = a - b
        tg.try_add(stem, r, _num_dist(r, extra=[a + b]), note='%d - %d = %d' % (a, b, r))


def _more_less_problem(tg, rng):
    """求比一个数多（少）几的数"""
    names = ['小明', '小红', '小刚', '小丽']
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        a = rng.randint(5, 40)
        d = rng.randint(1, 9)
        n = names[len(tg.questions) % len(names)]
        i = len(tg.questions) % 2
        if i == 0:
            r = a + d
            stem = '%s有 %d 本书，小红比%s多 %d 本，小红有几本？' % (n, a, n, d)
            note = '%d + %d = %d' % (a, d, r)
        else:
            if a - d < 0:
                continue
            r = a - d
            stem = '%s有 %d 本书，小红比%s少 %d 本，小红有几本？' % (n, a, n, d)
            note = '%d - %d = %d' % (a, d, r)
        tg.try_add(stem, r, _num_dist(r, extra=[a + d, a]), note=note, skeleton=stem)


def _two_step_problem(tg, rng):
    """连续两问"""
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        a = rng.randint(10, 30)
        b = rng.randint(1, 9)
        c = rng.randint(1, 9)
        r1 = a + b
        r2 = r1 - c
        i = len(tg.questions) % 2
        if i == 0:
            stem = '车上原有 %d 人，到站上来 %d 人，又下去 %d 人，现在车上有几人？' % (a, b, c)
            r = r2
            note = '%d + %d - %d = %d' % (a, b, c, r2)
        else:
            stem = '书架上有 %d 本书，借走 %d 本，又放回 %d 本，现在有几本？' % (a, b, c)
            r = a - b + c
            note = '%d - %d + %d = %d' % (a, b, c, r)
        tg.try_add(stem, r, _num_dist(r, extra=[a + b, a - b]), note=note)


# ---------------------------------------------------------------- 主流程

HANDLERS = {}
HANDLERS.update(g1_up_handlers())
HANDLERS.update(g1_down_handlers())

# 2-6 年级分派表（独立模块，避免本文件过长）
try:
    import math_grade_456 as _G456
    HANDLERS.update(_G456.G2)
    HANDLERS.update(_G456.G3)
    HANDLERS.update(_G456._g4_plus())
except Exception as _e:      # 生成阶段前先暴露导入问题，而不是静默少题
    print('⚠ 2-6 年级分派表加载失败:', _e)


def build_grade(grade, dry=False):
    grade_books = books('math', grade)
    if not grade_books:
        print('没有数学 %d 年级的目录数据' % grade)
        return 0, 0

    out_books = []
    total_q = 0
    missing = []
    for b in grade_books:
        ob = {'term': b['term'], 'title': b['book'], 'units': []}
        # 同一册内跨条目共享去重集合，避免不同条目出同一道题
        shared = {'exact': set(), 'stems': set()}
        for u in b['units']:
            ou = {'name': u['name'], 'type': u.get('type', ''), 'topics': []}
            for t in u['topics']:
                fn = HANDLERS.get(t['id'])
                if fn is None:
                    missing.append((t['id'], t['name']))
                    ou['topics'].append({'id': t['id'], 'name': t['name'], 'questions': []})
                    continue
                rng = seeded_rng(t['id'], t['name'])
                tg = TopicGen(t['id'], t['name'], rng, shared=shared)
                fn(tg, rng)
                qs = tg.done()
                total_q += len(qs)
                ou['topics'].append({'id': t['id'], 'name': t['name'], 'questions': qs})
            ob['units'].append(ou)
        out_books.append(ob)

    if missing:
        print('⚠ 未实现模板的条目 %d 个（这些条目暂时没有题目）:' % len(missing))
        for tid, name in missing[:10]:
            print('   %s  %s' % (tid, name))
        if len(missing) > 10:
            print('   … 还有 %d 个' % (len(missing) - 10))

    if not dry:
        path = os.path.join(BANK, 'g%d-math.xml' % grade)
        write_bank(path, 'math', grade, '人教版', out_books)
        print('写入 %s' % path)
    print('数学 %d 年级：%d 册  题目 %d 道' % (grade, len(out_books), total_q))
    return total_q, len(missing)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--grade', type=int, default=None)
    ap.add_argument('--dry', action='store_true')
    args = ap.parse_args()
    grades = [args.grade] if args.grade else [1, 2, 3, 4, 5, 6]
    grand = 0
    for g in grades:
        q, miss = build_grade(g, args.dry)
        grand += q
    print('合计 %d 道' % grand)


if __name__ == '__main__':
    main()
