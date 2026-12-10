#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
数学题库 · 2-6 年级分派表
=========================
逐条目指定出题函数。计算类一律程序算答案。
匹配不到的条目会被登记，用于人工复核（不静默丢题）。
"""
from bank_common import fill_from_table
import math_bank_lib as B
import math_grade_map as G
from math_g2_6_lib import (
    _direction, _position, _segment, _line_ray, _polygon, _quadrilateral,
    _parallel_perp, _triangle, _triangle_angle_sum, _area_unit, _weight,
    _observe_solid, _net, _operation_law, _decimal_point_move, _compare_decimal,
    _decimal_divide, _fraction_equiv, _reduce_fraction, _gcd_lcm, _common_denom,
    _fraction_decimal, _fraction_unlike, _fraction_mul, _fraction_div, _reciprocal,
    _parallelogram_area, _triangle_area, _trapezoid_area, _composite_area,
    _circle_calc, _solid_area_volume, _cylinder_calc, _percent_calc,
    _solve_proportion, _scale_calc, _quantity_relation, _read_write_number,
    _round_number, _abacus, _hundred_million, _product_rule, _symmetry,
    _rotation, _average, _chicken_rabbit, _tree_planting, _pigeonhole,
    _find_defective, _notify_fastest, _tessellation, _nutrition, _estimate,
    _four_ops, _letter_algebra, _letter_substitute, _sudoku, _number_code,
    _motion, _fraction_meaning_g3, _permutation, _half_intro)


def _t(fn, *args, **kw):
    return lambda tg, rng: fn(tg, rng, *args, **kw)


# ---------------------------------------------------------------- 二年级

G2 = {
    # 一 分类与整理
    'M2a-U1-01': _t(B.classify_questions),
    'M2a-U1-02': _t(B.classify_questions),
    'M2a-U1-03': _t(B.classify_questions),
    # 二 表内乘法
    'M2a-U2-01': _t(B.times_table, [2, 3, 4, 5]),
    'M2a-U2-02': _t(B.times_table, [2, 3, 4, 5]),
    'M2a-U2-03': _t(B.times_table, [5]),
    'M2a-U2-04': _t(B.times_table, [2, 3, 4]),
    'M2a-U2-05': _t(B.order_of_operations, 9),
    'M2a-U2-06': _t(B.times_table, [6]),
    'M2a-U2-07': _t(B.times_table, [2, 3, 4, 5, 6]),
    'M2a-U2-08': _t(B.times_table, [2, 3, 4, 5, 6]),
    'M2a-U2-09': _t(B.times_table, [2, 3, 4, 5, 6]),
    # 三 表内除法 + 方向
    'M2a-U3-01': _t(B.divide_with_remainder, 6, 6),
    'M2a-U3-02': _t(B.divide_with_remainder, 6, 6),
    'M2a-U3-03': _t(B.times_table, [2, 3, 4, 5, 6]),
    'M2a-U3-04': _t(B.times_table, [2, 3, 4, 5, 6]),
    'M2a-U3-05': _t(B.times_table, [2, 3, 4, 5, 6]),
    'M2a-U3-06': _t(B.times_table, [2, 3, 4, 5, 6]),
    'M2a-U3-07': _t(B.divide_with_remainder, 6, 6),
    'M2a-U3-08': _t(B.times_table, [2, 3, 4, 5, 6]),
    'M2a-U3-09': _t(B.classify_questions),
    'M2a-U3-10': _t(_direction),
    'M2a-U3-11': _t(_direction),
    # 四 长度单位
    'M2a-U4-01': _t(B.unit_convert, [('米', '厘米', 100), ('厘米', '毫米', 10)]),
    'M2a-U4-02': _t(B.unit_convert, [('米', '厘米', 100)]),
    'M2a-U4-03': _t(_segment),
    'M2a-U4-04': _t(B.unit_convert, [('米', '厘米', 100), ('厘米', '毫米', 10)]),
    'M2a-U4-05': _t(_segment),
    'M2a-U4-06': _t(B.unit_convert, [('米', '厘米', 100), ('厘米', '毫米', 10)]),
    'M2a-U4-07': _t(B.unit_convert, [('米', '厘米', 100), ('厘米', '毫米', 10)]),
    'M2a-U4-08': _t(B.unit_convert, [('米', '厘米', 100), ('厘米', '毫米', 10)]),
    # 五 表内乘法（7、8、9）
    'M2a-U5-01': _t(B.times_table, [7]),
    'M2a-U5-02': _t(B.times_table, [8]),
    'M2a-U5-03': _t(B.times_table, [9]),
    'M2a-U5-04': _t(B.times_table, [7, 8]),
    'M2a-U5-05': _t(B.times_table, [9]),
    'M2a-U5-06': _t(B.times_table, [2, 3, 4, 5, 6, 7, 8, 9]),
    'M2a-U5-07': _t(B.times_table, [2, 3, 4, 5, 6, 7, 8, 9]),
    'M2a-U5-08': _t(B.times_table, [2, 3, 4, 5, 6, 7, 8, 9]),
    # 六 复习
    'M2a-U6-01': _t(B.big_add, 10, 99),
    'M2a-U6-02': _t(B.times_table, [2, 3, 4, 5, 6, 7, 8, 9]),
    'M2a-U6-03': _t(B.unit_convert, [('米', '厘米', 100)]),
    # 二年级下册
    'M2d-U1-01': _t(B.time_questions),
    'M2d-U1-02': _t(B.time_questions),
    'M2d-U1-03': _t(B.time_questions),
    'M2d-U1-04': _t(B.time_questions),
    'M2d-U2-01': _t(B.divide_with_remainder, 9, 9),
    'M2d-U2-02': _t(B.divide_with_remainder, 9, 9),
    'M2d-U3-01': _t(B.times_table, [2, 3, 4, 5, 6, 7, 8, 9]),
    'M2d-U3-02': _t(B.times_table, [2, 3, 4, 5, 6, 7, 8, 9]),
    'M2d-U4-01': _t(B.big_add, 100, 999),
    'M2d-U4-02': _t(B.big_add, 1000, 9999),
    'M2d-U4-03': _t(B.big_sub, 100, 999),
    'M2d-U4-04': _t(B.big_add, 100, 9999),
    'M2d-U5-01': _t(B.big_add, 100, 9999),
    'M2d-U5-02': _t(B.big_sub, 100, 9999),
    'M2d-U5-03': _t(B.big_add, 100, 9999),
    'M2d-U5-04': _t(_sudoku),
    'M2d-U5-05': _t(B.big_add, 100, 9999),
    'M2d-U6-01': _t(B.classify_questions),
    'M2d-U6-02': _t(B.classify_questions),
    'M2d-U6-03': _t(B.classify_questions),
    'M2d-U7-01': _t(B.big_add, 100, 9999),
    'M2d-U7-02': _t(B.big_add, 100, 9999),
    'M2d-U7-03': _t(B.times_table, [2, 3, 4, 5, 6, 7, 8, 9]),
    'M2d-U7-04': _t(B.big_sub, 100, 9999),
}


# ---------------------------------------------------------------- 三年级

G3 = {
    'M3a-U1-01': _t(_observe_solid),
    'M3a-U1-02': _t(_observe_solid),
    'M3a-U1-03': _t(_net),
    # 二 混合运算
    'M3a-U2-01': _t(B.order_of_operations, 20),
    'M3a-U2-02': _t(B.order_of_operations, 20),
    'M3a-U2-03': _t(B.order_of_operations, 20),
    'M3a-U2-04': _t(B.order_of_operations, 20),
    'M3a-U2-05': _t(B.order_of_operations, 20),
    'M3a-U2-06': _t(B.order_of_operations, 20),
    'M3a-U2-07': _t(B.order_of_operations, 20),
    # 三 长度与质量单位
    'M3a-U3-01': _t(B.unit_convert, [('厘米', '毫米', 10)]),
    'M3a-U3-02': _t(B.unit_convert, [('分米', '厘米', 10), ('米', '分米', 10)]),
    'M3a-U3-03': _t(B.unit_convert, [('千米', '米', 1000)]),
    'M3a-U3-04': _t(B.unit_convert, [('千米', '米', 1000), ('米', '分米', 10)]),
    'M3a-U3-05': _t(B.unit_convert, [('千米', '米', 1000), ('厘米', '毫米', 10)]),
    'M3a-U3-06': _t(_weight),
    'M3a-U3-07': _t(_weight),
    'M3a-U3-08': _t(_weight),
    'M3a-U3-09': _t(_weight),
    'M3a-U3-10': _t(_weight),
    'M3a-U3-11': _t(_weight),
    # 四 多位数乘一位数
    'M3a-U4-01': _t(B.multi_digit_mul, 10, 99, 2, 9),
    'M3a-U4-02': _t(B.multi_digit_mul, 10, 99, 2, 9),
    'M3a-U4-03': _t(B.multi_digit_mul, 10, 99, 2, 9),
    'M3a-U4-04': _t(B.multi_digit_mul, 100, 999, 2, 9),
    'M3a-U4-05': _t(B.multi_digit_mul, 10, 99, 0, 9),
    'M3a-U4-06': _t(B.multi_digit_mul, 100, 999, 2, 9),
    'M3a-U4-07': _t(B.multi_digit_mul, 10, 99, 2, 9),
    'M3a-U4-08': _t(B.multi_digit_mul, 10, 999, 2, 9),
    'M3a-U4-09': _t(_number_code),
    'M3a-U4-10': _t(_number_code),
    'M3a-U4-11': _t(_number_code),
    # 五 线与角
    'M3a-U5-01': _t(_line_ray),
    'M3a-U5-02': _t(_line_ray),
    'M3a-U5-03': _t(B.angle_questions),
    'M3a-U5-04': _t(B.angle_questions),
    'M3a-U5-05': _t(B.angle_questions),
    # 六 分数初步
    'M3a-U6-01': _t(_half_intro),
    'M3a-U6-02': _t(_fraction_meaning_g3),
    'M3a-U6-03': _t(_fraction_meaning_g3),
    'M3a-U6-04': _t(B.fraction_add_sub, True, (3, 4, 5, 6, 8)),
    'M3a-U6-05': _t(B.fraction_add_sub, True, (3, 4, 5, 6, 8, 10)),
    'M3a-U6-06': _t(B.fraction_add_sub, True, (3, 4, 5, 6, 8, 10)),
    'M3a-U6-07': _t(_fraction_meaning_g3),
    'M3a-U6-08': _t(B.fraction_add_sub, True, (3, 4, 5, 6, 8)),
    'M3a-U6-09': _t(B.fraction_add_sub, True, (3, 4, 5, 6, 8, 10)),
    # 七 复习
    'M3a-U7-01': _t(B.multi_digit_mul, 10, 999, 2, 9),
    'M3a-U7-02': _t(B.order_of_operations, 20),
    'M3a-U7-03': _t(B.perimeter_rect, 20),
    'M3a-U7-04': _t(_permutation),
    # 三年级下册
    'M3d-U1-01': _t(_motion),
    'M3d-U1-02': _t(_symmetry),
    'M3d-U2-01': _t(B.multi_digit_div, 2, 9, 10, 99),
    'M3d-U2-02': _t(B.multi_digit_div, 2, 9, 10, 99),
    'M3d-U2-03': _t(B.multi_digit_div, 2, 9, 10, 99),
    'M3d-U3-01': _t(_polygon),
    'M3d-U3-02': _t(B.perimeter_rect, 20),
    'M3d-U3-03': _t(_polygon),
    'M3d-U3-04': _t(B.perimeter_rect, 20),
    'M3d-U4-01': _t(_area_unit),
    'M3d-U4-02': _t(B.area_rect, 20),
    'M3d-U4-03': _t(_area_unit),
    'M3d-U4-04': _t(B.area_rect, 20),
    'M3d-U5-01': _t(B.statistics_questions),
    'M3d-U5-02': _t(B.statistics_questions),
    'M3d-U6-01': _t(B.time_questions),
    'M3d-U6-02': _t(B.time_questions),
    'M3d-U6-03': _t(B.time_questions),
    'M3d-U6-04': _t(B.time_questions),
    'M3d-U7-01': _t(B.decimal_ops, 1),
    'M3d-U7-02': _t(B.decimal_ops, 1),
    'M3d-U7-03': _t(B.decimal_ops, 1),
    'M3d-U7-04': _t(B.decimal_ops, 1),
    'M3d-U8-01': _t(B.multi_digit_div, 2, 9, 10, 99),
    'M3d-U8-02': _t(B.multi_digit_div, 2, 9, 10, 99),
    'M3d-U8-03': _t(B.order_of_operations, 20),
    'M3d-U8-04': _t(B.area_rect, 20),
    'M3d-U8-05': _t(B.statistics_questions),
    'M3d-U8-06': _t(B.time_questions),
    'M3d-U8-07': _t(B.decimal_ops, 1),
}


# ---------------------------------------------------------------- 四～六年级
# 由 math_grade_map 的关键词规则 + 计算题型族组合

def _g4_plus():
    """四上～六下：按知识点族分派"""
    M = {}
    # 四上：大数、角度、乘法、数量关系、图形、统计
    M['M4a-U1-01'] = _t(G.gen_concept, 'count_unit')
    M['M4a-U1-02'] = _t(_read_write_number, 'read')
    M['M4a-U1-03'] = _t(_read_write_number, 'write')
    M['M4a-U1-04'] = _t(B.big_add, 10000, 999999)
    M['M4a-U1-05'] = _t(_round_number)
    M['M4a-U1-06'] = _t(G.gen_concept, 'count_unit')
    M['M4a-U1-07'] = _t(_read_write_number, 'read')
    M['M4a-U1-08'] = _t(_abacus)
    M['M4a-U1-09'] = _t(_read_write_number, 'read')
    M['M4a-U2-01'] = _t(_hundred_million)
    M['M4a-U3-01'] = _t(B.angle_questions)
    M['M4a-U3-02'] = _t(B.angle_questions)
    M['M4a-U3-03'] = _t(B.angle_questions)
    M['M4a-U4-01'] = _t(B.multi_digit_mul, 10, 99, 10, 99)
    M['M4a-U4-02'] = _t(B.multi_digit_mul, 100, 999, 10, 99)
    M['M4a-U4-03'] = _t(B.multi_digit_mul, 100, 999, 10, 90)
    M['M4a-U4-04'] = _t(_product_rule)
    M['M4a-U4-05'] = _t(B.multi_digit_mul, 100, 999, 10, 99)
    M['M4a-U4-06'] = _t(B.multi_digit_mul, 100, 999, 10, 99)
    M['M4a-U5-01'] = _t(_quantity_relation, 'total')
    M['M4a-U5-02'] = _t(_quantity_relation, 'price')
    M['M4a-U5-03'] = _t(_quantity_relation, 'speed')
    M['M4a-U5-04'] = _t(_quantity_relation, 'mix')
    M['M4a-U5-05'] = _t(_quantity_relation, 'mix')
    M['M4a-U6-01'] = _t(_parallel_perp)
    M['M4a-U6-02'] = _t(_parallel_perp)
    M['M4a-U6-03'] = _t(_quadrilateral)
    M['M4a-U6-04'] = _t(_quadrilateral)
    M['M4a-U6-05'] = _t(_quadrilateral)
    M['M4a-U6-06'] = _t(_quadrilateral)
    M['M4a-U7-01'] = _t(B.statistics_questions)
    M['M4a-U7-02'] = _t(B.statistics_questions)
    M['M4a-U7-03'] = _t(B.statistics_questions)
    M['M4a-U8-01'] = _t(_position)
    M['M4a-U8-02'] = _t(_position)
    M['M4a-U8-03'] = _t(_position)
    M['M4a-U8-04'] = _t(_position)
    M['M4a-U9-01'] = _t(B.multi_digit_mul, 100, 999, 10, 99)
    M['M4a-U9-02'] = _t(_quantity_relation, 'mix')
    M['M4a-U9-03'] = _t(B.area_rect, 30)
    M['M4a-U9-04'] = _t(B.statistics_questions)

    # 四下
    M['M4d-U1-01'] = _t(B.big_add, 1000, 99999)
    M['M4d-U1-02'] = _t(B.multi_digit_mul, 10, 99, 10, 99)
    M['M4d-U1-03'] = _t(B.order_of_operations, 20)
    M['M4d-U1-04'] = _t(B.order_of_operations, 20)
    M['M4d-U2-01'] = _t(_observe_solid)
    M['M4d-U3-01'] = _t(_operation_law, 'add')
    M['M4d-U3-02'] = _t(_operation_law, 'add')
    M['M4d-U3-03'] = _t(_operation_law, 'mul')
    M['M4d-U3-04'] = _t(_operation_law, 'mul')
    M['M4d-U4-01'] = _t(G.gen_concept, 'decimal_meaning')
    M['M4d-U4-02'] = _t(G.gen_concept, 'decimal_meaning')
    M['M4d-U4-03'] = _t(G.gen_concept, 'decimal_meaning')
    M['M4d-U4-04'] = _t(_compare_decimal)
    M['M4d-U4-05'] = _t(_decimal_point_move)
    M['M4d-U4-06'] = _t(B.decimal_ops, 2)
    M['M4d-U4-07'] = _t(B.unit_convert, [('米', '厘米', 100), ('千克', '克', 1000), ('升', '毫升', 1000)])
    M['M4d-U4-08'] = _t(_round_number)
    M['M4d-U4-09'] = _t(G.gen_concept, 'decimal_meaning')
    M['M4d-U5-01'] = _t(_triangle)
    M['M4d-U5-02'] = _t(_triangle)
    M['M4d-U5-03'] = _t(_triangle)
    M['M4d-U5-04'] = _t(_triangle)
    M['M4d-U5-05'] = _t(_triangle_angle_sum)
    M['M4d-U5-06'] = _t(_triangle_angle_sum)
    M['M4d-U6-01'] = _t(B.decimal_ops, 2)
    M['M4d-U6-02'] = _t(B.order_of_operations, 20)
    M['M4d-U6-03'] = _t(_operation_law, 'add')
    M['M4d-U7-01'] = _t(_symmetry)
    M['M4d-U7-02'] = _t(_symmetry)
    M['M4d-U8-01'] = _t(_average)
    M['M4d-U8-02'] = _t(B.statistics_questions)
    M['M4d-U9-01'] = _t(_nutrition)
    M['M4d-U10-01'] = _t(_chicken_rabbit)
    M['M4d-U11-01'] = _t(B.big_add, 1000, 99999)
    M['M4d-U11-02'] = _t(B.decimal_ops, 2)
    M['M4d-U11-03'] = _t(_triangle)
    M['M4d-U11-04'] = _t(_average)
    M['M4d-U11-05'] = _t(B.order_of_operations, 20)

    # 五上
    M['M5a-U1-01'] = _t(_observe_solid)
    M['M5a-U1-02'] = _t(_observe_solid)
    M['M5a-U1-03'] = _t(_observe_solid)
    M['M5a-U2-01'] = _t(B.decimal_ops, 1)
    M['M5a-U2-02'] = _t(B.decimal_ops, 2)
    M['M5a-U2-03'] = _t(_operation_law, 'mul')
    M['M5a-U2-04'] = _t(B.decimal_ops, 2)
    M['M5a-U2-05'] = _t(B.decimal_ops, 2)
    M['M5a-U3-01'] = _t(_decimal_divide, 1)
    M['M5a-U3-02'] = _t(_decimal_divide, 2)
    M['M5a-U3-03'] = _t(_decimal_divide, 2)
    M['M5a-U3-04'] = _t(_decimal_divide, 2)
    M['M5a-U4-01'] = _t(_symmetry)
    M['M5a-U4-02'] = _t(_symmetry)
    M['M5a-U4-03'] = _t(_rotation)
    M['M5a-U4-04'] = _t(_rotation)
    M['M5a-U4-05'] = _t(_symmetry)
    M['M5a-U5-01'] = _t(_letter_algebra)
    M['M5a-U5-02'] = _t(_letter_algebra)
    M['M5a-U5-03'] = _t(_letter_algebra)
    M['M5a-U5-04'] = _t(_letter_substitute)
    M['M5a-U5-05'] = _t(_letter_algebra)
    M['M5a-U5-06'] = _t(_letter_algebra)
    M['M5a-U6-01'] = _t(_parallelogram_area)
    M['M5a-U6-02'] = _t(_triangle_area)
    M['M5a-U6-03'] = _t(_trapezoid_area)
    M['M5a-U6-04'] = _t(_composite_area)
    M['M5a-U6-05'] = _t(_composite_area)
    M['M5a-U6-06'] = _t(_composite_area)
    M['M5a-U7-01'] = _t(_tessellation)
    M['M5a-U7-02'] = _t(_tessellation)
    M['M5a-U7-03'] = _t(_tessellation)
    M['M5a-U8-01'] = _t(G.gen_concept, 'probability')
    M['M5a-U8-02'] = _t(G.gen_concept, 'probability')
    M['M5a-U8-03'] = _t(G.gen_concept, 'probability')
    M['M5a-U8-04'] = _t(G.gen_concept, 'probability')
    M['M5a-U9-01'] = _t(_decimal_divide, 2)
    M['M5a-U9-02'] = _t(_quantity_relation, 'mix')
    M['M5a-U9-03'] = _t(_position)
    M['M5a-U9-04'] = _t(_composite_area)
    M['M5a-U9-05'] = _t(G.gen_concept, 'probability')
    M['M5a-U9-06'] = _t(_decimal_divide, 2)
    M['M5a-U9-07'] = _t(_tree_planting)

    # 五下
    M['M5d-U1-01'] = _t(_observe_solid)
    M['M5d-U2-01'] = _t(G.gen_concept, 'factor_multiple')
    M['M5d-U2-02'] = _t(G.gen_concept, 'factor_multiple')
    M['M5d-U2-03'] = _t(G.gen_concept, 'factor_multiple')
    M['M5d-U2-04'] = _t(G.gen_concept, 'factor_multiple')
    M['M5d-U2-05'] = _t(G.gen_concept, 'factor_multiple')
    M['M5d-U2-06'] = _t(G.gen_concept, 'factor_multiple')
    M['M5d-U3-01'] = _t(G.gen_concept, 'solid')
    M['M5d-U3-02'] = _t(_solid_area_volume, 'area')
    M['M5d-U3-03'] = _t(_solid_area_volume, 'volume')
    M['M5d-U3-04'] = _t(G.gen_concept, 'solid')
    M['M5d-U3-05'] = _t(G.gen_concept, 'solid')
    M['M5d-U3-06'] = _t(G.gen_concept, 'solid')
    M['M5d-U3-07'] = _t(_solid_area_volume, 'volume')
    M['M5d-U3-08'] = _t(_solid_area_volume, 'volume')
    M['M5d-U4-01'] = _t(_solid_area_volume, 'area')
    M['M5d-U5-01'] = _t(G.gen_concept, 'fraction_meaning')
    M['M5d-U5-02'] = _t(G.gen_concept, 'fraction_meaning')
    M['M5d-U5-03'] = _t(G.gen_concept, 'fraction_meaning')
    M['M5d-U5-04'] = _t(_fraction_equiv)
    M['M5d-U5-05'] = _t(_reduce_fraction)
    M['M5d-U5-06'] = _t(_gcd_lcm)
    M['M5d-U5-07'] = _t(_reduce_fraction)
    M['M5d-U5-08'] = _t(_common_denom)
    M['M5d-U5-09'] = _t(_gcd_lcm)
    M['M5d-U5-10'] = _t(_common_denom)
    M['M5d-U5-11'] = _t(_fraction_decimal)
    M['M5d-U5-12'] = _t(_fraction_equiv)
    M['M5d-U6-01'] = _t(_rotation)
    M['M5d-U6-02'] = _t(_rotation)
    M['M5d-U7-01'] = _t(B.fraction_add_sub, True, (4, 5, 6, 8, 10, 12))
    M['M5d-U7-02'] = _t(_fraction_unlike)
    M['M5d-U7-03'] = _t(_fraction_unlike)
    M['M5d-U7-04'] = _t(_fraction_unlike)
    M['M5d-U8-01'] = _t(_notify_fastest)
    M['M5d-U9-01'] = _t(B.statistics_questions)
    M['M5d-U9-02'] = _t(B.statistics_questions)
    M['M5d-U10-01'] = _t(_find_defective)
    M['M5d-U11-01'] = _t(B.fraction_add_sub, True, (4, 5, 6, 8, 10, 12))

    # 六上
    M['M6a-U1-01'] = _t(_position)
    M['M6a-U1-02'] = _t(_position)
    M['M6a-U1-03'] = _t(_position)
    M['M6a-U2-01'] = _t(_fraction_mul)
    M['M6a-U2-02'] = _t(_fraction_mul)
    M['M6a-U2-03'] = _t(_fraction_mul)
    M['M6a-U2-04'] = _t(_fraction_mul)
    M['M6a-U2-05'] = _t(_fraction_mul)
    M['M6a-U3-01'] = _t(_reciprocal)
    M['M6a-U3-02'] = _t(_fraction_div)
    M['M6a-U3-03'] = _t(_fraction_div)
    M['M6a-U3-04'] = _t(_fraction_div)
    M['M6a-U3-05'] = _t(_fraction_div)
    M['M6a-U4-01'] = _t(G.gen_concept, 'negative')
    M['M6a-U4-02'] = _t(G.gen_concept, 'negative')
    M['M6a-U4-03'] = _t(G.gen_concept, 'negative')
    M['M6a-U4-04'] = _t(G.gen_concept, 'negative')
    M['M6a-U5-01'] = _t(G.gen_concept, 'circle')
    M['M6a-U5-02'] = _t(_circle_calc, 'circumference')
    M['M6a-U5-03'] = _t(_circle_calc, 'area')
    M['M6a-U5-04'] = _t(_circle_calc, 'ring')
    M['M6a-U5-05'] = _t(G.gen_concept, 'circle')
    M['M6a-U5-06'] = _t(_circle_calc, 'area')
    M['M6a-U6-01'] = _t(B.statistics_questions)
    M['M6a-U6-02'] = _t(B.statistics_questions)
    M['M6a-U6-03'] = _t(B.statistics_questions)
    M['M6a-U7-01'] = _t(G.gen_concept, 'percent')
    M['M6a-U7-02'] = _t(_percent_calc)
    M['M6a-U7-03'] = _t(_percent_calc)
    M['M6a-U7-04'] = _t(_percent_calc)
    M['M6a-U7-05'] = _t(_percent_calc)
    M['M6a-U8-01'] = _t(_percent_calc)
    M['M6a-U9-01'] = _t(_fraction_mul)
    M['M6a-U9-02'] = _t(_circle_calc, 'area')
    M['M6a-U9-03'] = _t(_position)
    M['M6a-U9-04'] = _t(B.statistics_questions)
    M['M6a-U9-05'] = _t(_percent_calc)
    M['M6a-U9-06'] = _t(_pigeonhole)

    # 六下
    M['M6d-U1-01'] = _t(G.gen_concept, 'negative')
    M['M6d-U1-02'] = _t(G.gen_concept, 'negative')
    M['M6d-U2-01'] = _t(_percent_calc)
    M['M6d-U2-02'] = _t(_percent_calc)
    M['M6d-U2-03'] = _t(_percent_calc)
    M['M6d-U2-04'] = _t(_percent_calc)
    M['M6d-U2-05'] = _t(_percent_calc)
    M['M6d-U3-01'] = _t(_percent_calc)
    M['M6d-U4-01'] = _t(G.gen_concept, 'cylinder')
    M['M6d-U4-02'] = _t(_cylinder_calc, 'surface')
    M['M6d-U4-03'] = _t(_cylinder_calc, 'volume')
    M['M6d-U4-04'] = _t(_cylinder_calc, 'volume')
    M['M6d-U4-05'] = _t(G.gen_concept, 'cylinder')
    M['M6d-U4-06'] = _t(_cylinder_calc, 'cone')
    M['M6d-U4-07'] = _t(_cylinder_calc, 'volume')
    M['M6d-U4-08'] = _t(G.gen_concept, 'cylinder')
    M['M6d-U5-01'] = _t(G.gen_concept, 'ratio')
    M['M6d-U5-02'] = _t(G.gen_concept, 'ratio')
    M['M6d-U5-03'] = _t(_solve_proportion)
    M['M6d-U5-04'] = _t(G.gen_concept, 'ratio')
    M['M6d-U5-05'] = _t(G.gen_concept, 'ratio')
    M['M6d-U5-06'] = _t(_scale_calc)
    M['M6d-U5-07'] = _t(G.gen_concept, 'ratio')
    M['M6d-U5-08'] = _t(_solve_proportion)
    M['M6d-U5-09'] = _t(_solve_proportion)
    M['M6d-U6-01'] = _t(_solve_proportion)
    M['M6d-U7-01'] = _t(_pigeonhole)
    M['M6d-U7-02'] = _t(_pigeonhole)
    M['M6d-U7-03'] = _t(_pigeonhole)
    M['M6d-U8-01'] = _t(G.gen_concept, 'count_unit')
    M['M6d-U8-02'] = _t(B.order_of_operations, 30)
    M['M6d-U8-03'] = _t(_four_ops)
    M['M6d-U8-04'] = _t(_estimate)
    M['M6d-U8-05'] = _t(_four_ops)
    M['M6d-U8-06'] = _t(_letter_algebra)
    M['M6d-U8-07'] = _t(G.gen_concept, 'ratio')
    M['M6d-U8-08'] = _t(_circle_calc, 'area')
    M['M6d-U8-09'] = _t(_symmetry)
    M['M6d-U8-10'] = _t(_position)
    M['M6d-U8-11'] = _t(B.statistics_questions)
    M['M6d-U8-12'] = _t(_pigeonhole)
    M['M6d-U8-13'] = _t(B.unit_convert, [('千米', '米', 1000), ('升', '毫升', 1000)])
    M['M6d-U8-14'] = _t(_percent_calc)
    M['M6d-U8-15'] = _t(_percent_calc)
    M['M6d-U8-16'] = _t(_solve_proportion)
    return M
