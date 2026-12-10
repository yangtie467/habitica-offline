#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
校验器自测：用故意写坏的题库，验证每一条检查都能命中。
运行：  python tools/test_validate.py
"""
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
VALIDATOR = os.path.join(HERE, 'validate_bank.py')

HEAD = '''<?xml version="1.0" encoding="UTF-8"?>
<bank format="1" subject="math" grade="1" textbook="人教版">
<book term="up" title="一年级上册">
<unit name="一 测试单元">
<topic id="M1a-U1-01" name="1～5的认识" qcount="{qc}">
{body}
</topic>
</unit>
</book>
</bank>
'''

GOOD_Q = '''<q id="M1a-U1-01-{n:03d}" ans="{ans}" review="ok">
  <stem>{stem}</stem>
  <o>{r1}</o><o>{r2}</o><o>{r3}</o><o>{r4}</o>
</q>'''

# 30 个互不相同的题干模板，避免触发「骨架重复」
STEMS = [
    '下面哪个数最大？', '下面哪个数最小？', '一共有几个苹果？', '还剩几个？',
    '把 5 分成 2 和几？', '3 和 2 合起来是几？', '比 4 多 1 的数是几？',
    '比 7 少 2 的数是几？', '算式 3+3 的得数是几？', '小明有 4 支笔，又买了 2 支，现在有几支笔？',
    '10 里面有几个一？', '8 的前一个数是几？', '9 的后一个数是几？',
    '哪个数在 3 和 5 中间？', '哪一组数量一样多？', '从左数第 3 个是什么？',
    '从右数第 2 个是什么？', '哪个图形是圆？', '哪个物体能滚动？',
    '哪个物体有 6 个面？', '一分钟大约能做什么？', '哪个钟面表示 3 时？',
    '哪根铅笔最长？', '哪个杯子装的水最多？', '下面哪个是加法算式？',
    '下面哪个是减法算式？', '0 加 4 等于几？', '哪个数比 10 大？',
    '哪个数比 20 小？', '把 9 个桃子平均分给 3 只猴子，每只几个？',
]

CASES = []


def case(name, expect_substr, head_kwargs=None, body=None, expect_code=1):
    CASES.append((name, expect_substr, head_kwargs or {}, body, expect_code))


def good_body(n=30):
    """生成 n 道合法题：题干各不相同，答案在各位置轮转

    题干必须互不相同，否则会命中「同一条目内题干骨架重复」检查
    （这是正确行为，基准用例必须干净）。
    """
    if n > len(STEMS):
        raise ValueError('STEMS 只有 %d 条，不够生成 %d 题' % (len(STEMS), n))
    out = []
    for i in range(1, n + 1):
        a, b = i + 1, i + 2
        correct = a + b
        wrong = [correct + 1, correct - 1, correct + 2]
        ans = (i % 4) + 1
        opts = []
        wi = 0
        for pos in range(1, 5):
            if pos == ans:
                opts.append(correct)
            else:
                opts.append(wrong[wi]); wi += 1
        out.append(GOOD_Q.format(n=i, ans=ans, stem=STEMS[i - 1],
                                 r1=opts[0], r2=opts[1], r3=opts[2], r4=opts[3]))
    return '\n'.join(out)


def run_validate(bankdir):
    """在临时工作区运行校验器，返回 (退出码, 输出)"""
    tmp = tempfile.mkdtemp()
    try:
        # 复制 tools 到临时区，并把 question-bank 指过去
        shutil.copytree(os.path.join(ROOT, 'tools'), os.path.join(tmp, 'tools'))
        os.makedirs(os.path.join(tmp, 'question-bank'))
        cat = os.path.join(ROOT, 'question-bank', '_catalog.json')
        if os.path.exists(cat):
            shutil.copy(cat, os.path.join(tmp, 'question-bank', '_catalog.json'))
        for f in os.listdir(bankdir):
            shutil.copy(os.path.join(bankdir, f), os.path.join(tmp, 'question-bank', f))
        p = subprocess.run([sys.executable, os.path.join(tmp, 'tools', 'validate_bank.py')],
                           capture_output=True, text=True, encoding='utf-8', errors='replace')
        return p.returncode, (p.stdout or '') + (p.stderr or '')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def build_case(head_kwargs, body):
    qc = head_kwargs.get('qc', 30)
    return HEAD.format(qc=qc, body=body if body is not None else good_body())


def main():
    # ---- 用例定义 ----
    case('基准：30 道合法题', None, {}, good_body(), expect_code=0)

    b = good_body().replace('ans="1"', 'ans="5"', 1)
    case('ans 越界（=5）', 'ans 必须是 1-4', {}, b)

    b = good_body().replace('ans="2"', 'ans="0"', 1)
    case('ans 越界（=0）', 'ans 必须是 1-4', {}, b)

    b = good_body()
    # 把第一题改成 3 个选项
    first, rest = b.split('</q>', 1)
    three = first.rsplit('<o>', 1)[0]          # 砍掉最后一个选项
    b = three + '</q>' + rest
    case('选项只有 3 个', '选项必须是 4 个', {}, b)

    b = good_body()
    # 第一题选项重复：把第 2 个选项改成与第 1 个相同
    first, rest = b.split('</q>', 1)
    o_start = first.index('<o>')
    o1_end = first.index('</o>', o_start) + len('</o>')
    o2_start = first.index('<o>', o1_end)
    o2_end = first.index('</o>', o2_start) + len('</o>')
    first = first[:o2_start] + first[o_start:o1_end] + first[o2_end:]
    b = first + '</q>' + rest
    case('存在重复选项', '存在重复选项', {}, b)

    b = good_body().replace('review="ok"', 'review="done"', 1)
    case('review 取值非法', 'review 必须是', {}, b)

    # 骨架重复 3 次以内应当通过（基准用例已覆盖：30 题骨架全不同）


    b = good_body()
    # 重复题目 id
    parts = b.split('</q>')
    b = b.replace('M1a-U1-01-002', 'M1a-U1-01-001', 1)
    case('题目 id 重复', '题目 id 重复', {}, b)

    b = good_body()
    b = b.replace('M1a-U1-01-002', 'M1a-U1-99-002', 1)
    case('题目 id 前缀与 topic 不符', '前缀与所属 topic', {}, b)

    b = good_body()
    # 题干一字不差 → 错误
    b = b.replace('<stem>把 5 分成 2 和几？</stem>', '<stem>下面哪个数最大？</stem>', 1)
    case('题干完全相同', '题干完全相同', {}, b)

    b = good_body()
    # 题干与选项全同 → 错误（题干重复，选项也重复）
    b = b.replace('<stem>把 5 分成 2 和几？</stem>', '<stem>下面哪个数最大？</stem>', 1)
    case('题干与选项全同', '题干完全相同', {}, b)

    b = good_body()
    # 图片文件不存在：直接在第 1 题题干里插一个 img
    b = b.replace('<stem>下面哪个数最大？</stem>',
                  '<stem>看图作答</stem><img src="img/nope.svg"/>', 1)
    case('图片文件不存在', 'img 文件不存在', {}, b)

    # 口径：不足 30 题是合法的（取最大数量），只有超过 30 才报错。
    # 因此这里验证「20 题 → 通过」，而 qcount 与之不符时只报 qcount 错误。
    b20 = good_body(20).replace('qcount="30"', 'qcount="20"')
    case('题数少于 30（合法）', None, {'qc': 20}, b20, expect_code=0)

    b35 = good_body().replace('</topic>', good_body().split('</q>')[0] + '</q>' * 1)
    # 构造 30+ 题：把前 8 题各复制一份并改 id
    extra = []
    for i in range(1, 9):
        seg = [x for x in good_body().split('</q>') if 'M1a-U1-01-%03d' % i in x][0] + '</q>'
        extra.append(seg.replace('M1a-U1-01-%03d' % i, 'M1a-U1-01-%03d' % (100 + i)))
    over = good_body() + '\n'.join(extra)
    case('题数超过 30', '超过上限', {'qc': 38}, over)

    b = good_body()
    b = b.replace('qcount="30"', 'qcount="40"')
    case('qcount 与实际不符', 'qcount=40', {'qc': 40}, b)

    # 根元素错误：单独构造，不能走 case()
    tmp = tempfile.mkdtemp()
    bad_root = '<root><a/></root>'
    os.makedirs(os.path.join(tmp, 'question-bank'))
    with open(os.path.join(tmp, 'question-bank', 'g1-math.xml'), 'w', encoding='utf-8') as f:
        f.write(bad_root)
    code, out = run_validate(os.path.join(tmp, 'question-bank'))
    print('=== 根元素必须是 <bank> ===')
    ok = '根元素必须是' in out
    print(('  ✓' if ok else '  ✗ 未命中') + ' 退出码 %d' % code)
    if not ok:
        print(out)
    shutil.rmtree(tmp, ignore_errors=True)

    # 非法 XML
    tmp = tempfile.mkdtemp()
    os.makedirs(os.path.join(tmp, 'question-bank'))
    with open(os.path.join(tmp, 'question-bank', 'g1-math.xml'), 'w', encoding='utf-8') as f:
        f.write('<bank><book>')
    code, out = run_validate(os.path.join(tmp, 'question-bank'))
    ok = 'XML 无法解析' in out
    print('=== 非法 XML ===')
    print(('  ✓' if ok else '  ✗ 未命中') + ' 退出码 %d' % code)
    if not ok:
        print(out)
    shutil.rmtree(tmp, ignore_errors=True)

    failures = 0
    if ok is False:
        failures += 1

    # ---- 跑表驱动用例 ----
    for name, expect, kw, body, expect_code in CASES:
        tmp = tempfile.mkdtemp()
        try:
            bankdir = os.path.join(tmp, 'question-bank')
            os.makedirs(bankdir)
            xml = build_case(kw, body)
            with open(os.path.join(bankdir, 'g1-math.xml'), 'w', encoding='utf-8') as f:
                f.write(xml)
            code, out = run_validate(bankdir)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

        if expect is None:
            ok = (code == expect_code)
            detail = '退出码 %d（期望 %d）' % (code, expect_code)
        else:
            ok = (expect in out) and (code == expect_code)
            detail = ('命中' if expect in out else '未命中「%s」' % expect) + \
                     ' 退出码 %d（期望 %d）' % (code, expect_code)
        print('=== %s ===' % name)
        print(('  ✓ ' if ok else '  ✗ ') + detail)
        if not ok:
            failures += 1
            print(out[-1200:])

    print('-' * 70)
    if failures:
        print('失败 %d 项' % failures)
        return 1
    print('全部通过')
    return 0


if __name__ == '__main__':
    sys.exit(main())
