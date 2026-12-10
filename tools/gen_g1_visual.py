#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成一年级数学「图文专项」200 道题与配套 SVG（含 SVG 动画）。
上册/下册各新增一个单元（4 条目 × 25 题），图片写入 question-bank/img/。
"""
import os, random, math

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(BASE, 'question-bank', 'img')
BANK = os.path.join(BASE, 'question-bank', 'g1-math.xml')
random.seed(20261208)

RED, GREEN, YELLOW, BLUE, PURPLE, ORANGE = '#e74c3c', '#2ecc71', '#f1c40f', '#3498db', '#9b59b6', '#e67e22'
INK, MUT = '#2b2b3a', '#8a8699'


def esc(s):
    return str(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def svg(w, h, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<rect width="{w}" height="{h}" fill="#ffffff"/>'
            f'<g font-family="system-ui,-apple-system,Segoe UI,sans-serif">{body}</g></svg>')


def apple(x, y, r=13, color=RED, anim=None):
    a = f'<animate attributeName="opacity" from="0" to="1" dur="0.45s" begin="{anim}s" fill="freeze"/>' if anim is not None else ''
    return (f'<g>{a}<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>'
            f'<path d="M{x} {y-r*0.9} q3 -7 9 -4" stroke="#2e7d32" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
            f'<ellipse cx="{x-r*0.35}" cy="{y-r*0.3}" rx="{r*0.28}" ry="{r*0.18}" fill="#ffffff" opacity="0.55"/></g>')


def pear(x, y, r=13, color='#a3c644'):
    return (f'<g><path d="M{x} {y-r*1.15} C{x-r*0.9} {y-r*0.5} {x-r*0.95} {y+r} {x} {y+r} '
            f'C{x+r*0.95} {y+r} {x+r*0.9} {y-r*0.5} {x} {y-r*1.15} Z" fill="{color}"/>'
            f'<path d="M{x} {y-r*1.1} q2 -7 8 -5" stroke="#2e7d32" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>')


def apples(n, animated=False):
    h = 140 if n <= 5 else 195
    body = []
    for i in range(n):
        r, c = divmod(i, 5)
        x, y = 40 + c * 44, 52 + r * 52
        body.append(apple(x, y, 13, RED, anim=(0.2 + i * 0.5) if animated else None))
    return svg(300, h, ''.join(body))


def two_rows(a, b):
    body = [f'<text x="8" y="24" font-size="12" fill="{MUT}">第一行</text>',
            f'<text x="8" y="146" font-size="12" fill="{MUT}">第二行</text>']
    for i in range(a):
        body.append(apple(40 + i * 40, 50))
    for i in range(b):
        body.append(pear(40 + i * 40, 120))
    return svg(300, 170, ''.join(body))


def shape(kind, x, y, s=22, color=BLUE, anim=None):
    a = f'<animate attributeName="opacity" from="0" to="1" dur="0.5s" begin="{anim}s" fill="freeze"/>' if anim is not None else ''
    if kind == 'circle':
        el = f'<circle cx="{x}" cy="{y}" r="{s}" fill="{color}"/>'
    elif kind == 'square':
        el = f'<rect x="{x-s}" y="{y-s}" width="{2*s}" height="{2*s}" fill="{color}" rx="3"/>'
    elif kind == 'triangle':
        el = f'<path d="M{x} {y-s*1.1} L{x+s*1.1} {y+s*0.85} L{x-s*1.1} {y+s*0.85} Z" fill="{color}"/>'
    else:
        el = f'<rect x="{x-s*1.2}" y="{y-s*0.7}" width="{2.4*s}" height="{1.4*s}" fill="{color}" rx="3"/>'
    return f'<g>{a}{el}</g>'


def shape_group(kind, n, color=BLUE):
    body = []
    for i in range(n):
        r, c = divmod(i, 5)
        body.append(shape(kind, 40 + c * 50, 46 + r * 60, 20, color))
    return svg(300, 78 + (n - 1) // 5 * 60, ''.join(body))


def mixed_shapes():
    body = [
        shape('circle', 60, 50, 18, RED), shape('triangle', 110, 50, 20, BLUE),
        shape('square', 160, 50, 18, PURPLE), shape('circle', 210, 50, 18, YELLOW),
        shape('triangle', 60, 112, 20, ORANGE), shape('square', 110, 112, 18, GREEN),
        shape('circle', 160, 112, 18, BLUE),
    ]
    return svg(280, 152, ''.join(body))


def clock(h, m, animated=False, to_h=None, to_m=None):
    cx = cy = 80
    body = [f'<circle cx="{cx}" cy="{cy}" r="70" fill="#fff" stroke="{INK}" stroke-width="3"/>']
    for i in range(12):
        ang = i * 30
        x1 = cx + 58 * math.sin(math.radians(ang)); y1 = cy - 58 * math.cos(math.radians(ang))
        x2 = cx + 64 * math.sin(math.radians(ang)); y2 = cy - 64 * math.cos(math.radians(ang))
        body.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{MUT}" stroke-width="2"/>')
    for num, ang in [('12', 0), ('3', 90), ('6', 180), ('9', 270)]:
        x = cx + 46 * math.sin(math.radians(ang)); y = cy - 46 * math.cos(math.radians(ang)) + 5
        body.append(f'<text x="{x:.1f}" y="{y:.1f}" font-size="14" fill="{INK}" text-anchor="middle">{num}</text>')
    ha, ma = (h % 12) * 30 + m * 0.5, m * 6
    if animated:
        ha2, ma2 = (to_h % 12) * 30 + to_m * 0.5, to_m * 6
        hour = (f'<line x1="{cx}" y1="{cy}" x2="{cx}" y2="{cy-34}" stroke="{INK}" stroke-width="5" stroke-linecap="round">'
                f'<animateTransform attributeName="transform" type="rotate" values="{ha} {cx} {cy};{ha2} {cx} {cy};{ha} {cx} {cy}" dur="4s" repeatCount="indefinite"/></line>')
        minute = (f'<line x1="{cx}" y1="{cy}" x2="{cx}" y2="{cy-54}" stroke="{RED}" stroke-width="3" stroke-linecap="round">'
                  f'<animateTransform attributeName="transform" type="rotate" values="{ma} {cx} {cy};{ma2} {cx} {cy};{ma} {cx} {cy}" dur="4s" repeatCount="indefinite"/></line>')
    else:
        hour = f'<line x1="{cx}" y1="{cy}" x2="{cx}" y2="{cy-34}" stroke="{INK}" stroke-width="5" stroke-linecap="round" transform="rotate({ha} {cx} {cy})"/>'
        minute = f'<line x1="{cx}" y1="{cy}" x2="{cx}" y2="{cy-54}" stroke="{RED}" stroke-width="3" stroke-linecap="round" transform="rotate({ma} {cx} {cy})"/>'
    body += [hour, minute, f'<circle cx="{cx}" cy="{cy}" r="4" fill="{INK}"/>']
    return svg(160, 160, ''.join(body))


def money(items):
    body, x = [], 18
    for kind, label in items:
        if kind == 'bill':
            body.append(f'<rect x="{x}" y="30" width="86" height="46" rx="5" fill="#eaf7ee" stroke="#2e7d32" stroke-width="2"/>')
            body.append(f'<text x="{x+43}" y="59" font-size="16" fill="#2e7d32" text-anchor="middle">{label}</text>')
            x += 96
        else:
            body.append(f'<circle cx="{x+26}" cy="54" r="24" fill="#fff8e1" stroke="#b8860b" stroke-width="2"/>')
            body.append(f'<text x="{x+26}" y="60" font-size="13" fill="#8a6d00" text-anchor="middle">{label}</text>')
            x += 60
    return svg(max(300, x + 12), 100, ''.join(body))


def sticks(tens, ones):
    body, x = [], 24
    for _ in range(tens):
        for i in range(10):
            body.append(f'<line x1="{x + i*3}" y1="36" x2="{x + i*3}" y2="104" stroke="#c98b3e" stroke-width="2"/>')
        body.append(f'<rect x="{x-6}" y="64" width="40" height="9" rx="4" fill="{ORANGE}" opacity="0.85"/>')
        x += 54
    for i in range(ones):
        body.append(f'<line x1="{x + i*8}" y1="46" x2="{x + i*8}" y2="104" stroke="#c98b3e" stroke-width="2"/>')
    return svg(max(300, x + ones * 8 + 20), 130, ''.join(body))


def ten_frame(a, b):
    body = []
    for gi, n in enumerate((a, b)):
        ox = 20 + gi * 140
        for r in range(2):
            for c in range(5):
                idx = r * 5 + c
                body.append(f'<rect x="{ox + c*24}" y="{30 + r*24}" width="24" height="24" fill="none" stroke="{MUT}" stroke-width="1.4"/>')
                if idx < n:
                    body.append(f'<circle cx="{ox + c*24 + 12}" cy="{30 + r*24 + 12}" r="8" fill={BLUE if gi == 0 else GREEN}/>')
    return svg(300, 110, ''.join(body))


def seq(shapes, animated=False):
    body = []
    for i, (kind, color) in enumerate(shapes):
        body.append(shape(kind, 34 + i * 44, 55, 16, color, anim=(0.2 + i * 0.5) if animated else None))
    return svg(300, 100, ''.join(body))


def row_figures(labels, colors):
    body = [f'<text x="18" y="20" font-size="12" fill="{MUT}">从左往右</text>']
    for i, (kind, color) in enumerate(zip(labels, colors)):
        x = 40 + i * 50
        body.append(shape(kind, x, 62, 17, color))
        body.append(f'<text x="{x}" y="100" font-size="12" fill="{INK}" text-anchor="middle">{i+1}</text>')
    return svg(300, 118, ''.join(body))


def save(name, content):
    with open(os.path.join(IMG_DIR, name), 'w', encoding='utf-8') as f:
        f.write(content)
    return 'img/' + name


def options(ans, cands):
    ans = int(ans)
    seen, out = {ans}, []
    for c in cands:
        c = int(c)
        if c < 0 or c in seen:
            continue
        seen.add(c); out.append(c)
        if len(out) == 3:
            break
    k = 1
    while len(out) < 3:
        n = ans + k
        k += 1
        if n not in seen:
            seen.add(n); out.append(n)
    opts = [ans] + out
    random.shuffle(opts)
    return opts, opts.index(ans) + 1


def near(ans, span=3):
    cands = []
    for d in range(1, span + 1):
        cands += [ans - d, ans + d]
    random.shuffle(cands)
    return cands


def q_xml(qid, stem, ans_text, distractor_values, note, img=None, numeric=True):
    if numeric:
        opts, idx = options(ans_text, distractor_values)
        texts = [str(o) for o in opts]
    else:
        pool = []
        for d in distractor_values:
            if d != ans_text and d not in pool:
                pool.append(d)
        if len(pool) < 3:
            raise ValueError(f'{qid} 干扰项不足：{distractor_values}（答案 {ans_text}）')
        opts = [ans_text] + pool[:3]
        random.shuffle(opts)
        idx = opts.index(ans_text) + 1
        texts = opts
    lines = [f'    <q id="{qid}" ans="{idx}" review="ok">', f'      <stem>{esc(stem)}</stem>']
    if img:
        lines.append(f'      <img src="{img}"/>')
    for o in texts:
        lines.append(f'      <o>{esc(o)}</o>')
    lines.append(f'      <note>{esc(note)}</note>')
    lines.append('    </q>')
    return '\n'.join(lines)


def build():
    os.makedirs(IMG_DIR, exist_ok=True)
    A1, A2, A3, A4 = [], [], [], []
    B1, B2, B3, B4 = [], [], [], []

    # ===== 上册 1：看图算加减（25） =====
    adds = [(3, 2), (4, 1), (5, 3), (6, 2), (7, 4), (8, 5), (9, 3), (2, 7), (6, 6), (8, 8)]
    for i, (a, b) in enumerate(adds):
        animated = i in (2, 5, 8)
        img = save(f'g1a-u8-01-{i+1:03d}.svg', apples(a + b, animated))
        stem = (f'看动画：先有 {a} 个苹果，又放进 {b} 个，一共有几个？' if animated
                else f'图中一共有几个苹果？（先有 {a} 个，又放进 {b} 个）')
        A1.append(q_xml(f'M1a-U8-01-{i+1:03d}', stem, a + b, near(a + b), f'{a} + {b} = {a + b}', img))
    subs = [(5, 2), (7, 3), (9, 4), (10, 6), (12, 5), (15, 7), (8, 3), (6, 2), (13, 6), (18, 9)]
    for i, (a, b) in enumerate(subs):
        img = save(f'g1a-u8-01-{11+i:03d}.svg', apples(a))
        A1.append(q_xml(f'M1a-U8-01-{11+i:03d}', f'盘子里原来有 {a} 个苹果，拿走 {b} 个，还剩几个？', a - b, near(a - b), f'{a} - {b} = {a - b}', img))
    for i, (expr, ans) in enumerate([('2 + 3 + 4', 9), ('10 - 3 - 2', 5), ('5 + 5 - 3', 7), ('12 - 4 + 2', 10), ('3 + 6 + 7', 16)]):
        A1.append(q_xml(f'M1a-U8-01-{21+i:03d}', f'算一算：{expr} = ？', ans, near(ans), f'按顺序计算：{expr} = {ans}'))

    # ===== 上册 2：比一比（25） =====
    for i, (a, b) in enumerate([(5, 3), (4, 6), (7, 2), (3, 8), (6, 6), (9, 4), (5, 8), (7, 5)]):
        img = save(f'g1a-u8-02-{i+1:03d}.svg', two_rows(a, b))
        if a == b:
            A2.append(q_xml(f'M1a-U8-02-{i+1:03d}', f'第一行有 {a} 个苹果，第二行有 {b} 个梨，哪一行多？', '一样多',
                            ['第一行多', '第二行多', '无法比较'], f'{a} 和 {b} 同样多', img, numeric=False))
        else:
            d = abs(a - b)
            word = '多' if a > b else '少'
            A2.append(q_xml(f'M1a-U8-02-{i+1:03d}', f'第一行有 {a} 个苹果，第二行有 {b} 个梨，第一行比第二行{word}几个？',
                            d, near(d), f'{max(a, b)} - {min(a, b)} = {d}', img))
    for i, (expr, ans) in enumerate([('7 ○ 9', '＜'), ('12 ○ 8', '＞'), ('15 ○ 15', '＝'), ('10 ○ 6', '＞'), ('4 ○ 11', '＜')]):
        A2.append(q_xml(f'M1a-U8-02-{9+i:03d}', f'比一比：{expr} 里应填什么？', ans,
                        ['＞', '＜', '＝', '不能比'], '开口朝大数，尖头朝小数', numeric=False))
    words = [('小红有 12 颗糖，小明有 7 颗，谁多？', '小红', ['小明', '一样多', '不知道']),
             ('8 比 20 少得多还是少一些？', '少得多', ['少一些', '多得多', '一样']),
             ('35 和 32 相比，35 比 32 怎么样？', '多一些', ['多得多', '少一些', '少得多']),
             ('下面哪个数最大？', '19', ['9', '15', '11']),
             ('下面哪个数最小？', '3', ['13', '30', '23'])]
    for i, (stem, ans, dis) in enumerate(words):
        A2.append(q_xml(f'M1a-U8-02-{14+i:03d}', stem, ans, dis, f'正确答案：{ans}', numeric=False))
    for i, (stem, ans) in enumerate([('把 6、2、9、4 从小到大排，第一个是几？', 2), ('把 6、2、9、4 从大到小排，第一个是几？', 9),
                                     ('5、8、3 中最大的是几？', 8), ('5、8、3 中最小的是几？', 3)]):
        A2.append(q_xml(f'M1a-U8-02-{19+i:03d}', stem, ans, near(ans), f'排序后找答案：{ans}'))
    for i, (stem, ans) in enumerate([('一共有 5 个苹果、3 个梨，苹果比梨多几个？', 2), ('小明有 4 支笔，小红有 9 支，两人相差几支？', 5),
                                     ('篮子里有 6 个红球、10 个白球，白球比红球多几个？', 4)]):
        A2.append(q_xml(f'M1a-U8-02-{23+i:03d}', stem, ans, near(ans), f'相差数 = 大数 - 小数 = {ans}'))

    # ===== 上册 3：认识图形（25） =====
    A3.append(q_xml('M1a-U8-03-001', '图中一共有几个三角形？', 2, [3, 1, 4], '数一数蓝色的三角形', save('g1a-u8-03-001.svg', mixed_shapes())))
    A3.append(q_xml('M1a-U8-03-002', '图中一共有几个圆形？', 3, [2, 4, 1], '红色、黄色、蓝色圆各一个', save('g1a-u8-03-002.svg', mixed_shapes())))
    A3.append(q_xml('M1a-U8-03-003', '图中一共有几个正方形？', 2, [1, 3, 4], '紫色和绿色两个正方形', save('g1a-u8-03-003.svg', mixed_shapes())))
    A3.append(q_xml('M1a-U8-03-004', '图中圆形的个数比三角形多几个？', 1, [2, 0, 3], '3 个圆 - 2 个三角形 = 1', save('g1a-u8-03-004.svg', mixed_shapes())))
    for i, kind, color, name in [(5, 'circle', BLUE, '圆形'), (6, 'triangle', ORANGE, '三角形'), (7, 'square', PURPLE, '正方形')]:
        A3.append(q_xml(f'M1a-U8-03-{i:03d}', f'图中一共有几个{name}？', 5, [4, 6, 3], '按顺序数，别漏数', save(f'g1a-u8-03-{i:03d}.svg', shape_group(kind, 5, color))))
    A3.append(q_xml('M1a-U8-03-008', '图中一共有几个圆形？', 7, [6, 8, 5], '第一行 5 个，第二行 2 个', save('g1a-u8-03-008.svg', shape_group('circle', 7, GREEN))))
    A3.append(q_xml('M1a-U8-03-009', '图中一共有几个三角形？', 8, [7, 9, 6], '第一行 5 个，第二行 3 个', save('g1a-u8-03-009.svg', shape_group('triangle', 8, RED))))
    A3.append(q_xml('M1a-U8-03-010', '第一行有 5 个正方形，第二行有 2 个圆形，一共有几个图形？', 7, [6, 8, 3], '5 + 2 = 7', save('g1a-u8-03-010.svg', mixed_shapes())))
    for i, (stem, ans, dis) in enumerate([
            ('下面哪个物体能滚动，而且不管怎么放都能滚？', '球', ['正方体', '长方体', '圆柱']),
            ('圆柱平放时会怎样？', '能滚动', ['不能滚动', '只能堆叠', '会跳起来']),
            ('正方体有几个面？', '6 个', ['4 个', '5 个', '8 个']),
            ('下面哪个物体不能滚动？', '正方体', ['球', '圆柱', '足球']),
            ('长方体有几个面？', '6 个', ['4 个', '5 个', '3 个'])]):
        A3.append(q_xml(f'M1a-U8-03-{11+i:03d}', stem, ans, dis, f'正确答案：{ans}', numeric=False))
    for i, (stem, ans) in enumerate([('三角形有几条边？', 3), ('正方形有几条边？', 4), ('长方形有几条边？', 4), ('圆有几条边？', 0), ('正方形和长方形都有几个角？', 4)]):
        A3.append(q_xml(f'M1a-U8-03-{16+i:03d}', stem, ans, near(ans), f'正确答案：{ans}'))
    for i, (stem, ans, dis) in enumerate([
            ('车轮是什么形状？', '圆形', ['正方形', '三角形', '长方形']),
            ('书本的封面是什么形状？', '长方形', ['圆形', '三角形', '正方形']),
            ('红领巾是什么形状？', '三角形', ['圆形', '正方形', '长方形']),
            ('魔方的一个面是什么形状？', '正方形', ['圆形', '三角形', '长方形']),
            ('硬币的面是什么形状？', '圆形', ['正方形', '三角形', '长方形'])]):
        A3.append(q_xml(f'M1a-U8-03-{21+i:03d}', stem, ans, dis, f'正确答案：{ans}', numeric=False))

    # ===== 上册 4：位置与顺序（25） =====
    sets = [(['circle', 'triangle', 'square', 'triangle', 'circle'], [RED, BLUE, PURPLE, ORANGE, GREEN]),
            (['square', 'circle', 'triangle', 'square', 'circle'], [BLUE, RED, GREEN, ORANGE, PURPLE])]
    for i in range(4):
        labels, colors = sets[i % 2]
        img = save(f'g1a-u8-04-{i+1:03d}.svg', row_figures(labels, colors))
        nth = 3 if i % 2 == 0 else 4
        ans = '三角形' if labels[nth - 1] == 'triangle' else '圆形'
        A4.append(q_xml(f'M1a-U8-04-{i+1:03d}', f'从左往右数，第 {nth} 个是什么图形？', ans,
                        ['圆形', '正方形', '三角形', '长方形'], f'从左边数到第 {nth} 个即可', img, numeric=False))
    for i in range(4):
        labels, colors = sets[(i + 1) % 2]
        img = save(f'g1a-u8-04-{5+i:03d}.svg', row_figures(labels, colors))
        pos = labels.index('triangle') + 1
        A4.append(q_xml(f'M1a-U8-04-{5+i:03d}', '三角形从左往右排第几？', pos, near(pos), '数一数它前面有几个图形', img))
    for i, (stem, ans, dis) in enumerate([
            ('小明的上面是什么？', '天花板', ['地板', '桌子', '书包']),
            ('书包在桌子的哪一面？', '上面', ['下面', '左边', '右边']),
            ('我们通常用哪只手写字？', '右手', ['左手', '左脚', '右脚']),
            ('排队时，小明前面有 3 人，他排第几？', '第 4', ['第 3', '第 5', '第 2']),
            ('书在桌子的上面，桌子在书的哪面？', '下面', ['上面', '左面', '右面']),
            ('从左数第 2 个是红球，它右边有几个球？（一共 5 个）', '3 个', ['2 个', '4 个', '1 个']),
            ('太阳每天从哪边升起？', '东边', ['西边', '南边', '北边']),
            ('面对北方，你的右手在哪边？', '东边', ['西边', '南边', '北边']),
            ('小明坐在小红前面，小红坐在小明哪面？', '后面', ['前面', '左面', '右面']),
            ('把书放在桌子上面，桌子在书的哪面？', '下面', ['上面', '前面', '后面']),
            ('队伍从前往后数，小刚是第 3 个，他后面有 2 人，一共几人？', '5 人', ['4 人', '6 人', '3 人'])]):
        A4.append(q_xml(f'M1a-U8-04-{9+i:03d}', stem, ans, dis, f'正确答案：{ans}', numeric=False))
    for i, (stem, ans) in enumerate([('一排 6 人，从左数小红排第 2，她右边有几人？', 4), ('一排 7 人，小明排第 5，他左边有几人？', 4),
                                     ('从前往后数，小刚是第 3 个，他前面有几人？', 2), ('从后往前数，小丽是第 2 个，她后面有几人？', 1),
                                     ('队伍里一共 5 人，小华排最后，他前面有几人？', 4), ('一排 8 人，小亮从左数第 4，从右数第几？', 5)]):
        A4.append(q_xml(f'M1a-U8-04-{20+i:03d}', stem, ans, near(ans), '排队问题：减去自己就是另一边的人数'))

    # ===== 下册 1：100 以内的数（25） =====
    for i, (t, o) in enumerate([(3, 4), (2, 7), (4, 0)]):
        img = save(f'g1d-u8-01-{i+1:03d}.svg', sticks(t, o))
        ans = t * 10 + o
        B1.append(q_xml(f'M1d-U8-01-{i+1:03d}', f'图中有 {t} 捆小棒（每捆 10 根）和 {o} 根单根，一共有多少根？', ans, near(ans), f'{t} 个十和 {o} 个一合起来是 {ans}', img))
    for i, (a, b) in enumerate([(6, 3), (4, 8), (5, 5)]):
        img = save(f'g1d-u8-01-{4+i:03d}.svg', ten_frame(a, b))
        ans = a * 10 + b
        B1.append(q_xml(f'M1d-U8-01-{4+i:03d}', f'第一个十格阵有 {a} 个十，第二个有 {b} 个一，合起来是多少？', ans, near(ans), f'{a} 个十和 {b} 个一是 {ans}', img))
    for i, (stem, ans) in enumerate([('5 个十和 6 个一组成的数是多少？', 56), ('8 个十是多少？', 80), ('100 里面有几个十？', 10),
                                     ('76 里面有几个十和几个一？', '7 个十和 6 个一'), ('90 里面有几个十？', 9), ('4 个十和 9 个一组成的数是多少？', 49)]):
        if isinstance(ans, str):
            B1.append(q_xml(f'M1d-U8-01-{7+i:03d}', stem, ans, ['6 个十和 7 个一', '7 个一和 6 个十', '76 个十'], f'正确答案：{ans}', numeric=False))
        else:
            B1.append(q_xml(f'M1d-U8-01-{7+i:03d}', stem, ans, near(ans), f'正确答案：{ans}'))
    for i, (stem, ans) in enumerate([('六十三写作什么？', 63), ('四十八写作什么？', 48), ('90 读作什么？', '九十'), ('七十五读作什么？', '七十五'), ('100 读作什么？', '一百')]):
        if isinstance(ans, str):
            B1.append(q_xml(f'M1d-U8-01-{13+i:03d}', stem, ans, ['九零', '九', '九十零'], f'正确答案：{ans}', numeric=False))
        else:
            B1.append(q_xml(f'M1d-U8-01-{13+i:03d}', stem, ans, near(ans), f'正确答案：{ans}'))
    for i, (stem, ans) in enumerate([('68 ○ 86 里应填什么？', '＜'), ('70 ○ 69 里应填什么？', '＞'), ('99 ○ 100 里应填什么？', '＜'), ('45 ○ 45 里应填什么？', '＝')]):
        B1.append(q_xml(f'M1d-U8-01-{18+i:03d}', stem, ans, ['＞', '＜', '＝', '不能比'], '先比十位，再比个位', numeric=False))
    for i, (stem, ans) in enumerate([('30 + 20 = ？', 50), ('60 - 40 = ？', 20), ('50 + 8 = ？', 58), ('76 - 6 = ？', 70)]):
        B1.append(q_xml(f'M1d-U8-01-{22+i:03d}', stem, ans, near(ans), '整十数加减，先算十位'))

    # ===== 下册 2：认识钟表（25） =====
    idx = 0
    for h in range(1, 13):
        idx += 1
        img = save(f'g1d-u8-02-{idx:03d}.svg', clock(h, 0))
        B2.append(q_xml(f'M1d-U8-02-{idx:03d}', '钟面上现在是几时？', f'{h} 时',
                        [f'{h} 时半', f'{h % 12 + 1} 时', f'{(h - 2) % 12 + 1} 时'],
                        f'分针指向 12，时针指向 {h}，是 {h} 时', img, numeric=False))
    for h in range(1, 7):
        idx += 1
        img = save(f'g1d-u8-02-{idx:03d}.svg', clock(h, 30))
        B2.append(q_xml(f'M1d-U8-02-{idx:03d}', '钟面上现在是几时？', f'{h} 时半',
                        [f'{h} 时', f'{h + 1} 时', f'{h - 1} 时'],
                        f'分针指向 6，时针过 {h}，是 {h} 时半', img, numeric=False))
    for h in (3, 6, 9):
        idx += 1
        img = save(f'g1d-u8-02-{idx:03d}.svg', clock(h, 0, True, h, 30))
        B2.append(q_xml(f'M1d-U8-02-{idx:03d}', '看动画：分针走半圈后是几时？', f'{h} 时半',
                        [f'{h} 时', f'{h + 1} 时', f'{h - 1} 时'], f'分针走半圈是 30 分，所以是 {h} 时半', img, numeric=False))
    for i, (stem, ans, dis) in enumerate([('下面哪个时间表示「8 时半」？', '8:30', ['8:00', '3:08', '9:30']),
                                          ('分针指向 6 表示多少分？', '30 分', ['6 分', '12 分', '60 分']),
                                          ('1 时 = 多少分？', '60 分', ['30 分', '100 分', '12 分']),
                                          ('小明 7 时起床，8 时上学，中间经过几时？', '1 时', ['2 时', '3 时', '半时'])]):
        B2.append(q_xml(f'M1d-U8-02-{22+i:03d}', stem, ans, dis, f'正确答案：{ans}', numeric=False))

    # ===== 下册 3：人民币（25） =====
    for i, (items, fen, note) in enumerate([
            ([('bill', '1 元')], 100, '1 元 = 100 分'),
            ([('coin', '5 角')], 50, '5 角 = 50 分'),
            ([('coin', '1 角')], 10, '1 角 = 10 分'),
            ([('bill', '1 元'), ('coin', '5 角')], 150, '100 + 50 = 150 分'),
            ([('coin', '5 角'), ('coin', '1 角')], 60, '50 + 10 = 60 分'),
            ([('bill', '1 元'), ('coin', '5 角'), ('coin', '1 角')], 160, '100 + 50 + 10 = 160 分')]):
        img = save(f'g1d-u8-03-{i+1:03d}.svg', money(items))
        ans = f'{fen / 100:g} 元'
        B3.append(q_xml(f'M1d-U8-03-{i+1:03d}', '图中一共有多少钱？', ans,
                        ['2 元', '5 角', '1 角', '5 元'], note, img, numeric=False))
    for i in range(2):
        img = save(f'g1d-u8-03-{7+i:03d}.svg', money([('bill', '1 元'), ('coin', '5 角')]))
        B3.append(q_xml(f'M1d-U8-03-{7+i:03d}', '用 2 元买 1 元 5 角的东西，应找回多少钱？', '5 角',
                        ['1 元', '1 角', '2 元'], '200 - 150 = 50 分 = 5 角', img, numeric=False))
    for i in range(2):
        img = save(f'g1d-u8-03-{9+i:03d}.svg', money([('coin', '5 角'), ('coin', '1 角')]))
        B3.append(q_xml(f'M1d-U8-03-{9+i:03d}', '这些钱够买 8 角的一支铅笔吗？', '不够',
                        ['够', '正好', '剩很多'], '5 角 + 1 角 = 6 角 < 8 角', img, numeric=False))
    for i, (stem, ans) in enumerate([('1 元 = 多少角？', 10), ('1 角 = 多少分？', 10), ('10 角 = 多少元？', 1),
                                     ('100 分 = 多少元？', 1), ('3 元 = 多少角？', 30), ('50 角 = 多少元？', 5)]):
        B3.append(q_xml(f'M1d-U8-03-{11+i:03d}', stem, ans, near(ans), '1 元 = 10 角，1 角 = 10 分'))
    for i, (stem, ans) in enumerate([('一支铅笔 8 角，付 1 元，找回多少？', '2 角'), ('一本本子 2 元，付 5 元，找回多少？', '3 元'),
                                     ('一瓶水 3 元 5 角，付 5 元，找回多少？', '1 元 5 角'), ('一块橡皮 5 角，买 2 块要多少？', '1 元'),
                                     ('尺子 1 元 2 角，笔 8 角，一共多少？', '2 元')]):
        B3.append(q_xml(f'M1d-U8-03-{17+i:03d}', stem, ans, ['1 元', '2 角', '3 元', '5 角', '1 元 5 角', '2 元', '8 角'], f'正确答案：{ans}', numeric=False))
    for i, (stem, ans) in enumerate([('1 元 ○ 10 角 里填什么？', '＝'), ('5 角 ○ 1 元 里填什么？', '＜'),
                                     ('2 元 ○ 15 角 里填什么？', '＞'), ('9 角 ○ 1 元 里填什么？', '＜')]):
        B3.append(q_xml(f'M1d-U8-03-{22+i:03d}', stem, ans, ['＞', '＜', '＝', '不能比'], '先换成相同单位再比较', numeric=False))

    # ===== 下册 4：找规律（25） =====
    for i, (shapes, ans) in enumerate([
            ([('circle', RED), ('triangle', BLUE), ('circle', RED), ('triangle', BLUE), ('circle', RED)], '三角形'),
            ([('square', GREEN), ('square', GREEN), ('circle', ORANGE), ('square', GREEN), ('square', GREEN)], '圆形'),
            ([('circle', BLUE), ('circle', BLUE), ('circle', BLUE), ('triangle', PURPLE), ('circle', BLUE)], '圆形'),
            ([('triangle', RED), ('square', YELLOW), ('triangle', RED), ('square', YELLOW), ('triangle', RED)], '正方形')]):
        img = save(f'g1d-u8-04-{i+1:03d}.svg', seq(shapes))
        B4.append(q_xml(f'M1d-U8-04-{i+1:03d}', '按规律，下一个应该是什么图形？', ans,
                        ['圆形', '正方形', '三角形', '长方形'], '图形按规律重复出现', img, numeric=False))
    for i, shapes in enumerate([[('circle', RED), ('circle', RED), ('triangle', BLUE), ('circle', RED), ('circle', RED)],
                                [('square', GREEN), ('triangle', ORANGE), ('square', GREEN), ('triangle', ORANGE), ('square', GREEN)]]):
        img = save(f'g1d-u8-04-{5+i:03d}.svg', seq(shapes))
        B4.append(q_xml(f'M1d-U8-04-{5+i:03d}', '照这样排下去，再看 4 个，会出现几个三角形？', 2, [1, 3, 4], '每 3 个一循环，含 1 个三角形', img))
    for i, shapes in enumerate([[('circle', BLUE), ('triangle', RED), ('square', YELLOW), ('circle', BLUE), ('triangle', RED)],
                                [('square', PURPLE), ('circle', GREEN), ('circle', GREEN), ('square', PURPLE), ('circle', GREEN)]]):
        img = save(f'g1d-u8-04-{7+i:03d}.svg', seq(shapes, True))
        ans = '正方形' if i == 0 else '圆形'
        B4.append(q_xml(f'M1d-U8-04-{7+i:03d}', '看动画，第 6 个图形应该是什么？', ans,
                        ['圆形', '三角形', '正方形', '长方形'], '三个一组循环出现', img, numeric=False))
    for i, (stem, ans) in enumerate([('2、4、6、8、（ ）', 10), ('1、3、5、7、（ ）', 9), ('5、10、15、（ ）', 20),
                                     ('20、18、16、（ ）', 14), ('3、6、9、12、（ ）', 15)]):
        B4.append(q_xml(f'M1d-U8-04-{9+i:03d}', f'找规律填数：{stem}', ans, near(ans), '按规律每次增加或减少相同的数'))
    for i, (stem, ans, dis) in enumerate([('○ △ ○ △ ○（ ）', '△', ['○', '□', '☆']), ('□ □ ○ □ □ ○（ ）', '□', ['○', '△', '☆']),
                                          ('1、2、1、2、1、（ ）', '2', ['1', '3', '4']), ('A、B、A、B、（ ）', 'A', ['B', 'C', 'D']),
                                          ('10、9、8、7、（ ）', '6', ['5', '9', '10'])]):
        B4.append(q_xml(f'M1d-U8-04-{14+i:03d}', f'找规律：{stem}', ans, dis, f'正确答案：{ans}', numeric=False))
    for i, (stem, ans) in enumerate([('2、4、8、10 中不符合规律的是哪个？', 8), ('3、5、7、10 中不符合规律的是哪个？', 10),
                                     ('1、4、7、9 中不符合规律的是哪个？', 9), ('20、15、10、6 中不符合规律的是哪个？', 6),
                                     ('5、7、9、10 中不符合规律的是哪个？', 10), ('12、14、16、19 中不符合规律的是哪个？', 19),
                                     ('6、9、12、16 中不符合规律的是哪个？', 16)]):
        B4.append(q_xml(f'M1d-U8-04-{19+i:03d}', stem, ans, near(ans), '其他数都按相同规律变化'))

    groups = [('看图算加减', A1), ('比一比', A2), ('认识图形', A3), ('位置与顺序', A4),
              ('100 以内的数', B1), ('认识钟表', B2), ('人民币', B3), ('找规律', B4)]
    for name, lst in groups:
        if len(lst) != 25:
            raise SystemExit(f'条目「{name}」有 {len(lst)} 题，应为 25')

    def unit_xml(prefix, title, items):
        parts = [f'    <unit name="{title}" type="专项练习">']
        for i, (name, body) in enumerate(items):
            parts.append(f'      <topic id="{prefix}-U8-0{i+1}" name="{name}" qcount="25">')
            parts.append('\n'.join(body))
            parts.append('      </topic>')
        parts.append('    </unit>')
        return '\n'.join(parts) + '\n'

    up_xml = unit_xml('M1a', '八 图文专项（上）', groups[:4])
    down_xml = unit_xml('M1d', '八 图文专项（下）', groups[4:])

    text = open(BANK, encoding='utf-8').read()
    if 'M1a-U8-01' in text or 'M1d-U8-01' in text:
        raise SystemExit('题库里已存在 U8 专项单元，先删除旧单元再运行')
    first = text.index('  </book>')
    text = text[:first] + up_xml + text[first:]
    second = text.index('  </book>', first + len(up_xml) + 4)
    text = text[:second] + down_xml + text[second:]
    open(BANK, 'w', encoding='utf-8').write(text)
    print('题数 上=%d 下=%d 合计=%d' % (len(A1) + len(A2) + len(A3) + len(A4),
                                        len(B1) + len(B2) + len(B3) + len(B4),
                                        len(A1) + len(A2) + len(A3) + len(A4) + len(B1) + len(B2) + len(B3) + len(B4)))
    print('图片 %d 张' % len([f for f in os.listdir(IMG_DIR) if f.startswith('g1')]))


if __name__ == '__main__':
    build()
