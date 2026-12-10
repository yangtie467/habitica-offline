#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
数学题库 · 2-6 年级专用题型
===========================
`math_grade_456.py` 里引用到的具体出题函数都在这里实现。
答案一律由程序计算，或取自明确的知识事实表。
"""
from fractions import Fraction
from math import gcd, pi

from bank_common import fill_from_table, numeric_distractors


# ---------------------------------------------------------------- 方向 位置

def _direction(tg, rng):
    facts = [
        ('早晨面向太阳，你的前面是哪个方向？', '东', ['西', '南', '北']),
        ('早晨面向太阳，你的后面是哪个方向？', '西', ['东', '南', '北']),
        ('早晨面向太阳，你的左手边是哪个方向？', '北', ['南', '东', '西']),
        ('早晨面向太阳，你的右手边是哪个方向？', '南', ['北', '东', '西']),
        ('面向北时，你的左边是哪个方向？', '西', ['东', '南', '北']),
        ('面向南时，你的左边是哪个方向？', '东', ['西', '南', '北']),
        ('地图上通常"上北下南"，那么左边是哪个方向？', '西', ['东', '南', '北']),
        ('地图上通常"上北下南"，那么右边是哪个方向？', '东', ['西', '南', '北']),
        ('与东相对的方向是？', '西', ['南', '北', '东南']),
        ('与北相对的方向是？', '南', ['东', '西', '东北']),
        ('东北方向在东和哪个方向之间？', '北', ['南', '西', '东']),
        ('小明家在学校的东面，学校在小明家的哪个方向？', '西面', ['东面', '南面', '北面']),
    ]
    fill_from_table(tg, rng, facts)


def _position(tg, rng):
    facts = [
        ('用数对表示位置时，先写什么？', '列', ['行', '角度', '距离']),
        ('数对 (3, 5) 中，3 表示什么？', '第 3 列', ['第 3 行', '第 5 列', '第 5 行']),
        ('数对 (3, 5) 中，5 表示什么？', '第 5 行', ['第 3 列', '第 3 行', '第 5 列']),
        ('确定一个点的位置，通常需要几个数据？', '2 个', ['1 个', '3 个', '4 个']),
        ('用方向和距离确定位置时，需要知道哪两样？', '方向和距离', ['颜色和大小', '行和列', '长和宽']),
        ('描述方向时，通常以什么为基准？', '观测点', ['任意点', '地图中心', '目标点']),
        ('北偏东 30° 表示什么？', '从北向东偏 30°', ['从东向北偏 30°', '正东方向', '正北方向']),
        ('比例尺 1:1000 表示图上 1 厘米相当于实际多少厘米？', '1000 厘米', ['100 厘米', '10 厘米', '10000 厘米']),
    ]
    fill_from_table(tg, rng, facts)


# ---------------------------------------------------------------- 线段 图形

def _segment(tg, rng):
    facts = [
        ('线段有几个端点？', '2 个', ['1 个', '0 个', '3 个', '无数个']),
        ('可以量出长度的是？', '线段', ['直线', '射线', '曲线', '折线']),
        ('线段有什么特点？', '有两个端点，可以量长度', ['没有端点', '只有一个端点', '不能量长度', '是弯曲的']),
        ('用直尺量线段时，一般从刻度几开始？', '0', ['1', '2', '任意刻度', '末尾刻度']),
        ('两点之间，什么最短？', '线段', ['直线', '射线', '曲线', '折线']),
        ('画一条 5 厘米长的线段，要从刻度 0 画到刻度几？', '5', ['4', '6', '10', '0']),
        ('量比较短的物体，一般用什么单位？', '厘米', ['米', '千米', '分米', '毫米']),
        ('量比较长的物体，一般用什么单位？', '米', ['厘米', '毫米', '克', '千克']),
    ]
    fill_from_table(tg, rng, facts)


def _line_ray(tg, rng):
    facts = [
        ('直线有几个端点？', '0 个', ['1 个', '2 个', '无数个']),
        ('射线有几个端点？', '1 个', ['0 个', '2 个', '无数个']),
        ('线段有几个端点？', '2 个', ['0 个', '1 个', '无数个']),
        ('可以无限延伸的是？', '直线和射线', ['线段', '只有直线', '只有射线']),
        ('两点之间可以画几条线段？', '1 条', ['2 条', '0 条', '无数条']),
        ('过一点可以画几条直线？', '无数条', ['1 条', '2 条', '0 条']),
        ('过两点可以画几条直线？', '1 条', ['2 条', '无数条', '0 条']),
        ('射线有几个端点？从端点向一边无限延伸？', '1 个端点，向一边无限延伸', ['2 个端点', '0 个端点', '向两边无限延伸']),
        ('线段、射线、直线中，长度最短的是？', '线段（长度确定）', ['射线', '直线', '一样']),
        ('比直角小又比 0° 大的角叫什么？', '锐角', ['钝角', '平角', '周角']),
    ]
    fill_from_table(tg, rng, facts)


def _polygon(tg, rng):
    facts = [
        ('由几条线段围成的图形叫三角形？', '3 条', ['2 条', '4 条', '5 条']),
        ('由 4 条线段围成的封闭图形叫什么？', '四边形', ['三角形', '五边形', '圆']),
        ('五边形有几条边？', '5 条', ['4 条', '6 条', '3 条']),
        ('多边形有几条边就有几个角，对吗？', '对', ['不对', '不一定', '只适用于三角形']),
        ('把长方形对折一次可能得到什么？', '长方形', ['圆', '五边形', '三角形']),
        ('三角形有几条边？', '3 条', ['4 条', '5 条', '2 条']),
        ('四边形有几个角？', '4 个', ['3 个', '5 个', '6 个']),
        ('六边形有几条边？', '6 条', ['5 条', '7 条', '4 条']),
    ]
    fill_from_table(tg, rng, facts)


def _quadrilateral(tg, rng):
    facts = [
        ('两组对边分别平行的四边形叫什么？', '平行四边形', ['梯形', '长方形', '三角形']),
        ('只有一组对边平行的四边形叫什么？', '梯形', ['平行四边形', '长方形', '正方形']),
        ('四条边都相等、四个角都是直角的四边形是？', '正方形', ['长方形', '平行四边形', '梯形']),
        ('对边相等、四个角都是直角的四边形是？', '长方形', ['正方形', '平行四边形', '梯形']),
        ('正方形是特殊的长方形吗？', '是', ['不是', '不一定', '长方形是特殊的正方形']),
        ('平行四边形容易变形，这说明它具有什么特性？', '不稳定性', ['稳定性', '对称性', '旋转性']),
        ('平行四边形有几组对边分别平行？', '2 组', ['1 组', '3 组', '4 组']),
        ('梯形有几组对边平行？', '1 组', ['2 组', '0 组', '3 组']),
        ('等腰梯形有什么特点？', '两腰相等', ['两底相等', '四边相等', '四个角都是直角']),
        ('平行四边形的高有几条？', '无数条', ['1 条', '2 条', '3 条']),
        ('从平行四边形一条边上的一点到对边引一条垂线，这条垂线叫什么？', '高', ['底', '对角线', '中线']),
        ('长方形有几条对称轴？', '2 条', ['1 条', '4 条', '无数条']),
        ('正方形有几条对称轴？', '4 条', ['2 条', '1 条', '无数条']),
        ('平行四边形是轴对称图形吗？', '一般不是', ['是', '一定是', '无法判断']),
    ]
    fill_from_table(tg, rng, facts)


def _parallel_perp(tg, rng):
    facts = [
        ('同一平面内不相交的两条直线叫什么？', '平行线', ['垂线', '相交线', '射线']),
        ('两条直线相交成直角，这两条直线叫什么关系？', '互相垂直', ['互相平行', '互相重合', '没有关系']),
        ('两条平行线之间的距离怎样？', '处处相等', ['不相等', '逐渐变大', '逐渐变小']),
        ('从直线外一点到这条直线所画的线段中，什么最短？', '垂直线段', ['斜线段', '平行线段', '任意线段']),
        ('过直线外一点，可以画几条已知直线的平行线？', '1 条', ['2 条', '0 条', '无数条']),
        ('过直线外一点，可以画几条已知直线的垂线？', '1 条', ['2 条', '0 条', '无数条']),
        ('平行用哪个符号表示？', '∥', ['⊥', '∠', '≌']),
        ('垂直用哪个符号表示？', '⊥', ['∥', '∠', '≌']),
        ('点到直线的距离指什么？', '垂直线段的长度', ['任意线段的长', '两点间的距离', '平行线间的距离']),
        ('长方形相邻的两条边是什么关系？', '互相垂直', ['互相平行', '重合', '没有关系']),
        ('长方形相对的两条边是什么关系？', '互相平行', ['互相垂直', '重合', '没有关系']),
    ]
    fill_from_table(tg, rng, facts)


# ---------------------------------------------------------------- 三角形

def _triangle(tg, rng):
    facts = [
        ('三角形按角分类，可以分为哪几类？', '锐角三角形、直角三角形、钝角三角形', ['等边三角形、等腰三角形', '大三角形、小三角形', '正三角形、斜三角形']),
        ('三角形按边分类，可以分为哪几类？', '不等边三角形、等腰三角形、等边三角形', ['锐角、直角、钝角三角形', '大三角形、小三角形', '正三角形、斜三角形']),
        ('等边三角形的三条边有什么关系？', '三条边都相等', ['两条边相等', '都不相等', '两两垂直']),
        ('等边三角形的三个角各是多少度？', '60°', ['90°', '45°', '30°']),
        ('等腰三角形有几条边相等？', '2 条', ['3 条', '0 条', '1 条']),
        ('三角形具有什么特性？', '稳定性', ['不稳定性', '对称性', '旋转性']),
        ('任意三角形的内角和是多少度？', '180°', ['90°', '360°', '270°']),
        ('三角形任意两边的和与第三边相比怎样？', '大于第三边', ['小于第三边', '等于第三边', '没有关系']),
        ('一个三角形最多有几个直角？', '1 个', ['2 个', '3 个', '0 个']),
        ('一个三角形最多有几个钝角？', '1 个', ['2 个', '3 个', '0 个']),
        ('三角形有几条高？', '3 条', ['1 条', '2 条', '无数条']),
        ('直角三角形中，最大的角是多少度？', '90°', ['60°', '45°', '180°']),
        ('三根小棒能围成三角形，必须满足什么条件？', '任意两边之和大于第三边', ['任意两边之和小于第三边', '三边都相等', '两边相等']),
        ('等腰直角三角形的两个锐角各是多少度？', '45°', ['30°', '60°', '90°']),
    ]
    fill_from_table(tg, rng, facts)


def _triangle_angle_sum(tg, rng):
    facts = [
        ('三角形内角和是多少度？', '180°', ['90°', '360°', '270°', '120°']),
        ('四边形的内角和是多少度？', '360°', ['180°', '270°', '540°', '90°']),
        ('五边形的内角和是多少度？', '540°', ['360°', '450°', '720°', '180°']),
        ('多边形内角和 = （ ）×180°', '(边数 - 2)', ['边数', '(边数 + 2)', '(边数 - 1)']),
        ('直角三角形中，两个锐角的和是多少度？', '90°', ['180°', '60°', '45°', '120°']),
        ('等腰三角形的顶角是 80°，一个底角是多少度？', '50°', ['40°', '80°', '100°', '60°']),
        ('等边三角形的每个角是多少度？', '60°', ['90°', '45°', '30°', '120°']),
    ]
    fill_from_table(tg, rng, facts)


# ---------------------------------------------------------------- 单位 面积

def _area_unit(tg, rng):
    facts = [
        ('1 平方米 = （ ）平方分米', '100', ['10', '1000', '10000', '1000000']),
        ('1 平方分米 = （ ）平方厘米', '100', ['10', '1000', '10000', '1000000']),
        ('1 平方千米 = （ ）公顷', '100', ['10', '1000', '10000', '1000000']),
        ('1 公顷 = （ ）平方米', '10000', ['100', '1000', '100000', '1000000']),
        ('1 平方米 = （ ）平方厘米', '10000', ['100', '1000', '100000', '1000000']),
        ('面积单位之间的进率一般是多少？', '100', ['10', '1000', '10000', '1000000']),
        ('边长 1 米的正方形，面积是多少？', '1 平方米', ['1 米', '1 平方厘米', '4 平方米', '1 平方分米']),
        ('长 3 米、宽 2 米的长方形，面积是多少？', '6 平方米', ['5 平方米', '10 平方米', '12 平方米', '6 米']),
        ('测量土地面积常用什么单位？', '公顷或平方千米', ['平方厘米', '平方分米', '厘米']),
        ('周长的单位是什么单位？', '长度单位', ['面积单位', '体积单位', '质量单位']),
        ('面积的单位是什么单位？', '面积单位', ['长度单位', '体积单位', '质量单位']),
        ('周长相等的两个长方形，面积一定相等吗？', '不一定', ['一定相等', '一定不相等', '无法比较']),
    ]
    fill_from_table(tg, rng, facts)


def _weight(tg, rng):
    facts = [
        ('1 千克 = （ ）克', '1000', ['100', '10', '10000', '1000000']),
        ('1 吨 = （ ）千克', '1000', ['100', '10', '10000', '1000000']),
        ('1 吨 = （ ）克', '1000000', ['1000', '10000', '100000', '100000000']),
        ('称比较轻的物体，一般用什么单位？', '克', ['千克', '吨', '毫克']),
        ('称比较重的物体，一般用什么单位？', '吨', ['克', '毫克', '厘米']),
        ('一枚 1 元硬币大约重多少？', '6 克', ['6 千克', '6 吨', '60 克']),
        ('一个苹果大约重多少？', '200 克', ['200 千克', '2 克', '20 吨']),
        ('一名三年级学生大约重多少？', '30 千克', ['30 克', '30 吨', '3 千克']),
        ('一头大象大约重多少？', '4 吨', ['4 克', '4 千克', '400 千克']),
        ('曹冲称象用的是什么方法？', '等量代换', ['直接称重', '估算', '比例换算']),
        ('质量单位从大到小排列正确的是？', '吨 > 千克 > 克', ['克 > 千克 > 吨', '千克 > 吨 > 克', '吨 > 克 > 千克']),
    ]
    fill_from_table(tg, rng, facts)


# ---------------------------------------------------------------- 观察物体

def _observe_solid(tg, rng):
    facts = [
        ('从正面、上面、左面观察同一个物体，看到的形状一定相同吗？', '不一定', ['一定相同', '一定不同', '完全相同']),
        ('一个正方体从上面看，看到的是什么图形？', '正方形', ['圆', '三角形', '长方形']),
        ('一个球从任何方向看，看到的都是什么图形？', '圆', ['正方形', '三角形', '长方形']),
        ('一个圆柱从上面看是什么图形？', '圆', ['正方形', '三角形', '长方形']),
        ('一个圆柱从正面看是什么图形？', '长方形', ['圆', '三角形', '正方形']),
        ('一个圆锥从上面看是什么图形？', '圆', ['三角形', '正方形', '长方形']),
        ('一个圆锥从正面看是什么图形？', '三角形', ['圆', '正方形', '长方形']),
        ('两个正方体拼在一起，从正面看可能看到什么？', '两个正方形', ['一个圆', '一个三角形', '一个长方形']),
        ('从不同方向观察物体，最多能看到几个面？', '3 个', ['1 个', '2 个', '6 个']),
        ('只看一个方向的视图，能确定物体的形状吗？', '不一定能', ['一定能', '完全不能', '总能确定']),
        ('由 4 个小正方体摆成的图形，从上面看到 4 个正方形，说明什么？', '有 4 列至少各有 1 个', ['只有 1 层', '一定有 4 层', '无法判断']),
        ('根据三个方向的视图，可以确定物体的形状吗？', '通常可以', ['一定不能', '只能确定大小', '只能确定颜色']),
    ]
    fill_from_table(tg, rng, facts)


def _net(tg, rng):
    facts = [
        ('正方体有几个面？', '6 个', ['4 个', '8 个', '12 个']),
        ('正方体的展开图由几个正方形组成？', '6 个', ['4 个', '8 个', '12 个']),
        ('正方体的展开图有几种基本类型？', '11 种', ['6 种', '8 种', '16 种']),
        ('长方体纸盒展开后，相对的面有什么特点？', '完全相同', ['完全不同', '面积不同', '形状不同']),
        ('一个正方体纸盒剪开成展开图，需要剪开几条棱？', '7 条', ['5 条', '6 条', '12 条']),
        ('把长方体纸盒沿棱剪开铺平，得到的图形叫什么？', '展开图', ['视图', '剖面图', '示意图']),
        ('圆柱的侧面展开图是什么？', '长方形', ['圆', '三角形', '梯形']),
        ('圆锥的侧面展开图是什么？', '扇形', ['长方形', '圆', '三角形']),
    ]
    fill_from_table(tg, rng, facts)


# ---------------------------------------------------------------- 运算律

def _operation_law(tg, rng, kind=None):
    facts = [
        ('加法交换律用字母表示是？', 'a + b = b + a', ['a × b = b × a', 'a + b = a - b', '(a + b) + c = a + (b + c)']),
        ('加法结合律用字母表示是？', '(a + b) + c = a + (b + c)', ['a + b = b + a', 'a × b = b × a', 'a + b = a - b']),
        ('乘法交换律用字母表示是？', 'a × b = b × a', ['a + b = b + a', '(a × b) × c = a × (b × c)', 'a × (b + c) = a × b + a × c']),
        ('乘法结合律用字母表示是？', '(a × b) × c = a × (b × c)', ['a × b = b × a', 'a + b = b + a', 'a × (b + c) = a × b + a × c']),
        ('乘法分配律用字母表示是？', 'a × (b + c) = a × b + a × c', ['a × b = b × a', '(a × b) × c = a × (b × c)', 'a + b = b + a']),
        ('减法有什么性质？', 'a - b - c = a - (b + c)', ['a - b = b - a', 'a - b - c = a - b + c', 'a - b = a + b']),
        ('除法有什么性质？', 'a ÷ b ÷ c = a ÷ (b × c)', ['a ÷ b = b ÷ a', 'a ÷ b ÷ c = a ÷ b × c', 'a ÷ b = a × b']),
        ('25 × 4 的结果是多少？', '100', ['75', '50', '125']),
        ('125 × 8 的结果是多少？', '1000', ['100', '800', '1250']),
        ('运用运算律的目的是什么？', '使计算简便', ['使计算变难', '改变结果', '增加步骤']),
        ('99 + 1 可以先算，这运用了什么？', '凑整（加法交换律和结合律）', ['乘法分配律', '减法的性质', '除法的性质']),
    ]
    fill_from_table(tg, rng, facts)


# ---------------------------------------------------------------- 小数 分数

def _decimal_point_move(tg, rng):
    facts = [
        ('小数点向右移动一位，原数就扩大到原来的多少倍？', '10 倍', ['100 倍', '2 倍', '1/10']),
        ('小数点向右移动两位，原数就扩大到原来的多少倍？', '100 倍', ['10 倍', '1000 倍', '1/100']),
        ('小数点向右移动三位，原数就扩大到原来的多少倍？', '1000 倍', ['100 倍', '10 倍', '10000 倍']),
        ('小数点向左移动一位，原数就缩小到原来的几分之几？', '1/10', ['1/100', '1/1000', '10 倍']),
        ('小数点向左移动两位，原数就缩小到原来的几分之几？', '1/100', ['1/10', '1/1000', '100 倍']),
        ('小数点向左移动三位，原数就缩小到原来的几分之几？', '1/1000', ['1/100', '1/10', '1000 倍']),
        ('把 3.5 的小数点向右移动一位，得到多少？', '35', ['0.35', '350', '3.50']),
        ('把 3.5 的小数点向左移动一位，得到多少？', '0.35', ['35', '350', '0.035']),
        ('把 0.06 扩大到原来的 100 倍是多少？', '6', ['0.6', '60', '600']),
        ('把 25 缩小到原来的 1/1000 是多少？', '0.025', ['0.25', '2.5', '0.0025']),
    ]
    fill_from_table(tg, rng, facts)


def _compare_decimal(tg, rng):
    for _ in range(500):
        if tg.full:
            break
        a = round(rng.randint(1, 9999) / 100, 2)
        b = round(rng.randint(1, 9999) / 100, 2)
        i = len(tg.questions) % 3
        if i == 0:
            bigger = max(a, b)
            tg.try_add('%.2f 和 %.2f 相比，哪个大？' % (a, b), '%.2f' % bigger,
                       ['%.2f' % min(a, b), '一样大', '无法比较'], note='%.2f > %.2f' % (bigger, min(a, b)))
        elif i == 1:
            smaller = min(a, b)
            tg.try_add('%.2f 和 %.2f 相比，哪个小？' % (a, b), '%.2f' % smaller,
                       ['%.2f' % max(a, b), '一样大', '无法比较'], note='%.2f < %.2f' % (smaller, max(a, b)))
        else:
            a, b = round(a, 2), round(b, 2)
            res = '=' if abs(a - b) < 1e-9 else ('>' if a > b else '<')
            tg.try_add('比较大小：%.2f ○ %.2f，○ 里应填什么？' % (a, b), res,
                       ['>', '<', '='], note='%.2f %s %.2f' % (a, res, b))


def _decimal_divide(tg, rng, places=1):
    for _ in range(800):
        if tg.full:
            break
        d = rng.randint(2, 9)
        q = rng.randint(1, 99) / (10 ** places)
        n = round(d * q, places)
        rs = ('%.' + str(places) + 'f') % q
        tg.try_add('%s ÷ %d = ？' % (('%.*f' % (places, n)), d), rs,
                   ['%.*f' % (places, q + 0.1), '%.*f' % (places, max(0, q - 0.1)), '%.*f' % (places, q * 10)],
                   note='%s ÷ %d = %s' % (('%.*f' % (places, n)), d, rs))


def _fraction_equiv(tg, rng):
    for _ in range(500):
        if tg.full:
            break
        a = rng.randint(1, 6)
        b = rng.randint(a + 1, 9)
        k = rng.randint(2, 6)
        i = len(tg.questions) % 2
        if i == 0:
            tg.try_add('%d/%d = （ ）/%d' % (a, b, b * k), a * k,
                       numeric_distractors(a * k, extra=[a + k, a * k + 1, a]),
                       note='%d/%d = %d/%d' % (a, b, a * k, b * k))
        else:
            tg.try_add('把 %d/%d 的分子分母同时乘 %d，得到多少？' % (a, b, k), '%d/%d' % (a * k, b * k),
                       ['%d/%d' % (a * k, b), '%d/%d' % (a, b * k), '%d/%d' % (a + k, b + k)],
                       note='%d/%d' % (a * k, b * k))


def _reduce_fraction(tg, rng):
    seen = set()
    for a in range(1, 30):
        for b in range(a + 1, 40):
            if tg.full or len(seen) > 400:
                break
            f = Fraction(a, b)
            if f.denominator == b:
                continue      # 已是最简
            seen.add((a, b))
    combos = sorted(seen)
    rng.shuffle(combos)
    for a, b in combos:
        if tg.full:
            break
        f = Fraction(a, b)
        tg.try_add('把 %d/%d 约成最简分数是多少？' % (a, b), '%d/%d' % (f.numerator, f.denominator),
                   ['%d/%d' % (a // 2, b // 2) if a % 2 == 0 and b % 2 == 0 else '%d/%d' % (a, b - 1),
                    '%d/%d' % (f.numerator, f.denominator + 1),
                    '%d/%d' % (f.numerator + 1, f.denominator),
                    '%d/%d' % (f.numerator, f.denominator * 2)],
                   note='%d/%d = %d/%d' % (a, b, f.numerator, f.denominator))


def _gcd_lcm(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        a, b = rng.randint(2, 40), rng.randint(2, 40)
        g = gcd(a, b)
        l = a * b // g
        i = len(tg.questions) % 2
        if i == 0:
            tg.try_add('%d 和 %d 的最大公因数是多少？' % (a, b), g,
                       numeric_distractors(g, extra=[l, 1, a, b]),
                       note='(%d, %d) 的最大公因数是 %d' % (a, b, g))
        else:
            tg.try_add('%d 和 %d 的最小公倍数是多少？' % (a, b), l,
                       numeric_distractors(l, extra=[g, a, b]),
                       note='[%d, %d] 的最小公倍数是 %d' % (a, b, l))


def _common_denom(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        d1, d2 = rng.choice([(2, 3), (3, 4), (4, 6), (3, 5), (4, 5), (6, 8), (2, 5), (5, 6)])
        l = d1 * d2 // gcd(d1, d2)
        tg.try_add('%d/%d 和 %d/%d 通分，公分母最小是多少？' % (1, d1, 1, d2), l,
                   numeric_distractors(l, extra=[d1 * d2, d1, d2]),
                   note='%d 和 %d 的最小公倍数是 %d' % (d1, d2, l))


def _fraction_decimal(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        d = rng.choice([2, 4, 5, 8, 10, 20, 25])
        n = rng.randint(1, d - 1)
        f = Fraction(n, d)
        dec = float(f)
        ds = ('%.4f' % dec).rstrip('0').rstrip('.')
        i = len(tg.questions) % 2
        if i == 0:
            tg.try_add('把 %d/%d 化成小数是多少？' % (n, d), ds,
                       ['%.4f' % (dec * 10), '%.4f' % (dec / 10), '%.4f' % (dec + 0.1)],
                       note='%d/%d = %s' % (n, d, ds))
        else:
            tg.try_add('把 %s 化成最简分数是多少？' % ds, '%d/%d' % (f.numerator, f.denominator),
                       ['%d/%d' % (n, d * 10), '%d/%d' % (f.numerator, f.denominator * 2), '%d/%d' % (f.numerator + 1, f.denominator)],
                       note='%s = %d/%d' % (ds, f.numerator, f.denominator))


def _fraction_unlike(tg, rng):
    for _ in range(600):
        if tg.full:
            break
        d1, d2 = rng.choice([(2, 3), (3, 4), (4, 6), (3, 5), (4, 5), (6, 8), (2, 5), (5, 6), (3, 8)])
        a = rng.randint(1, d1 - 1)
        b = rng.randint(1, d2 - 1)
        op = rng.choice(['+', '-'])
        f1, f2 = Fraction(a, d1), Fraction(b, d2)
        r = f1 + f2 if op == '+' else f1 - f2
        if r <= 0:
            continue
        rs = str(r) if r.denominator != 1 else str(r.numerator)
        tg.try_add('%d/%d %s %d/%d = ？' % (a, d1, op, b, d2), rs,
                   ['%d/%d' % (a + b, d1 + d2), '%d/%d' % (a + b, d1 * d2),
                    str(r + Fraction(1, 10)), str(max(Fraction(1, 10), r - Fraction(1, 10)))],
                   note='%d/%d %s %d/%d = %s' % (a, d1, op, b, d2, rs))


def _fraction_mul(tg, rng):
    for _ in range(700):
        if tg.full:
            break
        a = rng.randint(1, 9)
        d1 = rng.randint(2, 10)
        b = rng.randint(1, 9)
        d2 = rng.randint(2, 10)
        f1, f2 = Fraction(a, d1), Fraction(b, d2)
        r = f1 * f2
        rs = str(r) if r.denominator != 1 else str(r.numerator)
        tg.try_add('%d/%d × %d/%d = ？' % (a, d1, b, d2), rs,
                   ['%d/%d' % (a * b, d1 + d2), '%d/%d' % (a + b, d1 * d2),
                    str(r * 2), str(r / 2) if r != 0 else '0'],
                   note='%d/%d × %d/%d = %s' % (a, d1, b, d2, rs))


def _fraction_div(tg, rng):
    for _ in range(700):
        if tg.full:
            break
        a = rng.randint(1, 9)
        d1 = rng.randint(2, 10)
        b = rng.randint(1, 9)
        d2 = rng.randint(2, 10)
        f1, f2 = Fraction(a, d1), Fraction(b, d2)
        if f2 == 0:
            continue
        r = f1 / f2
        rs = str(r) if r.denominator != 1 else str(r.numerator)
        tg.try_add('%d/%d ÷ %d/%d = ？' % (a, d1, b, d2), rs,
                   ['%d/%d' % (a * b, d1 * d2), '%d/%d' % (a * d2, d1 * b) if b else '0',
                    str(r * 2), str(r / 2)],
                   note='%d/%d ÷ %d/%d = %d/%d × %d/%d = %s' % (a, d1, b, d2, a, d1, d2, b, rs))


def _reciprocal(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        a = rng.randint(1, 9)
        b = rng.randint(2, 10)
        r = '1' if a == b else '%d/%d' % (b, a)
        tg.try_add('%d/%d 的倒数是多少？' % (a, b), r,
                   ['%d/%d' % (a, b), '-%d/%d' % (a, b), '%d/%d' % (b, a + 1), '0'],
                   note='%d/%d 的倒数是 %s' % (a, b, r))
    # 补充：整数与 0、1 的倒数
    for stem, correct, wrong in [
        ('1 的倒数是多少？', '1', ['0', '没有倒数', '1/2']),
        ('0 有倒数吗？', '没有', ['有，是 0', '有，是 1', '有，是无穷大']),
        ('5 的倒数是多少？', '1/5', ['5', '1', '0']),
        ('2/3 和 3/2 的乘积是多少？', '1', ['0', '2', '6']),
    ]:
        tg.try_add(stem, correct, wrong, note='正确答案：%s' % correct)


# ---------------------------------------------------------------- 面积公式

def _parallelogram_area(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        b, h = rng.randint(2, 20), rng.randint(2, 15)
        tg.try_add('底 %d 厘米、高 %d 厘米的平行四边形，面积是多少平方厘米？' % (b, h), b * h,
                   numeric_distractors(b * h, extra=[b * h // 2, 2 * (b + h), b + h]),
                   note='%d × %d = %d' % (b, h, b * h))


def _triangle_area(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        b = rng.choice([2, 4, 6, 8, 10, 12, 14, 16, 18, 20])
        h = rng.randint(2, 15)
        tg.try_add('底 %d 厘米、高 %d 厘米的三角形，面积是多少平方厘米？' % (b, h), b * h // 2,
                   numeric_distractors(b * h // 2, extra=[b * h, b + h, 2 * (b + h)]),
                   note='%d × %d ÷ 2 = %d' % (b, h, b * h // 2))


def _trapezoid_area(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        a, b = rng.randint(1, 12), rng.randint(1, 12)
        h = rng.choice([2, 4, 6, 8, 10])
        area = (a + b) * h // 2
        tg.try_add('上底 %d 厘米、下底 %d 厘米、高 %d 厘米的梯形，面积是多少平方厘米？' % (a, b, h), area,
                   numeric_distractors(area, extra=[(a + b) * h, a * b, a + b + h]),
                   note='(%d + %d) × %d ÷ 2 = %d' % (a, b, h, area))


def _composite_area(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        w, h = rng.randint(2, 10), rng.randint(2, 10)
        # 长方形 + 三角形组合
        bh = rng.randint(1, 6)
        area = w * h + w * bh // 2
        tg.try_add('一个长 %d 米、宽 %d 米的长方形，上面接一个底 %d 米、高 %d 米的三角形，组合图形面积是多少平方米？'
                   % (w, h, w, bh), area,
                   numeric_distractors(area, extra=[w * h, w * bh // 2]), 
                   note='%d + %d = %d' % (w * h, w * bh // 2, area))


def _circle_calc(tg, rng, kind):
    if kind == 'circumference':
        for _ in range(400):
            if tg.full:
                break
            r = rng.randint(1, 20)
            c = round(2 * 3.14 * r, 2)
            cs = '%.2f' % c
            cand = ['%.2f' % (3.14 * r), '%.2f' % (3.14 * r * r), '%.2f' % (2 * r),
                    '%.2f' % round(c + 3.14, 2), '%.2f' % round(c * 10, 2),
                    '%.2f' % round(c / 2, 2)]
            tg.try_add('半径 %d 厘米的圆，周长是多少厘米？（π 取 3.14）' % r, cs, cand,
                       note='2 × 3.14 × %d = %s' % (r, cs))
    elif kind == 'area':
        for _ in range(400):
            if tg.full:
                break
            r = rng.randint(1, 20)
            a = round(3.14 * r * r, 2)
            as_ = '%.2f' % a
            cand = ['%.2f' % (2 * 3.14 * r), '%.2f' % (3.14 * r), '%.2f' % round(3.14 * r * 2, 2),
                    '%.2f' % round(a + 3.14, 2), '%.2f' % round(a * 2, 2),
                    '%.2f' % round(a / 2, 2)]
            tg.try_add('半径 %d 厘米的圆，面积是多少平方厘米？（π 取 3.14）' % r, as_, cand,
                       note='3.14 × %d² = %s' % (r, as_))
    else:
        for _ in range(400):
            if tg.full:
                break
            R, r = rng.randint(3, 15), rng.randint(1, 2)
            if R <= r:
                continue
            a = round(3.14 * (R * R - r * r), 2)
            as_ = '%.2f' % a
            cand = ['%.2f' % round(3.14 * (R - r) ** 2, 2), '%.2f' % round(3.14 * R * R, 2),
                    '%.2f' % round(2 * 3.14 * (R - r), 2), '%.2f' % round(a + 3.14, 2),
                    '%.2f' % round(a * 2, 2)]
            tg.try_add('外圆半径 %d 厘米、内圆半径 %d 厘米的圆环，面积是多少平方厘米？（π 取 3.14）' % (R, r),
                       as_, cand,
                       note='3.14 × (%d² - %d²) = %s' % (R, r, as_))


def _solid_area_volume(tg, rng, kind):
    if kind == 'area':
        for _ in range(400):
            if tg.full:
                break
            a, b, c = rng.randint(1, 12), rng.randint(1, 12), rng.randint(1, 12)
            s = 2 * (a * b + a * c + b * c)
            tg.try_add('长 %d 厘米、宽 %d 厘米、高 %d 厘米的长方体，表面积是多少平方厘米？' % (a, b, c), s,
                       numeric_distractors(s, extra=[a * b * c, a + b + c]),
                       note='(%d×%d + %d×%d + %d×%d) × 2 = %d' % (a, b, a, c, b, c, s))
    else:
        for _ in range(400):
            if tg.full:
                break
            a, b, c = rng.randint(1, 12), rng.randint(1, 12), rng.randint(1, 12)
            v = a * b * c
            tg.try_add('长 %d 厘米、宽 %d 厘米、高 %d 厘米的长方体，体积是多少立方厘米？' % (a, b, c), v,
                       numeric_distractors(v, extra=[2 * (a * b + a * c + b * c), a + b + c]),
                       note='%d × %d × %d = %d' % (a, b, c, v))


def _cylinder_calc(tg, rng, kind):
    if kind == 'surface':
        for _ in range(400):
            if tg.full:
                break
            r, h = rng.randint(1, 10), rng.randint(1, 15)
            s = round(2 * 3.14 * r * r + 2 * 3.14 * r * h, 2)
            tg.try_add('底面半径 %d 厘米、高 %d 厘米的圆柱，表面积是多少平方厘米？（π 取 3.14）' % (r, h),
                       '%.2f' % s,
                       ['%.2f' % (2 * 3.14 * r * h), '%.2f' % (3.14 * r * r * h), '%.2f' % (3.14 * r * r)],
                       note='2πr² + 2πrh = %.2f' % s)
    elif kind == 'volume':
        for _ in range(400):
            if tg.full:
                break
            r, h = rng.randint(1, 10), rng.randint(1, 15)
            v = round(3.14 * r * r * h, 2)
            tg.try_add('底面半径 %d 厘米、高 %d 厘米的圆柱，体积是多少立方厘米？（π 取 3.14）' % (r, h),
                       '%.2f' % v,
                       ['%.2f' % (3.14 * r * r), '%.2f' % (2 * 3.14 * r * h), '%.2f' % (3.14 * r * h)],
                       note=('3.14 × %d² × %d = %.2f' % (r, h, v)))
    else:
        for _ in range(400):
            if tg.full:
                break
            r = rng.choice([3, 6, 9, 12])
            h = rng.choice([2, 4, 6, 8, 10])
            v = round(3.14 * r * r * h / 3, 2)
            tg.try_add('底面半径 %d 厘米、高 %d 厘米的圆锥，体积是多少立方厘米？（π 取 3.14）' % (r, h),
                       '%.2f' % v,
                       ['%.2f' % (round(3.14 * r * r * h, 2)), '%.2f' % (3.14 * r * r), '%.2f' % (2 * 3.14 * r * h)],
                       note=('3.14 × %d² × %d ÷ 3 = %.2f' % (r, h, v)))


# ---------------------------------------------------------------- 百分数 比例

def _percent_calc(tg, rng):
    for _ in range(600):
        if tg.full:
            break
        p = rng.choice([5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80, 90])
        n = rng.randint(20, 400)
        i = len(tg.questions) % 4
        if i == 0:
            r = round(n * p / 100, 2)
            tg.try_add('%d 的 %d%% 是多少？' % (n, p), ('%.2f' % r).rstrip('0').rstrip('.'),
                       ['%.2f' % (n * p / 10), '%.2f' % (n + p), '%.2f' % (n - p)],
                       note='%d × %d%% = %s' % (n, p, ('%.2f' % r).rstrip('0').rstrip('.')))
        elif i == 1:
            r = round(n / (1 + p / 100), 2)
            tg.try_add('某数的 %d%% 是 %d，这个数是多少？' % (p, n), ('%.2f' % r).rstrip('0').rstrip('.'),
                       ['%.2f' % (n * p / 100), '%.2f' % (n + p), '%.2f' % (n - p)],
                       note='%d ÷ %d%% = %s' % (n, p, ('%.2f' % r).rstrip('0').rstrip('.')))
        elif i == 2:
            a = rng.randint(10, 100)
            r = round((n - a) / a * 100, 2)
            if r <= 0:
                continue
            tg.try_add('%d 比 %d 多百分之几？' % (n, a), ('%.2f' % r).rstrip('0').rstrip('.') + '%',
                       [('%.2f' % (r / 2)).rstrip('0').rstrip('.') + '%', ('%.2f' % (r * 2)).rstrip('0').rstrip('.') + '%',
                        ('%.2f' % (n - a)).rstrip('0').rstrip('.') + '%'],
                       note='(%d - %d) ÷ %d = %.2f%%' % (n, a, a, r))
        else:
            price = rng.choice([100, 200, 300, 400, 500])
            disc = rng.choice([8, 85, 7, 75, 9])
            real = round(price * disc / 100, 2)
            tg.try_add('原价 %d 元，打 %.1f 折，现价是多少元？' % (price, disc / 10), ('%.2f' % real).rstrip('0').rstrip('.'),
                       ['%.2f' % (price - disc), '%.2f' % (price + disc), '%.2f' % (price * disc / 10)],
                       note='%d × %.1f 折 = %s' % (price, disc / 10, ('%.2f' % real).rstrip('0').rstrip('.')))


def _solve_proportion(tg, rng):
    for _ in range(500):
        if tg.full:
            break
        a, b = rng.randint(1, 20), rng.randint(1, 20)
        k = rng.randint(2, 9)
        # a : b = x : b*k  →  x = a*k
        tg.try_add('解比例：%d : %d = x : %d，x 是多少？' % (a, b, b * k), a * k,
                   numeric_distractors(a * k, extra=[a + k, b * k, a * b]),
                   note='%d × %d = %d × x，x = %d' % (a, b * k, b, a * k))


def _scale_calc(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        s = rng.choice([100, 1000, 10000, 100000, 1000000])
        d = rng.randint(1, 30)
        i = len(tg.questions) % 2
        if i == 0:
            tg.try_add('比例尺 1:%d，图上 %d 厘米表示实际多少厘米？' % (s, d), d * s,
                       numeric_distractors(d * s, extra=[d + s, d * s // 10]),
                       note='%d × %d = %d' % (d, s, d * s))
        else:
            real = d * s
            tg.try_add('实际距离 %d 厘米，比例尺 1:%d，图上距离是多少厘米？' % (real, s), d,
                       numeric_distractors(d, extra=[s, d * 2]),
                       note='%d ÷ %d = %d' % (real, s, d))


# ---------------------------------------------------------------- 数量关系

def _quantity_relation(tg, rng, kind):
    if kind == 'total':
        for _ in range(400):
            if tg.full:
                break
            a, b = rng.randint(10, 200), rng.randint(10, 200)
            r = a + b
            tg.try_add('总量 = 分量 + 分量。已知两个分量是 %d 和 %d，总量是多少？' % (a, b), r,
                       numeric_distractors(r, extra=[abs(a - b)]), note='%d + %d = %d' % (a, b, r))
    elif kind == 'price':
        for _ in range(400):
            if tg.full:
                break
            p, q = rng.randint(2, 50), rng.randint(2, 20)
            r = p * q
            tg.try_add('单价 %d 元，买 %d 个，总价是多少元？' % (p, q), r,
                       numeric_distractors(r, extra=[p + q]), note='%d × %d = %d' % (p, q, r))
    elif kind == 'speed':
        for _ in range(400):
            if tg.full:
                break
            v, t = rng.randint(10, 120), rng.randint(1, 10)
            r = v * t
            tg.try_add('速度 %d 千米/时，行驶 %d 小时，路程是多少千米？' % (v, t), r,
                       numeric_distractors(r, extra=[v + t, v]), note='%d × %d = %d' % (v, t, r))
    else:
        for _ in range(400):
            if tg.full:
                break
            i = len(tg.questions) % 3
            if i == 0:
                v, t = rng.randint(10, 90), rng.randint(2, 9)
                tg.try_add('路程 %d 千米，速度 %d 千米/时，需要几小时？' % (v * t, v), t,
                           numeric_distractors(t, extra=[v, v * t]), note='%d ÷ %d = %d' % (v * t, v, t))
            elif i == 1:
                p, q = rng.randint(3, 30), rng.randint(2, 12)
                tg.try_add('总价 %d 元，数量 %d 个，单价是多少元？' % (p * q, q), p,
                           numeric_distractors(p, extra=[q, p * q]), note='%d ÷ %d = %d' % (p * q, q, p))
            else:
                a, b = rng.randint(10, 100), rng.randint(10, 100)
                tg.try_add('全班 %d 人，其中男生 %d 人，女生有多少人？' % (a + b, a), b,
                           numeric_distractors(b, extra=[a, a + b]), note='%d - %d = %d' % (a + b, a, b))


# ---------------------------------------------------------------- 杂项

def _read_write_number(tg, rng, mode):
    for _ in range(400):
        if tg.full:
            break
        n = rng.randint(1000, 99999999)
        digits = {0: '零', 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '七', 8: '八', 9: '九'}
        if mode == 'read':
            tg.try_add('%d 的最高位是什么位？' % n, _highest_place(n),
                       ['万位', '千位', '百位', '十万位', '千万位'],
                       note='%d 是 %d 位数' % (n, len(str(n))))
        else:
            tg.try_add('%d 是几位数？' % n, len(str(n)),
                       numeric_distractors(len(str(n)), extra=[len(str(n)) + 1, len(str(n)) - 1]),
                       note='%d 有 %d 位' % (n, len(str(n))))


def _highest_place(n):
    places = ['个位', '十位', '百位', '千位', '万位', '十万位', '百万位', '千万位', '亿位']
    k = len(str(n)) - 1
    return places[k] if k < len(places) else '亿位'


def _round_number(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        n = rng.randint(1000, 999999)
        unit = rng.choice([10, 100, 1000])
        r = round(n / unit) * unit
        tg.try_add('%d 省略%s后面的尾数约是多少？' % (n, {10: '十位', 100: '百位', 1000: '千位'}[unit]), r,
                   numeric_distractors(r, extra=[n, r + unit, r - unit]),
                   note='%d ≈ %d' % (n, r))


def _abacus(tg, rng):
    facts = [
        ('算盘上方一颗珠子表示几？', '5', ['1', '10', '2']),
        ('算盘下方一颗珠子表示几？', '1', ['5', '10', '2']),
        ('算盘是我国古代发明的什么工具？', '计算工具', ['测量工具', '书写工具', '观察工具']),
        ('目前常用的计算工具是什么？', '电子计算器（计算机）', ['算盘', '算筹', '计算尺']),
        ('算盘一个上珠和四个下珠组成一档，一档最大表示几？', '9', ['5', '10', '4']),
    ]
    fill_from_table(tg, rng, facts)


def _hundred_million(tg, rng):
    facts = [
        ('一亿是多少个一千万？', '10 个', ['100 个', '1000 个', '1 个']),
        ('一亿是多少个一百万？', '100 个', ['10 个', '1000 个', '1 个']),
        ('1 亿张纸摞起来大约有多高？', '约 1 万米', ['约 1 米', '约 100 米', '约 10 米']),
        ('1 亿粒米大约有多重？', '约 2 吨', ['约 2 克', '约 2 千克', '约 200 吨']),
        ('1 亿秒大约相当于多少年？', '约 3 年', ['约 1 年', '约 30 年', '约 300 年']),
        ('数 1 亿个数，如果每秒数 1 个，大约需要多久？', '约 3 年', ['约 1 天', '约 1 个月', '约 100 年']),
        ('一亿写作什么？', '100000000', ['10000000', '1000000000', '100000']),
        ('一亿里面有几个十万？', '1000 个', ['100 个', '10 个', '10000 个']),
    ]
    fill_from_table(tg, rng, facts)


def _product_rule(tg, rng):
    facts = [
        ('两个数相乘，一个因数不变，另一个因数乘 10，积会怎样？', '乘 10', ['不变', '除以 10', '乘 100']),
        ('两个数相乘，一个因数不变，另一个因数除以 10，积会怎样？', '除以 10', ['乘 10', '不变', '除以 100']),
        ('两个数相乘，一个因数乘 2，另一个因数乘 3，积会怎样？', '乘 6', ['乘 5', '乘 2', '乘 3']),
        ('两个数相乘，一个因数乘 4，另一个因数除以 4，积会怎样？', '不变', ['乘 16', '除以 16', '乘 4']),
        ('两个数相乘，一个因数乘 5，另一个因数乘 5，积会怎样？', '乘 25', ['乘 10', '乘 5', '不变']),
    ]
    fill_from_table(tg, rng, facts)


def _symmetry(tg, rng):
    facts = [
        ('长方形有几条对称轴？', '2 条', ['1 条', '4 条', '无数条']),
        ('正方形有几条对称轴？', '4 条', ['2 条', '1 条', '无数条']),
        ('等腰三角形有几条对称轴？', '1 条', ['2 条', '3 条', '0 条']),
        ('等边三角形有几条对称轴？', '3 条', ['1 条', '2 条', '0 条']),
        ('圆有几条对称轴？', '无数条', ['1 条', '2 条', '4 条']),
        ('平行四边形（一般）有几条对称轴？', '0 条', ['1 条', '2 条', '4 条']),
        ('等腰梯形有几条对称轴？', '1 条', ['2 条', '0 条', '4 条']),
        ('轴对称图形沿对称轴对折后，两部分会怎样？', '完全重合', ['部分重合', '不重合', '变成三个']),
        ('平移后图形的形状和大小会怎样？', '都不变', ['形状变', '大小变', '都变']),
        ('旋转后图形的形状和大小会怎样？', '都不变', ['形状变', '大小变', '都变']),
        ('平移和旋转的共同点是什么？', '形状和大小都不变', ['方向都不变', '位置都不变', '都会变形']),
        ('平移的关键要素是什么？', '方向和距离', ['角度', '中心点', '面积']),
        ('旋转的关键要素是什么？', '旋转中心、方向和角度', ['距离', '面积', '颜色']),
    ]
    fill_from_table(tg, rng, facts)


def _rotation(tg, rng):
    _symmetry(tg, rng)


def _average(tg, rng):
    for _ in range(500):
        if tg.full:
            break
        k = rng.randint(3, 6)
        nums = [rng.randint(1, 100) for _ in range(k)]
        total = sum(nums)
        # 保证能整除
        avg = total // k
        nums = [avg] * k
        for i in range(k):
            nums[i] = avg + (i - k // 2)
        total = sum(nums)
        if total % k != 0:
            continue
        avg = total // k
        tg.try_add('%s 的平均数是多少？' % '、'.join(str(x) for x in nums), avg,
                   numeric_distractors(avg, extra=[total, max(nums), min(nums)]),
                   note='(%s) ÷ %d = %d' % (' + '.join(str(x) for x in nums), k, avg))


def _chicken_rabbit(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        chickens = rng.randint(1, 15)
        rabbits = rng.randint(1, 15)
        heads = chickens + rabbits
        legs = chickens * 2 + rabbits * 4
        i = len(tg.questions) % 2
        if i == 0:
            tg.try_add('鸡兔同笼，共 %d 个头，%d 条腿，兔有几只？' % (heads, legs), rabbits,
                       numeric_distractors(rabbits, extra=[chickens, heads]),
                       note='兔 %d 只，鸡 %d 只' % (rabbits, chickens))
        else:
            tg.try_add('鸡兔同笼，共 %d 个头，%d 条腿，鸡有几只？' % (heads, legs), chickens,
                       numeric_distractors(chickens, extra=[rabbits, heads]),
                       note='鸡 %d 只，兔 %d 只' % (chickens, rabbits))


def _tree_planting(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        n = rng.randint(3, 30)
        i = len(tg.questions) % 3
        if i == 0:
            tg.try_add('一条 %d 米的小路，每 %d 米栽一棵树（两端都栽），一共栽几棵？' % (n * 5, 5), n + 1,
                       numeric_distractors(n + 1, extra=[n, n - 1]), note='%d ÷ 5 + 1 = %d' % (n * 5, n + 1))
        elif i == 1:
            tg.try_add('一条 %d 米的小路，每 %d 米栽一棵树（只栽一端），一共栽几棵？' % (n * 5, 5), n,
                       numeric_distractors(n, extra=[n + 1, n - 1]), note='%d ÷ 5 = %d' % (n * 5, n))
        else:
            tg.try_add('一条 %d 米的小路，每 %d 米栽一棵树（两端都不栽），一共栽几棵？' % (n * 5, 5), n - 1,
                       numeric_distractors(n - 1, extra=[n, n + 1]), note='%d ÷ 5 - 1 = %d' % (n * 5, n - 1))


def _pigeonhole(tg, rng):
    facts = [
        ('把 4 个苹果放进 3 个抽屉，至少有一个抽屉里放几个？', '2 个', ['1 个', '3 个', '4 个']),
        ('把 5 只鸽子放进 4 个笼子，至少有一个笼子里有几只？', '2 只', ['1 只', '3 只', '4 只']),
        ('把 7 本书放进 3 个抽屉，至少有一个抽屉里放几本？', '3 本', ['2 本', '4 本', '7 本']),
        ('把 10 个球放进 4 个盒子，至少有一个盒子里有几个？', '3 个', ['2 个', '4 个', '10 个']),
        ('抽屉原理的核心思想是什么？', '平均分后至少有一个超过平均数', ['每个都相等', '都不超过平均数', '无法确定']),
        ('把 n+1 个物体放进 n 个抽屉，至少有一个抽屉里有几个？', '2 个', ['1 个', 'n 个', 'n+1 个']),
        ('6 只鸽子飞进 5 个笼子，至少几只在一个笼子里？', '2 只', ['1 只', '3 只', '6 只']),
        ('13 个人中至少有几个人同一个月出生？', '2 个', ['1 个', '3 个', '13 个']),
        ('从一副扑克牌中至少抽几张，才能保证有 2 张同花色？', '5 张', ['2 张', '4 张', '13 张']),
        ('把 9 个苹果放进 4 个盘子，至少有一个盘子放几个？', '3 个', ['2 个', '4 个', '9 个']),
    ]
    fill_from_table(tg, rng, facts)


def _find_defective(tg, rng):
    facts = [
        ('3 个零件中有 1 个次品（较轻），用天平至少称几次能找出？', '1 次', ['2 次', '3 次', '0 次']),
        ('9 个零件中有 1 个次品，用天平至少称几次能找出？', '2 次', ['1 次', '3 次', '4 次']),
        ('用天平找次品时，把物品分成几份最合适？', '3 份', ['2 份', '4 份', '5 份']),
        ('用天平找次品，每次称量可以把范围缩小到原来的几分之几？', '1/3', ['1/2', '1/4', '1/5']),
        ('27 个零件中有 1 个次品，至少称几次？', '3 次', ['2 次', '4 次', '5 次']),
        ('4 个零件中有 1 个次品，至少称几次？', '2 次', ['1 次', '3 次', '4 次']),
    ]
    fill_from_table(tg, rng, facts)


def _notify_fastest(tg, rng):
    facts = [
        ('接到通知后，每人都马上通知别人，这种通知方式叫？', '倍增法（一传十）', ['逐个通知', '同时通知', '随机通知']),
        ('通知 3 个人最少需要几分钟（每分钟每人通知 1 人）？', '2 分钟', ['1 分钟', '3 分钟', '4 分钟']),
        ('通知 7 个人最少需要几分钟？', '3 分钟', ['2 分钟', '4 分钟', '7 分钟']),
        ('通知 15 个人最少需要几分钟？', '4 分钟', ['3 分钟', '5 分钟', '15 分钟']),
        ('第 n 分钟最多能通知多少人（倍增法）？', '2 的 n 次方减 1 人', ['n 人', '2n 人', 'n 的平方 人']),
    ]
    fill_from_table(tg, rng, facts)


def _tessellation(tg, rng):
    facts = [
        ('用形状、大小完全相同的图形不留空隙地铺满平面，叫做什么？', '密铺', ['重叠', '拼图', '覆盖']),
        ('下面哪种图形能单独密铺？', '正三角形', ['圆', '正五边形', '椭圆']),
        ('下面哪种图形不能单独密铺？', '圆', ['正方形', '长方形', '正三角形']),
        ('正方形能密铺，是因为它的内角是多少度？', '90°', ['60°', '108°', '120°']),
        ('正六边形能密铺，是因为它的内角是多少度？', '120°', ['90°', '60°', '108°']),
        ('密铺时，围绕一点拼在一起的各角之和是多少度？', '360°', ['180°', '90°', '270°']),
        ('正五边形能单独密铺吗？', '不能', ['能', '有时能', '一定能']),
    ]
    fill_from_table(tg, rng, facts)


def _nutrition(tg, rng):
    for _ in range(300):
        if tg.full:
            break
        a = rng.randint(100, 800)
        b = rng.randint(50, 400)
        r = a + b
        tg.try_add('一份午餐含热量 %d 千焦，另一份含 %d 千焦，两份一共多少千焦？' % (a, b), r,
                   numeric_distractors(r, extra=[abs(a - b)]), note='%d + %d = %d' % (a, b, r))


def _estimate(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        a = rng.randint(11, 99)
        b = rng.randint(11, 99)
        ra = round(a / 10) * 10
        rb = round(b / 10) * 10
        tg.try_add('%d × %d 大约是（估算）多少？' % (a, b), ra * rb,
                   numeric_distractors(ra * rb, extra=[a * b, ra + rb]),
                   note='%d ≈ %d，%d ≈ %d，积约 %d' % (a, ra, b, rb, ra * rb))


def _four_ops(tg, rng):
    for _ in range(600):
        if tg.full:
            break
        a, b = rng.randint(2, 99), rng.randint(2, 99)
        op = rng.choice(['+', '-', '×'])
        if op == '-':
            if a < b:
                a, b = b, a
            r = a - b
        elif op == '+':
            r = a + b
        else:
            r = a * b
        tg.try_add('%d %s %d = ？' % (a, op, b), r,
                   numeric_distractors(r, extra=[a + b, abs(a - b)]),
                   note='%d %s %d = %d' % (a, op, b, r))


def _letter_algebra(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        a = rng.randint(1, 9)
        b = rng.randint(1, 20)
        x = rng.randint(1, 10)
        i = len(tg.questions) % 3
        if i == 0:
            tg.try_add('当 a = %d 时，%d a 等于多少？' % (a, b % 9 + 1), a * (b % 9 + 1),
                       numeric_distractors(a * (b % 9 + 1), extra=[a + b, a]),
                       note='%d × %d = %d' % (a, b % 9 + 1, a * (b % 9 + 1)))
        elif i == 1:
            tg.try_add('用字母表示正方形的周长公式是？', 'C = 4a', ['C = a²', 'C = 2a', 'C = a + 4'])
        else:
            tg.try_add('用字母表示长方形的面积公式是？', 'S = ab', ['S = a + b', 'S = 2(a + b)', 'S = a²'])


def _letter_substitute(tg, rng):
    for _ in range(400):
        if tg.full:
            break
        a = rng.randint(1, 9)
        b = rng.randint(1, 9)
        x = rng.randint(1, 10)
        r = a * x + b
        tg.try_add('当 x = %d 时，%d x + %d 等于多少？' % (x, a, b), r,
                   numeric_distractors(r, extra=[a + x + b, a * x]),
                   note='%d × %d + %d = %d' % (a, x, b, r))


# ---------------------------------------------------------------- 其他

def _sudoku(tg, rng):
    facts = [
        ('数独游戏中，每一行、每一列的数字能重复吗？', '不能重复', ['可以重复', '只能重复两次', '没有限制']),
        ('4 宫数独每行要填入几个不同的数字？', '4 个', ['3 个', '6 个', '9 个']),
        ('9 宫数独每行要填入几个不同的数字？', '9 个', ['4 个', '6 个', '3 个']),
        ('数独游戏主要考察什么能力？', '逻辑推理', ['计算速度', '记忆力', '想象力']),
    ]
    fill_from_table(tg, rng, facts)


def _number_code(tg, rng):
    facts = [
        ('身份证号码共有多少位？', '18 位', ['15 位', '16 位', '20 位']),
        ('身份证号码中表示出生日期的是第几位到第几位？', '第 7 位到第 14 位', ['第 1 位到第 6 位', '第 15 位到第 17 位', '第 1 位到第 18 位']),
        ('邮政编码由几位数字组成？', '6 位', ['5 位', '7 位', '8 位']),
        ('数字编码的作用是什么？', '便于识别和管理', ['为了好看', '为了计算', '为了排列']),
        ('身份证号码的最后一位可能是字母 X，它表示什么？', '数字 10', ['未知', '女性', '男性']),
        ('学号编码中通常包含哪些信息？', '年级、班级、序号', ['姓名、性别', '身高、体重', '成绩、名次']),
    ]
    fill_from_table(tg, rng, facts)


def _motion(tg, rng):
    facts = [
        ('物体沿直线运动，叫做什么？', '平移', ['旋转', '滚动', '摆动']),
        ('物体绕一个点或轴转动，叫做什么？', '旋转', ['平移', '滑动', '滚动']),
        ('钟表指针的运动是什么现象？', '旋转', ['平移', '滚动', '摆动']),
        ('电梯上下运动是什么现象？', '平移', ['旋转', '滚动', '摆动']),
        ('推开窗户是什么现象？', '平移', ['旋转', '滚动', '摆动']),
        ('风扇叶片的运动是什么现象？', '旋转', ['平移', '滚动', '摆动']),
    ]
    fill_from_table(tg, rng, facts)


def _fraction_meaning_g3(tg, rng):
    for _ in range(300):
        if tg.full:
            break
        d = rng.choice([2, 3, 4, 5, 6, 8])
        n = rng.randint(1, d - 1)
        i = len(tg.questions) % 3
        if i == 0:
            tg.try_add('把一个整体平均分成 %d 份，取其中 %d 份，用分数表示是多少？' % (d, n), '%d/%d' % (n, d),
                       ['%d/%d' % (d, n), '%d/%d' % (n, d + 1), '%d/%d' % (n + 1, d)],
                       note='%d/%d' % (n, d))
        elif i == 1:
            tg.try_add('%d/%d 表示把整体平均分成几份？' % (n, d), d,
                       numeric_distractors(d, extra=[n]), note='分母 %d 表示分成 %d 份' % (d, d))
        else:
            tg.try_add('%d/%d 表示取其中几份？' % (n, d), n,
                       numeric_distractors(n, extra=[d]), note='分子 %d 表示取 %d 份' % (n, n))


def _permutation(tg, rng):
    facts = [
        ('3 件上衣和 2 条裤子，一共有几种搭配？', '6 种', ['5 种', '3 种', '2 种']),
        ('2 件上衣和 4 条裤子，一共有几种搭配？', '8 种', ['6 种', '4 种', '2 种']),
        ('用 1、2、3 三张数字卡片，能组成几个不同的两位数？', '6 个', ['3 个', '9 个', '12 个']),
        ('用 1、2、3 三张数字卡片，能组成几个不同的三位数？', '6 个', ['3 个', '9 个', '12 个']),
        ('从甲地到乙地有 3 条路，从乙地到丙地有 2 条路，从甲到丙有几种走法？', '6 种', ['5 种', '3 种', '2 种']),
        ('3 个人握手，每两人握一次，一共握几次？', '3 次', ['6 次', '2 次', '1 次']),
        ('4 个人握手，每两人握一次，一共握几次？', '6 次', ['4 次', '8 次', '12 次']),
    ]
    fill_from_table(tg, rng, facts)


def _half_intro(tg, rng):
    """认识二分之一（三上第六单元第 1 课）"""
    facts = [
        ('把一个饼平均分成 2 份，每份是这个饼的几分之几？', '1/2', ['1/3', '1/4', '2/2', '2 份']),
        ('把一张纸平均分成 2 份，每份是它的多少？', '1/2', ['1/4', '2 份', '1/3', '2']),
        ('1/2 表示把整体平均分成几份？', '2 份', ['1 份', '3 份', '4 份']),
        ('1/2 表示取其中的几份？', '1 份', ['2 份', '3 份', '0 份']),
        ('把一根绳子平均分成 2 段，每段是全长的多少？', '1/2', ['1/3', '2 倍', '1/4', '2']),
        ('半个苹果用分数表示是多少？', '1/2', ['1/3', '1/4', '2', '2/1']),
        ('把 8 个苹果平均分成 2 份，每份几个？', '4 个', ['2 个', '8 个', '6 个', '3 个']),
        ('把 6 块糖平均分成 2 份，每份是总数的几分之几？', '1/2', ['1/3', '1/6', '2', '3']),
        ('把 10 朵花平均分成 2 份，每份几朵？', '5 朵', ['2 朵', '10 朵', '4 朵', '8 朵']),
        ('平均分成的两份，大小一样吗？', '一样大', ['不一样大', '不一定', '第一份大']),
        ('分母 2 表示什么？', '平均分成 2 份', ['取了 2 份', '一共 2 个', '剩下 2 份', '减去 2']),
        ('分子 1 表示什么？', '取了 1 份', ['分成 1 份', '一共 1 个', '剩下 1 份', '减去 1']),
    ]
    from bank_common import fill_from_table
    fill_from_table(tg, rng, facts)
