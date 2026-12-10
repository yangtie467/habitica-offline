#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
数学题库生成器
==============
答案全部由 Python 计算，不存在手写结果出错的可能。
每个条目 30 题，题干骨架同一形态最多 3 次（校验器强制）。

用法：
    python tools/gen_math.py            # 生成全部已实现的年级
    python tools/gen_math.py --grade 1  # 只生成一年级
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bank_common import (BANK, Q, TopicGen, make_options, numeric_distractors,
                         seeded_rng, write_bank, TRY_LIMIT)
from catalog_api import load_catalog

CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']


def cn_num(n):
    """0-100 的中文数字（够一年级用）"""
    if n <= 10:
        return CN[n]
    if n < 20:
        return '十' + (CN[n - 10] if n > 10 else '')
    if n < 100:
        t, o = divmod(n, 10)
        return CN[t] + '十' + (CN[o] if o else '')
    return '一百'


# ---------------------------------------------------------------- 通用题型

def add_questions(tg, rng, lo, hi, total_max=None, phrasings=None, allow_zero=False):
    """加法：a + b = ?"""
    ph = phrasings or [
        ('{a} + {b} = ？', '{a} 加 {b} 等于几？', '{a} 和 {b} 合起来是几？'),
        ('{a} 个苹果，又拿来 {b} 个，一共有几个？',
         '树上有 {a} 只小鸟，又飞来 {b} 只，现在有几只？',
         '小明有 {a} 支铅笔，妈妈又给他 {b} 支，现在有几支？'),
        ('比 {a} 多 {b} 的数是几？', '在 {a} 的基础上再添上 {b}，得到几？'),
    ]
    flat = []
    for group in ph:
        flat.extend(group)
    i = 0
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        a = rng.randint(0 if allow_zero else lo, hi)
        b = rng.randint(0 if allow_zero else lo, hi)
        if total_max is not None and a + b > total_max:
            i += 1
            continue
        r = a + b
        stem = flat[len(tg.questions) % len(flat)].format(a=a, b=b)
        tg.try_add(stem, r, numeric_distractors(r, extra=[a + b + 10, a - b if a >= b else a + b + 2]),
               note='%d + %d = %d' % (a, b, r))
        i += 1


def sub_questions(tg, rng, lo, hi, minuend_max=None, phrasings=None):
    """减法：a - b = ?，保证 a >= b"""
    ph = phrasings or [
        ('{a} - {b} = ？', '{a} 减 {b} 等于几？', '从 {a} 里去掉 {b}，还剩几？'),
        ('有 {a} 个气球，飞走了 {b} 个，还剩几个？',
         '盘子里有 {a} 块饼干，吃了 {b} 块，还剩几块？',
         '停车场有 {a} 辆车，开走了 {b} 辆，还剩几辆？'),
        ('比 {a} 少 {b} 的数是几？', '{a} 比 {b} 多几？'),
    ]
    flat = []
    for g in ph:
        flat.extend(g)
    i = 0
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        a = rng.randint(lo + 1, minuend_max or hi)
        b = rng.randint(1, min(a, hi))
        r = a - b
        if r < 0:
            i += 1
            continue
        stem = flat[len(tg.questions) % len(flat)].format(a=a, b=b)
        tg.try_add(stem, r, numeric_distractors(r, extra=[a + b]),
               note='%d - %d = %d' % (a, b, r))
        i += 1


def compare_questions(tg, rng, lo, hi, phrasings=None):
    """比大小（四选项数值题）

    关键：把 4 个候选数字写进题干，使每题题干天然不同。
    否则「下面哪个数最大？」这种固定题干只能出 1 道，凑不满 30 题。
    """
    ph = [
        '在 {list} 这四个数中，最大的数是哪一个？',
        '在 {list} 这四个数中，最小的数是哪一个？',
        '{list} 这四个数中，第二大的数是多少？',
        '{list} 这四个数中，第二小的数是多少？',
        '把 {list} 四个数从大到小排，排第一的是哪个？',
        '把 {list} 四个数从小到大排，排第一的是哪个？',
        '{x} 和下列哪个数最接近？（{list}）',
        '{x} 和下列哪个数相差最多？（{list}）',
        '{list} 中，哪个数比 {x} 大？',
        '{list} 中，哪个数比 {x} 小？',
        '{list} 中，哪个数在 {x} 和 {y} 之间？',
        '{list} 中，哪个数最接近 {x}？',
    ]
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        idx = len(tg.questions) % len(ph)
        nums = set()
        guard = 0
        while len(nums) < 4 and guard < 200:
            nums.add(rng.randint(lo, hi))
            guard += 1
        if len(nums) < 4:
            break
        a, b, c, d = sorted(nums)          # a<b<c<d
        seq = [a, b, c, d]
        rng.shuffle(seq)
        liststr = '、'.join(str(v) for v in seq)

        if idx == 0:
            stem = ph[0].format(list=liststr); correct = d; note = '最大的是 %d' % d
        elif idx == 1:
            stem = ph[1].format(list=liststr); correct = a; note = '最小的是 %d' % a
        elif idx == 2:
            stem = ph[2].format(list=liststr); correct = c; note = '第二大的是 %d' % c
        elif idx == 3:
            stem = ph[3].format(list=liststr); correct = b; note = '第二小的是 %d' % b
        elif idx == 4:
            stem = ph[4].format(list=liststr); correct = d; note = '最大的是 %d' % d
        elif idx == 5:
            stem = ph[5].format(list=liststr); correct = a; note = '最小的是 %d' % a
        elif idx == 6:
            x = rng.randint(lo, hi)
            correct = min(nums, key=lambda v: abs(v - x))
            stem = ph[6].format(x=x, list=liststr); note = '与 %d 最接近的是 %d' % (x, correct)
        elif idx == 7:
            x = rng.randint(lo, hi)
            correct = max(nums, key=lambda v: abs(v - x))
            stem = ph[7].format(x=x, list=liststr); note = '与 %d 相差最多的是 %d' % (x, correct)
        elif idx == 8:
            x = a
            bigger = [v for v in nums if v > x]
            if not bigger:
                continue
            correct = min(bigger)
            stem = ph[8].format(list=liststr, x=x); note = '%d 比 %d 大' % (correct, x)
        elif idx == 9:
            x = d
            smaller = [v for v in nums if v < x]
            if not smaller:
                continue
            correct = max(smaller)
            stem = ph[9].format(list=liststr, x=x); note = '%d 比 %d 小' % (correct, x)
        elif idx == 10:
            x = rng.randint(lo, hi - 2)
            y = x + rng.randint(2, 4)
            inside = [v for v in nums if x < v < y]
            if not inside:
                continue
            correct = inside[0]
            stem = ph[10].format(list=liststr, x=x, y=y)
            note = '在 %d 和 %d 之间的是 %d' % (x, y, correct)
        else:
            x = rng.randint(lo, hi)
            correct = min(nums, key=lambda v: abs(v - x))
            stem = ph[11].format(list=liststr, x=x); note = '最接近 %d 的是 %d' % (x, correct)

        tg.try_add(stem, correct, [v for v in nums if v != correct],
                   note=note, skeleton=ph[idx])


def compare_mixed(tg, rng, lo, hi):
    """比大小 + 数数 + 排序 混合，用于需要 30 题的量"""
    from bank_common import numeric_distractors
    plan = ['cmp', 'count', 'order', 'cmp', 'cmp', 'count']
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        kind = plan[len(tg.questions) % len(plan)]
        if kind == 'cmp':
            before = len(tg.questions)
            compare_questions(tg, rng, lo, hi)
            if len(tg.questions) == before:
                break
        elif kind == 'count':
            count_questions(tg, rng, lo, hi)
        else:
            nums = set()
            while len(nums) < 4:
                nums.add(rng.randint(lo, hi))
            a, b, c, d = sorted(nums)
            correct = '%d < %d < %d < %d' % (a, b, c, d)
            tg.try_add('把 %d、%d、%d、%d 从小到大排列，正确的是哪一个？' % (d, b, a, c),
                       correct,
                       ['%d < %d < %d < %d' % (d, c, b, a),
                        '%d < %d < %d < %d' % (a, c, b, d),
                        '%d < %d < %d < %d' % (b, a, c, d)],
                       note='从小到大：%s' % correct)


def count_questions(tg, rng, lo, hi, phrasings=None):
    """数数：给出一组物体个数"""
    items = ['苹果', '梨', '桃子', '小鸟', '小鱼', '气球', '花朵', '星星', '铅笔', '积木']
    ph = phrasings or [
        '图中有 {n} 个{item}，用数字表示是几？',
        '数一数：{item}一共有几个？（共 {n} 个）',
        '{n} 个{item}，这个数写作什么？',
    ]
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        n = rng.randint(lo, hi)
        it = items[len(tg.questions) % len(items)]
        stem = ph[len(tg.questions) % len(ph)].format(n=n, item=it)
        cands = set()
        for d in (-1, 1, -2, 2, 10, -10):
            v = n + d
            if lo - 2 <= v <= hi + 10 and v >= 0:
                cands.add(v)
        tg.try_add(stem, n, sorted(cands), note='共 %d 个' % n)


def ordinal_questions(tg, rng, lo, hi):
    """第几：序数"""
    ph = [
        '一排有 {n} 个小朋友，从左数第 {k} 个是小红，小红左边有几人？',
        '排队时小明排第 {k} 位，他前面有几人？',
        '从前往后数，第 {k} 个是小刚，小刚后面还有 {n} 人。这一排共几人？',
        '第 {k} 名和第 {k2} 名之间有几人？',
        '把 {n} 个圆片排成一排，从左数第 {k} 个涂红色。涂色的圆片右边有几个？',
    ]
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        n = rng.randint(3, 10)
        k = rng.randint(1, n)
        k2 = rng.randint(k + 1, n) if k < n else n
        idx = len(tg.questions) % len(ph)
        if idx == 0:
            r = k - 1; stem = ph[0].format(n=n, k=k); note = '第 %d 个左边有 %d 人' % (k, r)
        elif idx == 1:
            r = k - 1; stem = ph[1].format(k=k); note = '前面有 %d 人' % r
        elif idx == 2:
            r = k + n; stem = ph[2].format(k=k, n=n); note = '共 %d 人' % r
        elif idx == 3:
            r = k2 - k - 1; stem = ph[3].format(k=k, k2=k2); note = '之间有 %d 人' % r
        else:
            r = n - k; stem = ph[4].format(n=n, k=k); note = '右边有 %d 个' % r
        tg.try_add(stem, r, numeric_distractors(r, extra=[k, n]),
               note=note)


def compose_questions(tg, rng, totals, phrasings=None):
    """分与合

    totals 是可用数域（如 [2,3,4,5]）。单个数的分解数量有限
    （5 只有 5 种分解 × 3 种问法 = 15 道，不够 30），
    因此教材层面的"5以内数的分与合"应覆盖 2~5 全部。
    """
    if isinstance(totals, int):
        totals = list(range(2, totals + 1))
    ph = phrasings or [
        '把 {t} 分成 {a} 和几？',
        '{t} 可以分成 {a} 和几？',
        '{t} 去掉 {a} 还剩几？',
        '{a} 和几合起来是 {t}？',
        '几和 {a} 合起来是 {t}？',
    ]
    # 穷举所有 (t, a, 问法) 组合后打乱，保证不重不漏
    combos = []
    for t in totals:
        for a in range(0, t + 1):
            for idx in range(len(ph)):
                combos.append((t, a, idx))
    rng.shuffle(combos)
    for t, a, idx in combos:
        if tg.full:
            break
        r = t - a
        stem = ph[idx].format(t=t, a=a)
        tg.try_add(stem, r, numeric_distractors(r, extra=[t + a, a, t]),
                   note='%d = %d + %d' % (t, a, r))
    if len(tg.questions) < tg.count:
        raise ValueError('%s 分与合可出题量不足（%d/%d），需要扩大数域' % (
            tg.topic_id, len(tg.questions), tg.count))


def add_sub_mixed(tg, rng, lo, hi, rounds=2, phrasings=None):
    """连加连减、加减混合"""
    ph = phrasings or [
        '{a} {op1} {b} {op2} {c} = ？',
        '算式 {a} {op1} {b} {op2} {c} 的得数是几？',
    ]
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        a = rng.randint(lo, hi)
        b = rng.randint(1, hi)
        c = rng.randint(1, hi)
        op1, op2 = rng.choice(['+', '-']), rng.choice(['+', '-'])
        cur = a
        ok = True
        for op, v in ((op1, b), (op2, c)):
            cur = cur + v if op == '+' else cur - v
            if cur < 0:
                ok = False
                break
        if not ok:
            continue
        stem = ph[len(tg.questions) % len(ph)].format(a=a, b=b, c=c, op1=op1, op2=op2)
        expr = '%d %s %d %s %d' % (a, op1, b, op2, c)
        tg.try_add(stem, cur, numeric_distractors(cur),
               note='%s = %d' % (expr, cur))


def place_value_questions(tg, rng, hi):
    """数的组成：几个十几个一"""
    ph = [
        '{n} 是由几个十和几个一组成的？',
        '{n} 里面有几个十和几个一？',
        '{t} 个十和 {o} 个一合起来是几？',
        '{n} 的十位上是几？',
        '{n} 的个位上是几？',
        '一个两位数，十位是 {t}，个位是 {o}，这个数是几？',
    ]
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        n = rng.randint(11, hi)
        t, o = divmod(n, 10)
        idx = len(tg.questions) % len(ph)
        if idx in (0, 1):
            r = '%d 个十和 %d 个一' % (t, o)
            tg.try_add(ph[idx].format(n=n), r,
                   ['%d 个十和 %d 个一' % (o, t), '%d 个十' % n, '%d 个一' % n, '%d 个十和 %d 个一' % (t + 1, o)],
                   note='%d = %d×10 + %d' % (n, t, o))
        elif idx == 2:
            r = t * 10 + o
            tg.try_add(ph[2].format(t=t, o=o), r, numeric_distractors(r, extra=[t + o]), note='%d' % r)
        elif idx == 3:
            tg.try_add(ph[3].format(n=n), t, [o, n, t + 1, t - 1 if t else 9], note='十位是 %d' % t)
        elif idx == 4:
            tg.try_add(ph[4].format(n=n), o, [t, n, o + 1 if o < 9 else 0, 10 - o], note='个位是 %d' % o)
        else:
            r = t * 10 + o
            tg.try_add(ph[5].format(t=t, o=o), r, numeric_distractors(r, extra=[t + o]), note='%d' % r)


def _concept_fill(tg, rng, table):
    """概念题：委托 bank_common.fill_from_table（容量不足会报错，不死循环）"""
    from bank_common import fill_from_table
    fill_from_table(tg, rng, table)


def shape_questions(tg, rng, kind='solid'):
    """图形认识"""
    if kind == 'solid':
        table = [
            ('哪个物体能滚动，但不能堆叠？', '球', ['正方体', '长方体', '圆柱', '圆锥', '三角形']),
            ('哪个物体有 6 个平平的面？', '正方体', ['球', '圆柱', '圆锥', '三角形', '圆']),
            ('哪个物体上下两个面是圆，能滚动也能立住？', '圆柱', ['球', '正方体', '长方体', '圆锥', '圆']),
            ('哪个物体所有面都是正方形？', '正方体', ['长方体', '球', '圆柱', '圆锥', '长方形']),
            ('哪个物体无论怎么放都能滚动？', '球', ['正方体', '长方体', '圆柱', '圆锥', '三角形']),
            ('长方体有几个面？', '6 个', ['4 个', '5 个', '8 个', '3 个', '12 个']),
            ('正方体有几个面？', '6 个', ['4 个', '8 个', '12 个', '5 个', '3 个']),
            ('正方体有几条棱？', '12 条', ['6 条', '8 条', '4 条', '10 条', '16 条']),
            ('下面哪个不是立体图形？', '正方形', ['正方体', '球', '圆柱', '长方体', '圆锥']),
            ('下面哪个是立体图形？', '正方体', ['正方形', '三角形', '圆', '长方形', '五边形']),
            ('球有几个平平的面？', '0 个', ['1 个', '2 个', '6 个', '4 个', '3 个']),
            ('圆柱有几个平平的圆面？', '2 个', ['1 个', '3 个', '0 个', '4 个', '6 个']),
            ('把球放在斜面上，它会怎么样？', '滚下来', ['停住不动', '弹起来', '碎掉', '立起来']),
            ('哪个物体最容易堆叠？', '正方体', ['球', '圆柱（横放）', '圆锥', '椭圆']),
            ('易拉罐的形状最接近哪个立体图形？', '圆柱', ['球', '正方体', '长方体', '圆锥']),
            ('皮球的形状是哪个立体图形？', '球', ['圆柱', '正方体', '长方体', '圆锥']),
            ('魔方的形状是哪个立体图形？', '正方体', ['长方体', '球', '圆柱', '圆锥']),
            ('两个完全一样的正方体可以拼成什么？', '长方体', ['正方体', '球', '圆柱', '圆锥']),
            ('下面哪种物体不能滚动？', '正方体', ['球', '圆柱', '圆锥', '椭圆']),
            ('长方体有几个顶点？', '8 个', ['6 个', '4 个', '12 个', '10 个']),
            ('正方体有几条棱长度相等？', '12 条', ['6 条', '4 条', '8 条', '3 条']),
            ('粉笔盒的形状最接近哪个立体图形？', '长方体', ['球', '圆柱', '圆锥', '正方形']),
            ('下面哪个物体的面都是平的？', '正方体', ['球', '圆柱（侧面）', '圆锥（侧面）', '椭圆']),
            ('一个正方体从上面看，看到的是什么形状？', '正方形', ['圆', '三角形', '长方形']),
            ('一个球从任何方向看，看到的都是什么形状？', '圆', ['正方形', '三角形', '长方形']),
            ('一个圆柱从上面看，看到的是什么形状？', '圆', ['正方形', '三角形', '长方形']),
            ('一个圆柱从正面看，看到的是什么形状？', '长方形', ['圆', '三角形', '正方形']),
        ]
    else:
        table = [
            ('下面哪个图形有 3 条边？', '三角形', ['正方形', '长方形', '圆', '五边形', '梯形']),
            ('下面哪个图形没有角？', '圆', ['三角形', '正方形', '长方形', '五边形', '梯形']),
            ('正方形有几条边？', '4 条', ['3 条', '5 条', '6 条', '2 条', '8 条']),
            ('长方形有几条边？', '4 条', ['3 条', '5 条', '6 条', '2 条', '8 条']),
            ('下面哪个图形 4 条边都一样长？', '正方形', ['长方形', '三角形', '圆', '梯形', '五边形']),
            ('把正方形对折一次，可能得到什么图形？', '长方形', ['圆', '三角形', '梯形', '五边形']),
            ('两个完全一样的三角形可以拼成什么？', '正方形或长方形', ['圆', '五边形', '六边形', '椭圆']),
            ('下面哪个是平面图形？', '三角形', ['正方体', '球', '圆柱', '长方体', '圆锥']),
            ('三角形有几个角？', '3 个', ['4 个', '2 个', '5 个', '6 个']),
            ('圆有几条边？', '0 条', ['1 条', '2 条', '4 条', '3 条']),
            ('下面哪个图形能密铺（不留缝隙地铺满）？', '正方形', ['圆', '五边形', '椭圆', '圆形']),
            ('黑板面的形状最接近哪个图形？', '长方形', ['三角形', '圆', '正方形', '梯形']),
            ('车轮的形状是什么？', '圆', ['正方形', '三角形', '长方形', '五边形']),
            ('红领巾的形状最接近哪个图形？', '三角形', ['圆', '正方形', '长方形', '梯形']),
            ('正方形的 4 个角都是什么角？', '直角', ['锐角', '钝角', '平角']),
            ('用 4 根一样长的小棒可以摆成什么？', '正方形', ['长方形', '三角形', '圆', '梯形']),
            ('下面哪个图形有 4 个角？', '长方形', ['三角形', '圆', '五边形', '六边形']),
            ('两个完全一样的正方形可以拼成什么？', '长方形', ['正方形', '三角形', '圆', '梯形']),
            ('把圆形对折再对折，折痕相交于一点，这个点是？', '圆心', ['顶点', '角', '边']),
            ('下面哪个图形边最多？', '五边形', ['三角形', '正方形', '长方形', '圆']),
            ('下面哪个图形边最少？', '三角形', ['正方形', '长方形', '五边形', '六边形']),
            ('长方形的对边怎么样？', '一样长', ['不一样长', '都相等', '互相垂直']),
            ('七巧板由几块图形组成？', '7 块', ['5 块', '6 块', '8 块', '9 块']),
            ('七巧板里有几个三角形？', '5 个', ['3 个', '4 个', '6 个', '7 个']),
            ('用两个完全一样的直角三角形可以拼成什么？', '长方形', ['圆', '五边形', '椭圆']),
            ('一个正方形从中间剪开，可以得到两个什么？', '长方形', ['圆', '三角形', '梯形']),
            ('下面哪个图形不是四边形？', '三角形', ['正方形', '长方形', '梯形', '平行四边形']),
            ('钟面的形状是什么？', '圆', ['正方形', '长方形', '三角形', '五边形']),
        ]
    _concept_fill(tg, rng, table)


def money_questions(tg, rng):
    """人民币"""
    ph = [
        '1 元可以换几个 1 角？',
        '1 角可以换几个 1 分？',
        '1 元 = （ ）角',
        '10 角 = （ ）元',
        '{a} 元 {b} 角一共是多少角？',
        '{n} 角等于几元几角？',
        '买一支铅笔 {p} 角，付 1 元，应找回几角？',
        '一本本子 {p} 元，买 2 本要多少元？',
    ]
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        idx = len(tg.questions) % len(ph)
        if idx == 0:
            tg.try_add(ph[0], 10, [5, 100, 20, 50, 2], note='1 元 = 10 角')
        elif idx == 1:
            tg.try_add(ph[1], 10, [5, 100, 20, 50, 2], note='1 角 = 10 分')
        elif idx == 2:
            tg.try_add(ph[2], 10, [100, 5, 20, 50, 2], note='1 元 = 10 角')
        elif idx == 3:
            tg.try_add(ph[3], 1, [10, 100, 5, 2, 20], note='10 角 = 1 元')
        elif idx == 4:
            a, b = rng.randint(1, 9), rng.randint(1, 9)
            r = a * 10 + b
            tg.try_add(ph[4].format(a=a, b=b), r, numeric_distractors(r, extra=[a + b]),
                   note='%d 元 %d 角 = %d 角' % (a, b, r))
        elif idx == 5:
            n = rng.choice([15, 23, 38, 46, 52, 67, 74, 89, 96, 30, 40])
            y, j = divmod(n, 10)
            r = '%d 元 %d 角' % (y, j)
            tg.try_add(ph[5].format(n=n), r,
                   ['%d 元 %d 角' % (j, y), '%d 元' % n, '%d 角' % y, '%d 元 %d 角' % (y + 1, j)],
                   note='%d 角 = %d 元 %d 角' % (n, y, j))
        elif idx == 6:
            p = rng.randint(2, 9)
            r = 10 - p
            tg.try_add(ph[6].format(p=p), r, numeric_distractors(r, extra=[10 + p, p]),
                   note='10 - %d = %d 角' % (p, r))
        else:
            p = rng.randint(2, 9)
            r = p * 2
            tg.try_add(ph[7].format(p=p), r, numeric_distractors(r, extra=[p]),
                   note='%d × 2 = %d 元' % (p, r))


def word_problem_add_sub(tg, rng, hi, mode='add'):
    """应用题：加法或减法"""
    names = ['小明', '小红', '小刚', '小丽', '小华', '小强']
    things = ['苹果', '铅笔', '本子', '糖果', '贴纸', '书']
    i = 0
    for _attempt in range(TRY_LIMIT):
        if tg.full:
            break
        n1 = rng.randint(1, hi)
        n2 = rng.randint(1, hi)
        name = names[i % len(names)]
        thing = things[i % len(things)]
        if mode == 'add':
            r = n1 + n2
            forms = [
                '%s有 %d 个%s，妈妈又买了 %d 个，现在一共有多少个？' % (name, n1, thing, n2),
                '篮子里有 %d 个%s，又放进 %d 个，一共有几个？' % (n1, thing, n2),
                '第一组做了 %d 朵花，第二组做了 %d 朵，两组一共做了多少朵？' % (n1, n2),
            ]
            note = '%d + %d = %d' % (n1, n2, r)
        else:
            if n1 < n2:
                n1, n2 = n2, n1
            r = n1 - n2
            forms = [
                '%s有 %d 个%s，用掉了 %d 个，还剩几个？' % (name, n1, thing, n2),
                '树上有 %d 只鸟，飞走了 %d 只，还剩几只？' % (n1, n2),
                '书架上有 %d 本书，借走 %d 本，还剩多少本？' % (n1, n2),
            ]
            note = '%d - %d = %d' % (n1, n2, r)
        stem = forms[i % len(forms)]
        tg.try_add(stem, r, numeric_distractors(r, extra=[n1 + n2]),
               note=note, skeleton=forms[i % len(forms)])
        i += 1
