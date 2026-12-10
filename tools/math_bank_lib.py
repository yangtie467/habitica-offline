#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
数学题库 · 通用题型库（2-6 年级共用）
=====================================
所有答案由 Python 计算。每个函数只在题数不足时补充，容量够就停。

约定
----
· 数值答案一律用 int / Decimal 计算后再转字符串，避免手写错误。
· 干扰项优先取"常见错误"：进位忘加、退位忘减、单位进率错、运算顺序错。
"""
import math
from fractions import Fraction

from bank_common import numeric_distractors


# ---------------------------------------------------------------- 表内乘除

def times_table(tg, rng, factors, products=None):
    """表内乘法 / 除法：factors 为参与的口诀范围"""
    combos = []
    for a in factors:
        for b in range(1, 10):
            combos.append((a, b))
    rng.shuffle(combos)
    for a, b in combos:
        if tg.full:
            break
        p = a * b
        i = len(tg.questions) % 3
        if i == 0:
            tg.try_add('%d × %d = ？' % (a, b), p,
                       numeric_distractors(p, extra=[a + b, p - a]), note='%d × %d = %d' % (a, b, p))
        elif i == 1:
            tg.try_add('%d 个 %d 相加，和是多少？' % (b, a), p,
                       numeric_distractors(p, extra=[a + b]), note='%d × %d = %d' % (a, b, p))
        else:
            tg.try_add('%d ÷ %d = ？' % (p, a), b,
                       numeric_distractors(b, extra=[p - a, a]), note='%d ÷ %d = %d' % (p, a, b))


def divide_with_remainder(tg, rng, max_divisor=9, max_quotient=9):
    """有余数的除法"""
    combos = []
    for d in range(2, max_divisor + 1):
        for q in range(1, max_quotient + 1):
            for r in range(1, d):
                combos.append((d, q, r))
    rng.shuffle(combos)
    for d, q, r in combos:
        if tg.full:
            break
        n = d * q + r
        i = len(tg.questions) % 2
        if i == 0:
            tg.try_add('%d ÷ %d = ？……？' % (n, d), '%d……%d' % (q, r),
                       ['%d……%d' % (q, r + 1), '%d……%d' % (q + 1, r), '%d……%d' % (q - 1, r) if q > 1 else '%d……%d' % (q, d - 1), '%d……%d' % (q, 0)],
                       note='%d ÷ %d = %d……%d' % (n, d, q, r))
        else:
            tg.try_add('%d 里面最多有几个 %d？还剩几？' % (n, d), '%d 个，剩 %d' % (q, r),
                       ['%d 个，剩 %d' % (q + 1, r), '%d 个，剩 %d' % (q, r + 1), '%d 个，剩 0' % q],
                       note='%d = %d × %d + %d' % (n, d, q, r))


# ---------------------------------------------------------------- 大数加减乘除

def big_add(tg, rng, lo, hi):
    for _ in range(600):
        if tg.full:
            break
        a, b = rng.randint(lo, hi), rng.randint(lo, hi)
        r = a + b
        tg.try_add('%d + %d = ？' % (a, b), r,
                   numeric_distractors(r, extra=[abs(a - b), r + 10, r - 10]),
                   note='%d + %d = %d' % (a, b, r))


def big_sub(tg, rng, lo, hi):
    for _ in range(600):
        if tg.full:
            break
        a = rng.randint(lo, hi)
        b = rng.randint(lo, a - 1)
        r = a - b
        tg.try_add('%d - %d = ？' % (a, b), r,
                   numeric_distractors(r, extra=[a + b, r + 10]), note='%d - %d = %d' % (a, b, r))


def multi_digit_mul(tg, rng, a_lo, a_hi, b_lo, b_hi):
    for _ in range(600):
        if tg.full:
            break
        a, b = rng.randint(a_lo, a_hi), rng.randint(b_lo, b_hi)
        r = a * b
        tg.try_add('%d × %d = ？' % (a, b), r,
                   numeric_distractors(r, extra=[a + b, a * (b + 1), a * b // 10 if b >= 10 else a]),
                   note='%d × %d = %d' % (a, b, r))


def multi_digit_div(tg, rng, divisor_lo, divisor_hi, quotient_lo, quotient_hi):
    for _ in range(700):
        if tg.full:
            break
        d = rng.randint(divisor_lo, divisor_hi)
        q = rng.randint(quotient_lo, quotient_hi)
        n = d * q
        tg.try_add('%d ÷ %d = ？' % (n, d), q,
                   numeric_distractors(q, extra=[n - d, d]), note='%d ÷ %d = %d' % (n, d, q))


# ---------------------------------------------------------------- 运算顺序

def order_of_operations(tg, rng, maxv=20):
    """同级 / 两级 / 带小括号的混合运算"""
    shapes = [
        ('{a} {op1} {b} {op2} {c}', 'plain'),
        ('{a} {op1} {b} {op2} {c}', 'plain'),
        ('({a} {op1} {b}) {op2} {c}', 'paren'),
        ('{a} {op1} ({b} {op2} {c})', 'paren2'),
    ]
    for _ in range(900):
        if tg.full:
            break
        a, b, c = rng.randint(1, maxv), rng.randint(1, maxv), rng.randint(1, maxv)
        op1, op2 = rng.choice(['+', '-']), rng.choice(['×', '+', '-'])
        tpl, kind = shapes[len(tg.questions) % len(shapes)]
        expr = tpl.format(a=a, b=b, c=c, op1=op1, op2=op2)
        try:
            val = eval(expr)
        except Exception:
            continue
        if val < 0 or val > 999 or not float(val).is_integer():
            continue
        val = int(val)
        tg.try_add('%s = ？' % expr, val,
                   numeric_distractors(val, extra=[a + b + c, a * b + c]),
                   note='%s = %d' % (expr, val))


# ---------------------------------------------------------------- 单位换算

def unit_convert(tg, rng, table):
    """table: [(单位对, 进率, 例句模板), ...]"""
    for _ in range(900):
        if tg.full:
            break
        big, small, rate = rng.choice(table)
        i = len(tg.questions) % 2
        if i == 0:
            n = rng.randint(1, 9)
            tg.try_add('%d %s = （ ）%s' % (n, big, small), n * rate,
                       numeric_distractors(n * rate, extra=[n + rate, n * 10, n]),
                       note='1 %s = %d %s' % (big, rate, small))
        else:
            n = rng.randint(1, 9) * rate
            tg.try_add('%d %s = （ ）%s' % (n, small, big), n // rate,
                       numeric_distractors(n // rate, extra=[n, n // rate + 1, n // 10]),
                       note='%d %s = %d %s' % (n, small, n // rate, big))


# ---------------------------------------------------------------- 周长面积

def perimeter_rect(tg, rng, maxv=20):
    for _ in range(500):
        if tg.full:
            break
        w, h = rng.randint(1, maxv), rng.randint(1, maxv)
        p = 2 * (w + h)
        i = len(tg.questions) % 2
        if i == 0:
            tg.try_add('长 %d 厘米、宽 %d 厘米的长方形，周长是多少厘米？' % (w, h), p,
                       numeric_distractors(p, extra=[w * h, w + h]), note='(%d+%d)×2 = %d' % (w, h, p))
        else:
            tg.try_add('边长 %d 厘米的正方形，周长是多少厘米？' % w, 4 * w,
                       numeric_distractors(4 * w, extra=[w * w, 2 * w]), note='%d×4 = %d' % (w, 4 * w))


def area_rect(tg, rng, maxv=20):
    for _ in range(500):
        if tg.full:
            break
        w, h = rng.randint(1, maxv), rng.randint(1, maxv)
        i = len(tg.questions) % 2
        if i == 0:
            tg.try_add('长 %d 米、宽 %d 米的长方形，面积是多少平方米？' % (w, h), w * h,
                       numeric_distractors(w * h, extra=[2 * (w + h), w + h]), note='%d×%d = %d' % (w, h, w * h))
        else:
            tg.try_add('边长 %d 分米的正方形，面积是多少平方分米？' % w, w * w,
                       numeric_distractors(w * w, extra=[4 * w, w * 2]), note='%d×%d = %d' % (w, w, w * w))


# ---------------------------------------------------------------- 分数小数

def fraction_add_sub(tg, rng, same_denom=True, denoms=(3, 4, 5, 6, 8, 10)):
    for _ in range(700):
        if tg.full:
            break
        d = rng.choice(denoms)
        a = rng.randint(1, d - 1)
        b = rng.randint(1, d - 1)
        op = rng.choice(['+', '-'])
        if op == '+':
            num = a + b
            if num > d:
                continue
            f = Fraction(num, d)
        else:
            num = a - b
            if num <= 0:
                continue
            f = Fraction(num, d)
        r = str(f) if f.denominator != 1 else str(f.numerator)
        # 干扰项：分子分母同时改错，且必须与正确答案不同
        wrongs = ['%d/%d' % (num + 1, d), '%d/%d' % (num, d + 1),
                  '%d/%d' % (num + 2, d), '%d/%d' % (num + 1, d + 1),
                  '%d/%d' % (max(1, num - 1), d)]
        tg.try_add('%d/%d %s %d/%d = ？' % (a, d, op, b, d), r, wrongs,
                   note='%d/%d %s %d/%d = %s' % (a, d, op, b, d, r))


def decimal_ops(tg, rng, places=1):
    scale = 10 ** places
    for _ in range(700):
        if tg.full:
            break
        a = rng.randint(1, 99 * scale) / scale
        b = rng.randint(1, 99 * scale) / scale
        op = rng.choice(['+', '-'])
        if op == '-':
            if a < b:
                a, b = b, a
            r = round(a - b, places)
        else:
            r = round(a + b, places)
        rs = ('%.' + str(places) + 'f') % r
        tg.try_add('%s %s %s = ？' % (('%.*f' % (places, a)), op, ('%.*f' % (places, b))), rs,
                   ['%.*f' % (places, r + 0.1), '%.*f' % (places, max(0, r - 0.1)), '%.*f' % (places, r * 10)],
                   note='%s %s %s = %s' % (('%.*f' % (places, a)), op, ('%.*f' % (places, b)), rs))


# ---------------------------------------------------------------- 时间 角度

def time_questions(tg, rng):
    facts = [
        ('1 时 = （ ）分', '60 分', ['100 分', '30 分', '24 分', '12 分']),
        ('1 分 = （ ）秒', '60 秒', ['100 秒', '30 秒', '24 秒', '12 秒']),
        ('1 天 = （ ）时', '24 时', ['12 时', '60 时', '30 时', '48 时']),
        ('1 时 = （ ）秒', '3600 秒', ['60 秒', '600 秒', '100 秒', '360 秒']),
        ('半小时 = （ ）分', '30 分', ['60 分', '15 分', '45 分', '20 分']),
        ('一刻钟 = （ ）分', '15 分', ['30 分', '60 分', '10 分', '45 分']),
        ('一年有（ ）个月', '12 个', ['10 个', '24 个', '6 个', '365 个']),
        ('一年有（ ）个季度', '4 个', ['3 个', '6 个', '12 个', '2 个']),
        ('大月有（ ）天', '31 天', ['30 天', '28 天', '29 天', '32 天']),
        ('小月有（ ）天', '30 天', ['31 天', '28 天', '29 天', '32 天']),
        ('平年二月有（ ）天', '28 天', ['29 天', '30 天', '31 天', '27 天']),
        ('闰年二月有（ ）天', '29 天', ['28 天', '30 天', '31 天', '27 天']),
        ('平年全年有（ ）天', '365 天', ['366 天', '364 天', '360 天', '370 天']),
        ('闰年全年有（ ）天', '366 天', ['365 天', '364 天', '360 天', '370 天']),
        ('钟面上一共有（ ）个大格', '12 个', ['10 个', '60 个', '24 个', '6 个']),
        ('钟面上一共有（ ）个小格', '60 个', ['12 个', '24 个', '30 个', '100 个']),
        ('分针走 1 大格是（ ）分', '5 分', ['1 分', '10 分', '12 分', '60 分']),
        ('时针走 1 大格是（ ）时', '1 时', ['5 时', '12 时', '60 时', '30 时']),
    ]
    from bank_common import fill_from_table
    fill_from_table(tg, rng, facts)


def angle_questions(tg, rng):
    facts = [
        ('直角是多少度？', '90°', ['180°', '45°', '60°', '360°']),
        ('平角是多少度？', '180°', ['90°', '360°', '270°', '45°']),
        ('周角是多少度？', '360°', ['180°', '90°', '270°', '120°']),
        ('锐角比直角大还是小？', '小', ['大', '一样大', '无法比较']),
        ('钝角比直角大还是小？', '大', ['小', '一样大', '无法比较']),
        ('三角尺上最大的角是什么角？', '直角', ['锐角', '钝角', '平角']),
        ('1 直角 = （ ）度', '90 度', ['180 度', '45 度', '360 度', '60 度']),
        ('1 平角 = （ ）个直角', '2 个', ['1 个', '3 个', '4 个', '半 个']),
        ('1 周角 = （ ）个平角', '2 个', ['1 个', '3 个', '4 个', '半 个']),
        ('一个角的两条边越长，这个角的大小会怎样？', '不变', ['变大', '变小', '先大后小']),
        ('量角时，量角器的中心要对准角的什么？', '顶点', ['一条边', '另一条边', '中间']),
        ('大于 90° 小于 180° 的角叫什么角？', '钝角', ['锐角', '直角', '平角']),
    ]
    from bank_common import fill_from_table
    fill_from_table(tg, rng, facts)


# ---------------------------------------------------------------- 分类 统计

def classify_questions(tg, rng):
    facts = [
        ('把下列物品按"能不能吃"分类，苹果应该分到哪一类？', '能吃', ['不能吃', '两类都行', '无法分类']),
        ('把图形按"有没有角"分类，圆应该分到哪一类？', '没有角', ['有角', '两类都行', '无法分类']),
        ('按颜色分类时，红色和蓝色应该放在一起吗？', '不应该', ['应该', '随便', '无法判断']),
        ('分类时，同一组的物品应该有什么特点？', '有相同的特点', ['完全不同', '大小一样', '颜色一样']),
        ('把全班同学按性别分类，可以分成几类？', '2 类', ['1 类', '3 类', '4 类']),
        ('按"几位数"给 12、345、6 分类，可以分成几类？', '3 类', ['1 类', '2 类', '4 类']),
        ('同一批物品，分类标准不同，分出的结果会怎样？', '可能不同', ['一定相同', '一定不同', '没有关系']),
        ('把 1、2、3、4、5 按"单数双数"分类，单数有几个？', '3 个', ['2 个', '4 个', '5 个']),
        ('统计班里喜欢苹果和香蕉的人数，应该用什么方法？', '分类数一数', ['估计一下', '猜一猜', '不用统计']),
        ('下面哪种说法是正确的？', '分类要有统一的标准', ['随便分就行', '分类不需要标准', '一个人一个标准']),
    ]
    from bank_common import fill_from_table
    fill_from_table(tg, rng, facts)


def statistics_questions(tg, rng):
    facts = [
        ('条形统计图能清楚地看出什么？', '数量的多少', ['变化趋势', '比例关系', '具体原因']),
        ('折线统计图能清楚地看出什么？', '数量的变化趋势', ['数量的多少', '比例关系', '具体原因']),
        ('要统计全班同学最喜欢的水果，最好用什么？', '条形统计图', ['折线统计图', '扇形统计图', '表格']),
        ('要统计一周气温的变化，最好用什么？', '折线统计图', ['条形统计图', '扇形统计图', '表格']),
        ('平均数能反映一组数据的什么？', '一般水平', ['最大值', '最小值', '总数量']),
        ('求平均数的方法是什么？', '总数 ÷ 份数', ['最大数 - 最小数', '总数 × 份数', '最大数 + 最小数']),
        ('一组数据中，平均数一定比最大的数小吗？', '一定小', ['一定大', '可能大', '一样大']),
        ('扇形统计图能清楚地看出什么？', '各部分占总数的百分比', ['数量的多少', '变化趋势', '具体数值']),
        ('统计表相比统计图，优点是？', '数据更精确', ['更直观', '更好看', '更省地方']),
        ('收集数据最常用的方法是什么？', '调查、测量、实验', ['猜一猜', '查字典', '问老师']),
    ]
    from bank_common import fill_from_table
    fill_from_table(tg, rng, facts)
