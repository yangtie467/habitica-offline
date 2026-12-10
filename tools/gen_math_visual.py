#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""给 2-6 年级数学每册追加「图文专项」单元（3 条目 × 10 题 = 30 题/册），配 SVG 图。"""
import os, math, random

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QB = os.path.join(BASE, 'question-bank')
IMG = os.path.join(QB, 'img')
rng = random.Random(20261210)
INK, MUT, BLUE, RED, GREEN, ORANGE, PURPLE, PINK = '#2b2b3a', '#8a8699', '#3498db', '#e74c3c', '#2ecc71', '#e67e22', '#9b59b6', '#ff8fb1'


def S(w, h, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<rect width="{w}" height="{h}" fill="#ffffff"/>'
            f'<g font-family="system-ui,-apple-system,Segoe UI,sans-serif">{body}</g></svg>')


def save(name, content):
    with open(os.path.join(IMG, name), 'w', encoding='utf-8') as f:
        f.write(content)
    return 'img/' + name


def esc(s):
    return str(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def q(stem, ans, opts, note, img=None):
    a = str(ans)
    o = []
    for x in opts:
        t = str(x)
        if t != a and t not in o:
            o.append(t)
    filler = ['无法确定', '以上都不对', '都不正确']
    i = 0
    while len(o) < 3:
        f = filler[i % 3]
        i += 1
        if f != a and f not in o:
            o.append(f)
    return {'stem': stem, 'ans': a, 'opts': o[:3] + [a], 'note': note, 'img': img}


def dis(ans, k=1):
    return [ans + k, max(0, ans - k), ans + 2 * k, ans + 10]


# ---------- 图形 ----------
def grid_items(rows, cols, kind='apple', color=RED):
    W, H = 40 + cols * 34, 30 + rows * 34
    body = []
    for r in range(rows):
        for c in range(cols):
            x, y = 26 + c * 34, 26 + r * 34
            if kind == 'apple':
                body.append(f'<circle cx="{x}" cy="{y}" r="11" fill="{color}"/>')
                body.append(f'<path d="M{x} {y-10} q2 -5 6 -3" stroke="#2e7d32" stroke-width="2" fill="none"/>')
            elif kind == 'star':
                pts = []
                for i in range(10):
                    rr = 11 if i % 2 == 0 else 5
                    a = -math.pi / 2 + i * math.pi / 5
                    pts.append(f'{x + rr*math.cos(a):.1f},{y + rr*math.sin(a):.1f}')
                body.append(f'<polygon points="{" ".join(pts)}" fill="{ORANGE}"/>')
            else:
                body.append(f'<rect x="{x-10}" y="{y-10}" width="20" height="20" rx="3" fill="{BLUE}"/>')
    return S(W, H, ''.join(body))


def sticks(tens, ones):
    body, x = [], 20
    for _ in range(tens):
        for i in range(10):
            body.append(f'<line x1="{x+i*3}" y1="30" x2="{x+i*3}" y2="90" stroke="#c98b3e" stroke-width="2"/>')
        body.append(f'<rect x="{x-6}" y="55" width="40" height="8" rx="4" fill="{ORANGE}" opacity="0.85"/>')
        x += 52
    for i in range(ones):
        body.append(f'<line x1="{x+i*8}" y1="40" x2="{x+i*8}" y2="90" stroke="#c98b3e" stroke-width="2"/>')
    return S(max(300, x + ones * 8 + 20), 110, ''.join(body))


def clock_fig(h, m):
    cx = cy = 80
    body = [f'<circle cx="80" cy="80" r="70" fill="#fff" stroke="{INK}" stroke-width="3"/>']
    for i in range(12):
        a = i * 30
        body.append(f'<line x1="{cx+58*math.sin(math.radians(a)):.1f}" y1="{cy-58*math.cos(math.radians(a)):.1f}" x2="{cx+64*math.sin(math.radians(a)):.1f}" y2="{cy-64*math.cos(math.radians(a)):.1f}" stroke="{MUT}" stroke-width="2"/>')
    for num, a in [('12', 0), ('3', 90), ('6', 180), ('9', 270)]:
        body.append(f'<text x="{cx+46*math.sin(math.radians(a)):.1f}" y="{cy-46*math.cos(math.radians(a))+5:.1f}" font-size="14" fill="{INK}" text-anchor="middle">{num}</text>')
    body.append(f'<line x1="{cx}" y1="{cy}" x2="{cx}" y2="{cy-34}" stroke="{INK}" stroke-width="5" stroke-linecap="round" transform="rotate({(h%12)*30+m*0.5} {cx} {cy})"/>')
    body.append(f'<line x1="{cx}" y1="{cy}" x2="{cx}" y2="{cy-54}" stroke="{RED}" stroke-width="3" stroke-linecap="round" transform="rotate({m*6} {cx} {cy})"/>')
    body.append(f'<circle cx="{cx}" cy="{cy}" r="4" fill="{INK}"/>')
    return S(160, 160, ''.join(body))


def number_line(lo, hi, ticks, mark):
    body = [f'<line x1="20" y1="50" x2="300" y2="50" stroke="{INK}" stroke-width="2"/>']
    for i in range(ticks + 1):
        v = lo + (hi - lo) * i / ticks
        x = 20 + 280 * i / ticks
        body.append(f'<line x1="{x:.1f}" y1="44" x2="{x:.1f}" y2="56" stroke="{INK}" stroke-width="2"/>')
        body.append(f'<text x="{x:.1f}" y="76" font-size="11" fill="{MUT}" text-anchor="middle">{round(v,1)}</text>')
    if mark is not None:
        x = 20 + 280 * (mark - lo) / (hi - lo)
        body.append(f'<circle cx="{x:.1f}" cy="50" r="5" fill="{RED}"/>')
    return S(320, 90, ''.join(body))


def rect_fig(w, h):
    body = [f'<rect x="50" y="25" width="{w}" height="{h}" fill="#eaf2fb" stroke="{BLUE}" stroke-width="3"/>',
            f'<text x="{50+w/2}" y="18" font-size="13" fill="{INK}" text-anchor="middle">{w//10} 厘米</text>',
            f'<text x="42" y="{25+h/2}" font-size="13" fill="{INK}" text-anchor="end">{h//10} 厘米</text>']
    return S(260, 150, ''.join(body))


def tri_fig(a, h):
    body = [f'<polygon points="50,120 {50+a},120 50,{120-h}" fill="#eaf2fb" stroke="{BLUE}" stroke-width="3"/>',
            f'<line x1="50" y1="{120-h}" x2="50" y2="120" stroke="{RED}" stroke-dasharray="5 4" stroke-width="2"/>',
            f'<text x="{50+a/2}" y="138" font-size="13" fill="{INK}" text-anchor="middle">底 {a//10} 厘米</text>',
            f'<text x="58" y="{120-h/2}" font-size="13" fill="{INK}">高 {h//10} 厘米</text>']
    return S(270, 155, ''.join(body))


def para_fig(a, h):
    body = [f'<polygon points="60,120 {60+a},120 {40+a},{120-h} 40,{120-h}" fill="#eaf2fb" stroke="{BLUE}" stroke-width="3"/>',
            f'<line x1="40" y1="{120-h}" x2="40" y2="120" stroke="{RED}" stroke-dasharray="5 4" stroke-width="2"/>',
            f'<text x="{40+a/2}" y="138" font-size="13" fill="{INK}" text-anchor="middle">底 {a//10} 厘米</text>',
            f'<text x="48" y="{120-h/2}" font-size="13" fill="{INK}">高 {h//10} 厘米</text>']
    return S(290, 155, ''.join(body))


def trap_fig(a, b, h):
    body = [f'<polygon points="50,130 {50+a},130 {50+a-20},{130-h} {70},{130-h}" fill="#eaf2fb" stroke="{BLUE}" stroke-width="3"/>',
            f'<line x1="70" y1="{130-h}" x2="70" y2="130" stroke="{RED}" stroke-dasharray="5 4" stroke-width="2"/>',
            f'<text x="{70+a/2}" y="148" font-size="13" fill="{INK}" text-anchor="middle">下底 {a//10} 厘米</text>',
            f'<text x="{60+a/2}" y="{130-h-8}" font-size="13" fill="{INK}" text-anchor="middle">上底 {b//10} 厘米</text>',
            f'<text x="78" y="{130-h/2}" font-size="13" fill="{INK}">高 {h//10} 厘米</text>']
    return S(310, 165, ''.join(body))


def pie_fig(parts, colors, labels=None):
    cx = cy = 90
    total = sum(parts)
    start = -90
    body = []
    for i, (p, c) in enumerate(zip(parts, colors)):
        ang = p / total * 360
        end = start + ang
        x1 = cx + 70 * math.cos(math.radians(start)); y1 = cy + 70 * math.sin(math.radians(start))
        x2 = cx + 70 * math.cos(math.radians(end)); y2 = cy + 70 * math.sin(math.radians(end))
        large = 1 if ang > 180 else 0
        body.append(f'<path d="M{cx},{cy} L{x1:.1f},{y1:.1f} A70,70 0 {large} 1 {x2:.1f},{y2:.1f} Z" fill="{c}" stroke="#fff" stroke-width="2"/>')
        start = end
    return S(180, 180, ''.join(body))


def bar_fig(vals, labels, colors=None):
    W, H = 300, 180
    maxv = max(vals)
    body = []
    for i, (v, lab) in enumerate(zip(vals, labels)):
        x = 40 + i * 48
        h = int(v / maxv * 100)
        c = (colors or [BLUE])[i % len(colors or [BLUE])]
        body.append(f'<rect x="{x}" y="{130-h}" width="28" height="{h}" fill="{c}"/>')
        body.append(f'<text x="{x+14}" y="145" font-size="12" fill="{MUT}" text-anchor="middle">{lab}</text>')
        body.append(f'<text x="{x+14}" y="{130-h-4}" font-size="11" fill="{INK}" text-anchor="middle">{v}</text>')
    body.append(f'<line x1="30" y1="130" x2="285" y2="130" stroke="{MUT}" stroke-width="1.5"/>')
    return S(W, H, ''.join(body))


def angle_fig(deg, label=True):
    a = math.radians(deg)
    x2 = 40 + 120 * math.cos(a); y2 = 120 - 120 * math.sin(a)
    body = [f'<line x1="40" y1="120" x2="180" y2="120" stroke="{INK}" stroke-width="2"/>',
            f'<line x1="40" y1="120" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{BLUE}" stroke-width="3"/>',
            f'<path d="M80,120 A40,40 0 0 0 {40+40*math.cos(a):.1f},{120-40*math.sin(a):.1f}" fill="none" stroke="{RED}" stroke-width="2"/>']
    if label:
        body.append(f'<text x="{40+55*math.cos(a/2):.1f}" y="{120-55*math.sin(a/2)+4:.1f}" font-size="13" fill="{RED}">{deg}°</text>')
    return S(220, 150, ''.join(body))


def circle_fig(r):
    body = [f'<circle cx="100" cy="100" r="{r}" fill="#eaf2fb" stroke="{BLUE}" stroke-width="3"/>',
            f'<line x1="100" y1="100" x2="{100+r}" y2="100" stroke="{RED}" stroke-width="2"/>',
            f'<text x="{100+r/2}" y="94" font-size="13" fill="{INK}" text-anchor="middle">{r//10} 厘米</text>',
            f'<circle cx="100" cy="100" r="3" fill="{INK}"/>']
    return S(200, 200, ''.join(body))


def cylinder_fig(r, h):
    body = [f'<ellipse cx="110" cy="55" rx="{r}" ry="{r*0.35}" fill="#eaf2fb" stroke="{BLUE}" stroke-width="3"/>',
            f'<path d="M{110-r},55 v{h} a{r},{r*0.35} 0 0 0 {2*r},0 v-{h}" fill="#eaf2fb" stroke="{BLUE}" stroke-width="3"/>',
            f'<line x1="110" y1="55" x2="{110+r}" y2="55" stroke="{RED}" stroke-width="2"/>',
            f'<text x="{110+r/2}" y="47" font-size="12" fill="{INK}" text-anchor="middle">{r//10} 厘米</text>',
            f'<text x="{110+r+8}" y="{55+h/2}" font-size="12" fill="{INK}">高 {h//10} 厘米</text>']
    return S(230, 200, ''.join(body))


def cone_fig(r, h):
    body = [f'<path d="M110,30 L{110-r},120 A{r},{r*0.35} 0 0 0 {110+r},120 Z" fill="#eaf2fb" stroke="{BLUE}" stroke-width="3"/>',
            f'<line x1="110" y1="30" x2="{110+r}" y2="120" stroke="{RED}" stroke-dasharray="5 4" stroke-width="2"/>',
            f'<text x="{110+r/2+6}" y="80" font-size="12" fill="{INK}">{r//10} 厘米</text>']
    return S(230, 160, ''.join(body))


# ---------- 每册 30 题 ----------
def g2up():
    a = []
    items = []
    for rows, cols in [(2, 3), (3, 4), (2, 5), (4, 3), (3, 3), (2, 4)]:
        ans = rows * cols
        img = save(f'g2u-grid-{rows}x{cols}.svg', grid_items(rows, cols))
        items.append(q(f'每行有 {cols} 个苹果，一共 {rows} 行，一共有几个？', ans, dis(ans), f'{cols}×{rows}={ans}', img))
    items.append(q('5 个 4 相加是多少？', 20, dis(20), '5×4=20'))
    items.append(q('6 的 3 倍是多少？', 18, dis(18), '6×3=18'))
    items.append(q('把 18 个平均分成 3 份，每份几个？', 6, dis(6), '18÷3=6'))
    items.append(q('24 里面有几个 4？', 6, dis(6), '24÷4=6'))
    a.append(('看图列式', items))

    items = []
    for h, m in [(8, 0), (3, 30), (6, 0), (9, 30), (11, 0), (2, 30)]:
        ans = f'{h} 时' if m == 0 else f'{h} 时半'
        img = save(f'g2u-clock-{h}-{m}.svg', clock_fig(h, m))
        items.append(q('钟面上是几时？', ans, [f'{h} 时半' if m == 0 else f'{h} 时', f'{h+1 if h<12 else 1} 时', f'{h-1 if h>1 else 12} 时'], f'分针指向 {"12" if m==0 else "6"}', img))
    items.append(q('1 时 = 多少分？', 60, dis(60), '1 时 60 分'))
    items.append(q('分针走一圈是多少分？', 60, dis(60), '一圈 60 分'))
    items.append(q('从 7:30 到 8:00 经过多少分？', 30, dis(30), '30 分'))
    items.append(q('半小时是多少分？', 30, dis(30), '半小时 30 分'))
    a.append(('认识钟表', items))

    items = []
    for tens, ones in [(3, 4), (2, 5), (4, 2), (1, 8)]:
        ans = tens * 10 + ones
        img = save(f'g2u-sticks-{tens}-{ones}.svg', sticks(tens, ones))
        items.append(q(f'图中 {tens} 捆小棒和 {ones} 根单根，一共多少根？', ans, dis(ans), f'{tens} 个十和 {ones} 个一是 {ans}', img))
    for mark, lo, hi in [(6, 0, 10), (35, 0, 50), (72, 50, 100)]:
        img = save(f'g2u-line-{mark}.svg', number_line(lo, hi, 10, mark))
        items.append(q('数轴上红点表示的数是多少？', mark, dis(mark), f'红点位置是 {mark}', img))
    items.append(q('1 米 = 多少厘米？', 100, dis(100), '1 米 100 厘米'))
    items.append(q('一支铅笔长约 18（ ）', '厘米', ['米', '分米', '千米'], '铅笔长约 18 厘米'))
    items.append(q('500 厘米 = 多少米？', 5, dis(5), '500÷100=5 米'))
    a.append(('数与长度', items))
    return a


def g2down():
    a = []
    items = []
    for tens, ones in [(2, 7), (4, 0), (5, 6)]:
        ans = tens * 10 + ones
        img = save(f'g2d-sticks-{tens}-{ones}.svg', sticks(tens, ones))
        items.append(q(f'图中一共有多少根小棒？', ans, dis(ans), f'{tens} 个十和 {ones} 个一是 {ans}', img))
    for mark, lo, hi in [(45, 0, 100), (80, 50, 100)]:
        img = save(f'g2d-line-{mark}.svg', number_line(lo, hi, 10, mark))
        items.append(q('数轴上红点表示的数是多少？', mark, dis(mark), f'红点是 {mark}', img))
    items += [q('3456 里面有 3 个千和几个百？', 4, dis(4), '百位是 4'),
              q('比 4000 小 1 的数是多少？', 3999, dis(3999), '4000-1=3999'),
              q('5000 里面有几个百？', 50, dis(50), '5000÷100=50'),
              q('最大的三位数是多少？', 999, dis(999), '999'),
              q('一个数由 7 个千、2 个百、5 个一组成，这个数是？', 7205, dis(7205), '7205')]
    a.append(('万以内数', items))

    items = []
    for total, per in [(17, 5), (23, 4), (29, 6), (38, 7)]:
        ans = total // per; rem = total % per
        items.append(q(f'{total} 个桃子，每 {per} 个装一袋，最多装满几袋？', ans, dis(ans), f'{total}÷{per}={ans} 余 {rem}'))
    items += [q('一个数除以 7，余数最大是几？', 6, dis(6), '余数小于除数，最大 6'),
              q('22÷5 的余数是多少？', 2, dis(2), '5×4=20，22-20=2'),
              q('15÷4 的商是多少？', 3, dis(3), '4×3=12，商 3'),
              q('30÷8 的余数是多少？', 6, dis(6), '8×3=24，30-24=6'),
              q('在有余数的除法里，余数必须比除数怎样？', '小', ['大', '相等', '没关系'], '余数小于除数'),
              q('19 个苹果平均分给 4 人，每人几个？', 4, dis(4), '19÷4=4 余 3')]
    a.append(('有余数除法', items))

    items = [q('太阳从哪边升起？', '东边', ['西边', '南边', '北边'], '东边升起'),
             q('面对北方，右手在哪边？', '东边', ['西边', '南边', '北边'], '面北右东'),
             q('地图上通常上北下南，右边是什么方向？', '东', ['西', '南', '北'], '右东'),
             q('小明在小红的东面，小红在小明的哪面？', '西面', ['东面', '南面', '北面'], '方向相反'),
             q('数对 (3, 5) 表示第几列第几行？', '第 3 列第 5 行', ['第 5 列第 3 行', '第 3 行', '第 5 行'], '先列后行')]
    for i in range(5):
        items.append(q(f'用数对表示位置时，第 {i+2} 列第 {i+1} 行写作？', f'({i+2}, {i+1})', [f'({i+1}, {i+2})', f'({i+2}, {i+2})', f'({i+1}, {i+1})'], '先列后行'))
    a.append(('方向与位置', items))
    return a


def g3up():
    a = []
    items = []
    for w, h in [(8, 5), (9, 4), (7, 6), (10, 3)]:
        ans = 2 * (w + h)
        img = save(f'g3u-rect-{w}-{h}.svg', rect_fig(w * 20, h * 20))
        items.append(q(f'长 {w} 厘米、宽 {h} 厘米的长方形，周长是多少厘米？', ans, dis(ans), f'({w}+{h})×2={ans}', img))
    for s in [5, 6, 7]:
        ans = 4 * s
        img = save(f'g3u-square-{s}.svg', rect_fig(s * 20, s * 20))
        items.append(q(f'边长 {s} 厘米的正方形，周长是多少厘米？', ans, dis(ans), f'{s}×4={ans}', img))
    items += [q('长方形的对边有什么关系？', '相等', ['不相等', '互相垂直', '没关系'], '对边相等'),
              q('正方形的四条边有什么关系？', '都相等', ['两条相等', '都不相等', '对边相等'], '四边相等'),
              q('一个长方形长 10 厘米、宽 4 厘米，周长是多少？', 28, dis(28), '(10+4)×2=28')]
    a.append(('周长', items))

    items = []
    for num, den in [(1, 2), (1, 4), (3, 4), (2, 3)]:
        img = save(f'g3u-pie-{num}-{den}.svg', pie_fig([num, den - num], [BLUE, '#eef2f7']))
        items.append(q(f'图中涂色部分占整体的几分之几？', f'{num}/{den}', [f'{den-num}/{den}', f'{num}/{den+1}', f'1/{den}'], f'平均分成 {den} 份，涂 {num} 份', img))
    items += [q('1/2 + 1/2 = ？', '1', ['1/4', '2/4', '1/2'], '同分母相加'),
              q('3/7 - 1/7 = ？', '2/7', ['2/14', '4/7', '1/7'], '分母不变'),
              q('比较大小：1/3 ○ 1/5', '＞', ['＜', '＝', '无法比较'], '分子相同，分母小的分数大'),
              q('5/5 等于多少？', 1, ['0', '5', '1/5'], '等于 1'),
              q('一张纸对折 2 次，每份是几分之几？', '1/4', ['1/2', '1/3', '1/8'], '分成 4 份'),
              q('2/9 的分子是几？', 2, dis(2), '分子在上面')]
    a.append(('分数初步', items))

    items = []
    for deg in [30, 45, 60, 90, 120, 150]:
        img = save(f'g3u-angle-{deg}.svg', angle_fig(deg))
        kind = '锐角' if deg < 90 else ('直角' if deg == 90 else '钝角')
        items.append(q(f'图中的角是多少度？它是什么角？', f'{deg}°，{kind}', [f'{deg}°，锐角' if kind != '锐角' else f'{deg}°，钝角', f'{deg-10}°，{kind}', f'{deg+10}°，{kind}'], f'{deg}° 的角是{kind}', img))
    items += [q('1 个直角是多少度？', 90, dis(90), '直角 90°'),
              q('1 个平角是多少度？', 180, dis(180), '平角 180°'),
              q('三角形的内角和是多少度？', 180, dis(180), '内角和 180°'),
              q('一个角的两边越长，角会怎样？', '大小不变', ['变大', '变小', '不确定'], '角的大小与边长无关')]
    a.append(('角与线', items))
    return a


def g3down():
    a = []
    items = []
    for w, h in [(8, 5), (9, 4), (7, 6), (10, 3)]:
        ans = w * h
        img = save(f'g3d-rect-{w}-{h}.svg', rect_fig(w * 20, h * 20))
        items.append(q(f'长 {w} 厘米、宽 {h} 厘米的长方形，面积是多少平方厘米？', ans, dis(ans), f'{w}×{h}={ans}', img))
    for s in [5, 6, 7]:
        ans = s * s
        img = save(f'g3d-square-{s}.svg', rect_fig(s * 20, s * 20))
        items.append(q(f'边长 {s} 厘米的正方形，面积是多少平方厘米？', ans, dis(ans), f'{s}×{s}={ans}', img))
    items += [q('1 平方米 = 多少平方分米？', 100, dis(100), '进率 100'),
              q('长方形的面积公式是什么？', '长×宽', ['(长+宽)×2', '长+宽', '边长×4'], '面积=长×宽'),
              q('周长和面积能直接比较大小吗？', '不能', ['能', '有时能', '一定相等'], '单位不同，不能比较')]
    a.append(('面积', items))

    items = []
    for mark, lo, hi in [(0.7, 0, 1), (1.3, 1, 2), (2.6, 2, 3)]:
        img = save(f'g3d-line-{str(mark).replace(".","_")}.svg', number_line(lo, hi, 10, mark))
        items.append(q('数轴上红点表示的数是多少？', mark, [round(mark + 0.1, 1), round(mark - 0.1, 1), round(mark + 1, 1)], f'红点是 {mark}', img))
    items += [q('0.5 读作什么？', '零点五', ['五', '零点零五', '五分'], '读作零点五'),
              q('3 元 5 角写成小数是多少元？', '3.5 元', ['3.05 元', '35 元', '0.35 元'], '5 角=0.5 元'),
              q('0.7 + 0.2 = ？', '0.9', ['0.09', '9', '0.5'], '小数点对齐'),
              q('1.2 - 0.5 = ？', '0.7', ['0.6', '1.7', '0.07'], '1.2-0.5=0.7'),
              q('比较大小：0.8 ○ 0.80', '＝', ['＞', '＜', '无法比较'], '末尾添 0 大小不变'),
              q('0.3 × 10 = ？', 3, dis(3), '小数点右移一位'),
              q('5.6 ÷ 10 = ？', '0.56', ['56', '0.056', '5.60'], '小数点左移一位')]
    a.append(('小数初步', items))

    items = []
    items += [q('一年有几个月？', 12, dis(12), '12 个月'),
              q('平年二月有多少天？', 28, dis(28), '平年 28 天'),
              q('闰年二月有多少天？', 29, dis(29), '闰年 29 天'),
              q('平年全年有多少天？', 365, dis(365), '365 天'),
              q('闰年全年有多少天？', 366, dis(366), '366 天'),
              q('9 月有多少天？', 30, dis(30), '9 月 30 天'),
              q('一年有几个季度？', 4, dis(4), '4 个季度'),
              q('下午 3 时用 24 时计时法表示是？', '15 时', ['3 时', '13 时', '18 时'], '3+12=15'),
              q('20 时是晚上几时？', '8 时', ['10 时', '9 时', '7 时'], '20-12=8'),
              q('从上午 8 时到下午 2 时经过几小时？', 6, dis(6), '14-8=6')]
    a.append(('年月日', items))
    return a


def g4up():
    a = []
    items = []
    for deg in [45, 60, 90, 120, 135, 150]:
        img = save(f'g4u-angle-{deg}.svg', angle_fig(deg))
        kind = '锐角' if deg < 90 else ('直角' if deg == 90 else '钝角')
        items.append(q('图中的角是多少度？', f'{deg}°', [f'{deg-15}°', f'{deg+15}°', f'{deg-30}°'], f'{deg}°', img))
    items += [q('1 个周角是多少度？', 360, dis(360), '周角 360°'),
              q('钟面上 3 时整，时针和分针成什么角？', '直角', ['锐角', '钝角', '平角'], '3 时成 90°'),
              q('量角器的中心要和角的什么重合？', '顶点', ['一条边', '另一条边', '中间'], '中心对顶点'),
              q('两个 45° 的角拼成什么角？', '直角', ['锐角', '钝角', '平角'], '45+45=90')]
    a.append(('角的度量', items))

    items = []
    for a0, h0 in [(6, 4), (8, 5), (10, 6)]:
        img = save(f'g4u-para-{a0}-{h0}.svg', para_fig(a0 * 18, h0 * 18))
        items.append(q('图中平行四边形的底和高分别是多少？', f'底 {a0} 厘米，高 {h0} 厘米', [f'底 {h0} 厘米，高 {a0} 厘米', f'底 {a0} 厘米，高 {a0} 厘米', f'底 {h0} 厘米，高 {h0} 厘米'], '底是水平边，高是垂直距离', img))
    for a0, b0, h0 in [(10, 6, 5), (12, 8, 6)]:
        img = save(f'g4u-trap-{a0}-{b0}.svg', trap_fig(a0 * 18, b0 * 18, h0 * 18))
        items.append(q('图中梯形的上底、下底和高分别是多少？', f'上底 {b0}，下底 {a0}，高 {h0}', [f'上底 {a0}，下底 {b0}，高 {h0}', f'上底 {b0}，下底 {h0}，高 {a0}', f'上底 {h0}，下底 {a0}，高 {b0}'], '平行的两边是底', img))
    items += [q('只有一组对边平行的四边形叫什么？', '梯形', ['平行四边形', '长方形', '正方形'], '梯形'),
              q('两组对边分别平行的四边形叫什么？', '平行四边形', ['梯形', '三角形', '圆'], '平行四边形'),
              q('平行四边形容易怎样？', '变形', ['断裂', '变圆', '变方'], '不稳定'),
              q('从三角形一个顶点到对边的垂线段叫什么？', '高', ['底', '中线', '角平分线'], '高'),
              q('长方形有几个直角？', 4, dis(4), '4 个')]
    a.append(('平行四边形与梯形', items))

    items = []
    img = save('g4u-bar-1.svg', bar_fig([15, 25, 20, 30], ['一班', '二班', '三班', '四班']))
    items += [q('条形统计图中，人数最多的是哪个班？', '四班', ['一班', '二班', '三班'], '四班 30 人最多', img)]
    img2 = save('g4u-bar-2.svg', bar_fig([12, 18, 24], ['苹果', '香蕉', '橘子']))
    items += [q('喜欢橘子的比喜欢苹果的多几人？', 12, dis(12), '24-12=12', img2)]
    items += [q('条形统计图用直条的高低表示什么？', '数量的多少', ['时间', '速度', '长度'], '直条越高数量越多'),
              q('统计表的主要作用是什么？', '整理和呈现数据', ['计算面积', '测量长度', '画图'], '整理数据'),
              q('要比较两组数据，用哪种统计图更合适？', '复式条形统计图', ['单式条形图', '扇形图', '折线图'], '复式便于比较'),
              q('一组数据 10、20、30 的平均数是多少？', 20, dis(20), '总和 60，60÷3=20'),
              q('平均数能反映一组数据的什么？', '整体水平', ['最大值', '最小值', '个数'], '整体水平'),
              q('数据 5、5、6、8 中，众数是几？', 5, dis(5), '5 出现两次')]
    a.append(('条形统计图', items))
    return a


def g4down():
    a = []
    items = []
    for mark in [0.25, 1.6, 2.85]:
        img = save(f'g4d-line-{str(mark).replace(".","_")}.svg', number_line(0, 3, 12, mark))
        items.append(q('数轴上红点表示的数是多少？', mark, [round(mark + 0.05, 2), round(mark - 0.05, 2), round(mark + 0.2, 2)], f'红点是 {mark}', img))
    items += [q('0.5 里面有几个 0.1？', 5, dis(5), '5 个'),
              q('3.06 中的 6 在什么位上？', '百分位', ['十分位', '个位', '千分位'], '百分位'),
              q('0.3 × 10 = ？', 3, dis(3), '右移一位'),
              q('5.6 ÷ 10 = ？', '0.56', ['56', '0.056', '5.60'], '左移一位'),
              q('7.8 的整数部分是几？', 7, dis(7), '7'),
              q('把 3/10 写成小数是？', '0.3', ['0.03', '3.0', '0.13'], '0.3'),
              q('12.5 - 2.5 = ？', 10, dis(10), '10')]
    a.append(('小数与数轴', items))

    items = []
    for a0, h0 in [(8, 5), (10, 6)]:
        img = save(f'g4d-tri-{a0}-{h0}.svg', tri_fig(a0 * 18, h0 * 18))
        items.append(q('图中三角形的底和高分别是多少？', f'底 {a0} 厘米，高 {h0} 厘米', [f'底 {h0}，高 {a0}', f'底 {a0}，高 {a0}', f'底 {h0}，高 {h0}'], '底是水平边，高是垂直距离', img))
    items += [q('三角形的内角和是多少度？', 180, dis(180), '180°'),
              q('三角形任意两边之和与第三边的关系？', '大于第三边', ['小于', '等于', '无关'], '两边之和大于第三边'),
              q('用 3、4、5 厘米的小棒能围成三角形吗？', '能', ['不能', '只能直角', '无法判断'], '3+4>5'),
              q('等边三角形有几条边相等？', 3, dis(3), '3 条'),
              q('等腰三角形有几条边相等？', 2, dis(2), '2 条'),
              q('三角形按角分可以分为哪三类？', '锐角、直角、钝角三角形', ['大、中、小', '等边、等腰、不等边', '长、短'], '按最大角分'),
              q('一个三角形有两个角是 60° 和 70°，第三个角是？', 50, dis(50), '180-60-70=50'),
              q('直角三角形两个锐角的和是多少度？', 90, dis(90), '180-90=90')]
    a.append(('三角形', items))

    items = [q('平均数 = ？', '总数÷个数', ['总数×个数', '最大数÷2', '总数+个数'], '总数除以份数')]
    for vals in [[12, 15, 18], [20, 24, 28, 32], [5, 9, 10, 12]]:
        ans = sum(vals) / len(vals)
        ans = int(ans) if float(ans).is_integer() else round(ans, 2)
        items.append(q(f'{ "、".join(map(str, vals)) } 的平均数是多少？', ans, dis(int(ans) if isinstance(ans, int) else int(ans), 2), f'总和 {sum(vals)}÷{len(vals)}={ans}'))
    items += [q('4 个数的平均数是 25，总和是多少？', 100, dis(100), '25×4=100'),
              q('一组数据中有一个特别大的数，平均数会怎样？', '变大', ['变小', '不变', '变 0'], '大数拉高平均数'),
              q('折线统计图最适合表示什么？', '数量的变化趋势', ['数量多少', '部分与整体', '面积'], '看变化'),
              q('扇形统计图表示什么？', '部分占整体的百分比', ['变化趋势', '具体数量', '长度'], '看占比'),
              q('数据 2、2、3、5 的众数是几？', 2, dis(2), '2 出现两次'),
              q('中位数是把数据怎样排列后找中间数？', '从小到大（或从大到小）', ['随便排', '按奇偶排', '按大小倒着'], '排序后找中间')]
    a.append(('平均数与统计图', items))
    return a


def g5up():
    a = []
    items = []
    for a0, h0 in [(6, 4), (8, 5), (10, 6)]:
        img = save(f'g5u-para-{a0}-{h0}.svg', para_fig(a0 * 16, h0 * 16))
        items.append(q('图中平行四边形的面积是多少平方厘米？', a0 * h0, dis(a0 * h0), f'{a0}×{h0}={a0*h0}', img))
    for a0, h0 in [(8, 5), (10, 6), (12, 4)]:
        img = save(f'g5u-tri-{a0}-{h0}.svg', tri_fig(a0 * 16, h0 * 16))
        items.append(q('图中三角形的面积是多少平方厘米？', a0 * h0 // 2, dis(a0 * h0 // 2), f'{a0}×{h0}÷2={a0*h0//2}', img))
    for a0, b0, h0 in [(10, 6, 5), (12, 8, 6), (14, 6, 4)]:
        img = save(f'g5u-trap-{a0}-{b0}-{h0}.svg', trap_fig(a0 * 14, b0 * 14, h0 * 14))
        items.append(q('图中梯形的面积是多少平方厘米？', (a0 + b0) * h0 // 2, dis((a0 + b0) * h0 // 2), f'({a0}+{b0})×{h0}÷2={(a0+b0)*h0//2}', img))
    items.append(q('平行四边形的面积公式是什么？', '底×高', ['(底+高)×2', '底×高÷2', '底+高'], '底×高'))
    a.append(('多边形面积', items))

    items = []
    for l, w, h in [(5, 4, 3), (6, 5, 2), (8, 5, 4)]:
        img = save(f'g5u-cuboid-{l}-{w}-{h}.svg', rect_fig(l * 18, w * 18))
        items.append(q(f'长 {l}、宽 {w}、高 {h} 厘米的长方体，体积是多少立方厘米？', l * w * h, dis(l * w * h), f'{l}×{w}×{h}={l*w*h}', img))
        items.append(q(f'长 {l}、宽 {w}、高 {h} 厘米的长方体，表面积是多少平方厘米？', 2 * (l * w + l * h + w * h), dis(2 * (l * w + l * h + w * h)), '2×(ab+ac+bc)'))
    items += [q('棱长 4 厘米的正方体体积是多少？', 64, dis(64), '4³=64'),
              q('1 立方分米 = 多少立方厘米？', 1000, dis(1000), '进率 1000'),
              q('体积和容积有什么区别？', '体积从外面量，容积从里面量', ['完全一样', '容积更大', '没有区别'], '测量位置不同'),
              q('正方体有几条棱？', 12, dis(12), '12 条')]
    a.append(('长方体与体积', items))

    items = []
    for mark, lo, hi in [(1.2, 1, 2), (2.7, 2, 3)]:
        img = save(f'g5u-line-{str(mark).replace(".","_")}.svg', number_line(lo, hi, 10, mark))
        items.append(q('数轴上红点表示的数是多少？', mark, [round(mark + 0.1, 1), round(mark - 0.1, 1), round(mark + 1, 1)], f'{mark}', img))
    items += [q('0.6 × 0.5 = ？', '0.3', ['0.03', '3', '0.11'], '先算 6×5=30，再点两位小数'),
              q('1.2 ÷ 0.4 = ？', 3, dis(3), '同时扩大 10 倍：12÷4=3'),
              q('3.25 × 4 = ？', 13, dis(13), '3.25×4=13'),
              q('小数乘法中，积的小数位数等于什么？', '两个因数小数位数之和', ['第一个因数位数', '第二个因数位数', '固定两位'], '位数相加'),
              q('一个数（0 除外）乘 0.5，积比原数怎样？', '小', ['大', '相等', '无法确定'], '乘小于 1 的数，积变小'),
              q('8.4 ÷ 0.7 = ？', 12, dis(12), '84÷7=12'),
              q('2.5 × 4 = ？', 10, dis(10), '25×4=100，两位小数→10'),
              q('0.125 × 8 = ？', 1, dis(1), '125×8=1000，三位小数→1')]
    a.append(('小数运算', items))
    return a


def g5down():
    a = []
    items = []
    for num, den in [(1, 2), (2, 3), (3, 4), (5, 8)]:
        img = save(f'g5d-pie-{num}-{den}.svg', pie_fig([num, den - num], [BLUE, '#eef2f7']))
        items.append(q('图中涂色部分占整体的几分之几？', f'{num}/{den}', [f'{den-num}/{den}', f'{num}/{den+1}', f'1/{den}'], f'分成 {den} 份，涂 {num} 份', img))
    items += [q('2/3 的分数单位是什么？', '1/3', ['1/2', '2/3', '1/6'], '分母是 3'),
              q('把 12/18 约成最简分数是？', '2/3', ['3/4', '6/9', '4/6'], '同时除以 6'),
              q('1/2 + 1/3 = ？', '5/6', ['2/5', '1/5', '2/6'], '通分'),
              q('5/6 - 1/3 = ？', '1/2', ['4/3', '1/3', '4/6'], '通分'),
              q('3/4 的分子分母同时乘 3 得多少？', '9/12', ['6/7', '9/4', '3/12'], '大小不变'),
              q('真分数的分子和分母有什么关系？', '分子小于分母', ['分子大于分母', '相等', '无关'], '真分数小于 1')]
    a.append(('分数', items))

    items = []
    for vals, labels in [([10, 20, 15, 25], ['一月', '二月', '三月', '四月']), ([30, 20, 35, 40], ['周一', '周二', '周三', '周四'])]:
        img = save('g5d-line-1.svg' if vals[0] == 10 else 'g5d-line-2.svg', bar_fig(vals, labels))
    items += [q('折线统计图主要表示什么？', '数量的变化趋势', ['部分与整体', '具体数量', '面积'], '看趋势'),
              q('单式折线统计图有几条折线？', 1, dis(1), '1 条'),
              q('复式折线统计图适合比较什么？', '两组数据的变化趋势', ['部分占比', '单一数量', '长度'], '两组变化'),
              q('数据 3、5、7、9 的平均数是？', 6, dis(6), '24÷4=6'),
              q('折线图中线越陡说明什么？', '变化越快', ['变化越慢', '没有变化', '数值越小'], '陡=变化快'),
              q('要表示某地一年气温变化，选哪种统计图？', '折线统计图', ['条形图', '扇形图', '统计表'], '看变化'),
              q('4 个数的平均数是 15，总和是多少？', 60, dis(60), '15×4=60'),
              q('平均数、中位数、众数都能反映什么？', '数据的集中趋势', ['最大值', '最小值', '个数'], '集中趋势')]
    a.append(('折线统计图', items))

    items = [q('12 的因数有几个？', 6, dis(6), '1、2、3、4、6、12'),
             q('下面哪个数是质数？', 7, ['9', '15', '21'], '7 只有 1 和本身'),
             q('下面哪个数是合数？', 15, ['2', '3', '5'], '15=3×5'),
             q('既是 2 的倍数又是 5 的倍数，个位是几？', 0, dis(0), '个位 0'),
             q('18 和 24 的最大公因数是？', 6, dis(6), '公因数 6'),
             q('6 和 8 的最小公倍数是？', 24, dis(24), '24'),
             q('1 是质数吗？', '不是', ['是', '有时是', '无法判断'], '1 既不是质数也不是合数'),
             q('最小的质数是几？', 2, dis(2), '2'),
             q('最小的合数是几？', 4, dis(4), '4'),
             q('20 以内最大的质数是？', 19, dis(19), '19'),
             q('一个数最小的因数是几？', 1, dis(1), '1')]
    a.append(('因数与倍数', items))
    return a


def g6up():
    a = []
    items = []
    for r in [5, 10, 4]:
        img = save(f'g6u-circle-{r}.svg', circle_fig(r * 12))
        items.append(q('圆的周长是多少厘米？（π 取 3.14）', round(2 * 3.14 * r, 1), [round(3.14 * r, 1), round(2 * 3.14 * r * 2, 1), round(3.14 * r * r, 1)], f'C=2πr={round(2*3.14*r,1)}', img))
        items.append(q('圆的面积是多少平方厘米？（π 取 3.14）', round(3.14 * r * r, 1), [round(3.14 * r * 2, 1), round(3.14 * r * r / 2, 1), round(2 * 3.14 * r, 1)], f'S=πr²={round(3.14*r*r,1)}', img))
    items += [q('圆的周长和直径成什么比例？', '正比例', ['反比例', '不成比例', '无法判断'], '周长÷直径=π'),
              q('圆有几条对称轴？', '无数条', ['1 条', '2 条', '4 条'], '任意直径'),
              q('圆环的面积怎么算？', '大圆面积-小圆面积', ['周长相减', '半径相加', '直径相乘'], '面积相减'),
              q('圆的直径是半径的几倍？', 2, dis(2), 'd=2r'),
              q('半径 3 厘米的圆，直径是多少？', 6, dis(6), '3×2=6')]
    a.append(('圆', items))

    items = []
    img = save('g6u-pie-1.svg', pie_fig([30, 50, 20], [RED, BLUE, GREEN]))
    items.append(q('扇形统计图中占 50% 的是哪一项？', 'B', ['A', 'C', 'D'], '蓝色部分占一半', img))
    img2 = save('g6u-pie-2.svg', pie_fig([25, 25, 50], [ORANGE, PURPLE, BLUE]))
    items.append(q('扇形统计图中占 50% 的是哪一项？', 'C', ['A', 'B', 'D'], '蓝色占一半', img2))
    items += [q('扇形统计图能表示什么？', '各部分占总数的百分比', ['变化趋势', '具体数量', '长度'], '看占比'),
              q('某班 40 人，喜欢篮球的占 25%，有多少人？', 10, dis(10), '40×25%=10'),
              q('某商品打八折，现价是原价的百分之几？', '80%', ['20%', '8%', '120%'], '八折=80%'),
              q('50% 化成小数是多少？', '0.5', ['0.05', '5', '50'], '除以 100'),
              q('0.25 化成百分数是多少？', '25%', ['2.5%', '250%', '0.25%'], '乘 100%'),
              q('一件 100 元的商品先涨 10% 再降 10%，现价是多少？', 99, dis(99), '100×1.1×0.9=99'),
              q('存款 1000 元，年利率 2%，一年利息是多少？', 20, dis(20), '1000×2%=20'),
              q('税率 5%，营业额 2000 元，应缴税多少？', 100, dis(100), '2000×5%=100')]
    a.append(('扇形统计与百分数', items))

    items = []
    img = save('g6u-line-1.svg', number_line(-5, 5, 10, -3))
    items.append(q('数轴上红点表示的数是多少？', -3, [-2, 3, -4], '0 左边第 3 格是 -3', img))
    img2 = save('g6u-line-2.svg', number_line(-5, 5, 10, 2))
    items.append(q('数轴上红点表示的数是多少？', 2, [-2, 3, 1], '0 右边第 2 格是 2', img2))
    items += [q('比 0 小的数叫什么数？', '负数', ['正数', '自然数', '整数'], '负数'),
              q('0 是正数还是负数？', '都不是', ['正数', '负数', '都是'], '0 既不是正数也不是负数'),
              q('-2 和 -5 哪个大？', '-2', ['-5', '一样大', '无法比较'], '离 0 越近越大'),
              q('温度从 -3℃ 升高 5℃，是多少℃？', '2℃', ['-8℃', '8℃', '-2℃'], '-3+5=2'),
              q('收入 100 元记作 +100，支出 60 元记作？', -60, ['+60', '60', '-100'], '支出用负数'),
              q('-8 的相反数是多少？', 8, dis(8), '符号相反'),
              q('在数轴上，-4 在 -1 的哪边？', '左边', ['右边', '同一点', '上方'], '越往左越小'),
              q('电梯从 -2 层上升 3 层，到达几层？', '1 层', ['3 层', '-5 层', '2 层'], '-2+3=1')]
    a.append(('负数与数轴', items))
    return a


def g6down():
    a = []
    items = []
    for r, h in [(3, 5), (5, 4), (2, 6)]:
        img = save(f'g6d-cyl-{r}-{h}.svg', cylinder_fig(r * 10, h * 10))
        v = round(3.14 * r * r * h, 1)
        items.append(q('圆柱的体积是多少立方厘米？（π 取 3.14）', v, [round(v / 3, 1), round(v * 2, 1), round(3.14 * r * h, 1)], f'V=πr²h={v}', img))
        items.append(q('圆柱的侧面积是多少平方厘米？（π 取 3.14）', round(2 * 3.14 * r * h, 1), [round(3.14 * r * h, 1), round(4 * 3.14 * r * h, 1), round(v, 1)], 'S侧=2πrh', img))
    items += [q('圆柱有几个底面？', 2, dis(2), '2 个'),
              q('圆柱的侧面展开是什么图形？', '长方形', ['三角形', '圆', '梯形'], '展开是长方形'),
              q('圆锥的体积是等底等高圆柱的几分之几？', '1/3', ['1/2', '2/3', '1/4'], 'V锥=1/3V柱'),
              q('圆柱的底面周长怎么算？', '2πr', ['πr²', 'πd²', '2πr²'], 'C=2πr')]
    a.append(('圆柱与圆锥', items))

    items = []
    for r, h in [(3, 4), (4, 6)]:
        img = save(f'g6d-cone-{r}-{h}.svg', cone_fig(r * 12, h * 12))
        v = round(3.14 * r * r * h / 3, 1)
        items.append(q('圆锥的体积是多少立方厘米？（π 取 3.14）', v, [round(v * 3, 1), round(v / 2, 1), round(3.14 * r * h, 1)], f'V=1/3πr²h={v}', img))
    items += [q('圆锥有几个顶点？', 1, dis(1), '1 个'),
              q('圆锥的底面是什么图形？', '圆', ['三角形', '长方形', '正方形'], '圆'),
              q('等底等高的圆柱和圆锥，体积比是多少？', '3:1', ['1:3', '2:1', '1:2'], '圆柱是圆锥 3 倍'),
              q('圆锥的高有几条？', 1, dis(1), '1 条'),
              q('圆柱的体积公式是什么？', '底面积×高', ['底面积×高÷3', '底面周长×高', '半径×高'], 'V=Sh'),
              q('圆锥的体积公式是什么？', '1/3×底面积×高', ['底面积×高', '1/2×底面积×高', '底面周长×高'], 'V=1/3Sh'),
              q('一个圆锥和它等底等高的圆柱体积相差 20 立方厘米，圆柱体积是多少？', 30, dis(30), '圆柱 30，圆锥 10，差 20')]
    a.append(('圆锥与体积', items))

    items = [q('比例尺 1:100000 表示图上 1 厘米实际多少千米？', 1, dis(1), '100000 厘米=1 千米'),
             q('图上 3 厘米，比例尺 1:2000，实际多少米？', 60, dis(60), '3×2000=6000 厘米=60 米'),
             q('12:18 化成最简整数比是？', '2:3', ['3:2', '6:9', '4:6'], '同时除以 6'),
             q('3:5 的比值是多少？', '0.6', ['1.67', '3.5', '15'], '3÷5=0.6'),
             q('如果 a:b=2:3，a 是 8，b 是多少？', 12, dis(12), '8÷2×3=12'),
             q('速度一定，路程和时间成什么比例？', '正比例', ['反比例', '不成比例', '无法判断'], '比值一定'),
             q('总价一定，单价和数量成什么比例？', '反比例', ['正比例', '不成比例', '无法判断'], '乘积一定'),
             q('比例 3:4=6:8 中，内项积是多少？', 24, dis(24), '4×6=24'),
             q('解比例 x:4=3:6，x 是多少？', 2, dis(2), '6x=12'),
             q('把 20 按 2:3 分成两份，较大的一份是多少？', 12, dis(12), '20÷5×3=12')]
    a.append(('比例', items))
    return a


UNITS = {2: (g2up, g2down), 3: (g3up, g3down), 4: (g4up, g4down), 5: (g5up, g5down), 6: (g6up, g6down)}


def unit_xml(prefix, title, items):
    lines = [f'    <unit name="{title}" type="专项练习">']
    for ti, (tname, qs) in enumerate(items, 1):
        qs = qs[:10]
        lines.append(f'      <topic id="{prefix}-U1-{ti:02d}" name="{tname}" qcount="{len(qs)}">')
        for qi, x in enumerate(qs, 1):
            opts = list(x['opts'])
            rng.shuffle(opts)
            ans = opts.index(x['ans']) + 1
            lines.append(f'    <q id="{prefix}-U1-{ti:02d}-{qi:03d}" ans="{ans}" review="ok">')
            lines.append(f'      <stem>{esc(x["stem"])}</stem>')
            if x.get('img'):
                lines.append(f'      <img src="{x["img"]}"/>')
            for o in opts:
                lines.append(f'      <o>{esc(o)}</o>')
            lines.append(f'      <note>{esc(x["note"])}</note>')
            lines.append('    </q>')
        lines.append('      </topic>')
    lines.append('    </unit>')
    return '\n'.join(lines) + '\n'


def main():
    os.makedirs(IMG, exist_ok=True)
    for g in [2, 3, 4, 5, 6]:
        p = os.path.join(QB, f'g{g}-math.xml')
        text = open(p, encoding='utf-8').read()
        if f'M{g}a-v-U1' in text:
            print('g%d 已有图文专项，跳过' % g)
            continue
        up, down = UNITS[g]
        up_items, down_items = up(), down()
        up_xml = unit_xml(f'M{g}a-v', '图文专项（上）', up_items)
        down_xml = unit_xml(f'M{g}d-v', '图文专项（下）', down_items)
        first = text.index('  </book>')
        text = text[:first] + up_xml + text[first:]
        second = text.index('  </book>', first + len(up_xml) + 4)
        text = text[:second] + down_xml + text[second:]
        open(p, 'w', encoding='utf-8').write(text)
        print('g%d 追加：上 %d 题 / 下 %d 题' % (g, sum(len(x[1]) for x in up_items), sum(len(x[1]) for x in down_items)))


if __name__ == '__main__':
    main()
