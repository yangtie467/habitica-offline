#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把一年级数学旧题库里「答案写在题干里」的 180 道数数题改成图文题：
- 数量 ≤20：题干改为「数一数，图中一共有几个 X？」，配 count-<物品>-<数量>.svg
- 数量 >20：改为「由 N 个十和 M 个一组成」的数的组成题（不画几十个物品）
选项、答案、id 一律不动，进度不受影响。
"""
import os, re, math

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANK = os.path.join(BASE, 'question-bank', 'g1-math.xml')
IMG_DIR = os.path.join(BASE, 'question-bank', 'img')

RED, GREEN, YELLOW, BLUE, PURPLE, ORANGE, PINK, BROWN = (
    '#e74c3c', '#2ecc71', '#f1c40f', '#3498db', '#9b59b6', '#e67e22', '#ff8fb1', '#c98b3e')
INK = '#2b2b3a'

SLUG = {'苹果': 'apple', '梨': 'pear', '桃子': 'peach', '小鸟': 'bird', '小鱼': 'fish',
        '气球': 'balloon', '花朵': 'flower', '星星': 'star', '铅笔': 'pencil', '积木': 'block'}


def apple(x, y, s=11):
    return (f'<circle cx="{x}" cy="{y}" r="{s}" fill="{RED}"/>'
            f'<path d="M{x} {y-s*0.9} q2 -5 6 -3" stroke="#2e7d32" stroke-width="2" fill="none" stroke-linecap="round"/>')


def pear(x, y, s=11):
    return (f'<path d="M{x} {y-s*1.2} C{x-s*0.95} {y-s*0.4} {x-s} {y+s} {x} {y+s} '
            f'C{x+s} {y+s} {x+s*0.95} {y-s*0.4} {x} {y-s*1.2} Z" fill="#a3c644"/>')


def peach(x, y, s=11):
    return (f'<circle cx="{x}" cy="{y}" r="{s}" fill="{PINK}"/>'
            f'<path d="M{x} {y-s} q2 -4 6 -2" stroke="#2e7d32" stroke-width="2" fill="none"/>'
            f'<path d="M{x} {y-s*0.9} q-1 6 0 12" stroke="#e06a8c" stroke-width="1.2" fill="none"/>')


def bird(x, y, s=11):
    return (f'<ellipse cx="{x}" cy="{y+2}" rx="{s}" ry="{s*0.8}" fill="{BLUE}"/>'
            f'<circle cx="{x+s*0.55}" cy="{y-s*0.45}" r="{s*0.55}" fill="{BLUE}"/>'
            f'<path d="M{x+s*1.05} {y-s*0.45} l5 2 -5 2 z" fill="{ORANGE}"/>'
            f'<circle cx="{x+s*0.7}" cy="{y-s*0.55}" r="1.3" fill="#fff"/>'
            f'<path d="M{x-s*0.1} {y} q-6 -4 -8 1 q4 3 8 -1" fill="#2176ae"/>')


def fish(x, y, s=11):
    return (f'<ellipse cx="{x}" cy="{y}" rx="{s}" ry="{s*0.62}" fill="{ORANGE}"/>'
            f'<path d="M{x-s*0.95} {y} l-6 -5 v10 z" fill="{ORANGE}"/>'
            f'<circle cx="{x+s*0.45}" cy="{y-2}" r="1.6" fill="#fff"/>')


def balloon(x, y, s=11):
    return (f'<ellipse cx="{x}" cy="{y-2}" rx="{s*0.8}" ry="{s}" fill="{PURPLE}"/>'
            f'<path d="M{x} {y+s*0.95} l-3 4 h6 z" fill="{PURPLE}"/>'
            f'<path d="M{x} {y+s*1.2} q4 7 0 12" stroke="{INK}" stroke-width="1.2" fill="none"/>')


def flower(x, y, s=11):
    petals = ''.join(f'<circle cx="{x + s*0.75*math.cos(a):.1f}" cy="{y + s*0.75*math.sin(a):.1f}" r="{s*0.5}" fill="{PINK}"/>'
                     for a in [0, 72, 144, 216, 288])
    return petals + f'<circle cx="{x}" cy="{y}" r="{s*0.42}" fill="{YELLOW}"/>'


def star(x, y, s=11):
    pts = []
    for i in range(10):
        r = s if i % 2 == 0 else s * 0.45
        a = -math.pi / 2 + i * math.pi / 5
        pts.append(f'{x + r*math.cos(a):.1f},{y + r*math.sin(a):.1f}')
    return f'<polygon points="{" ".join(pts)}" fill="{YELLOW}" stroke="#e0a800" stroke-width="1"/>'


def pencil(x, y, s=11):
    return (f'<rect x="{x-s*0.4}" y="{y-s*1.1}" width="{s*0.8}" height="{s*1.8}" fill="{ORANGE}" rx="1"/>'
            f'<path d="M{x-s*0.4} {y+s*0.7} l{s*0.4} {s*0.5} l{s*0.4} {-s*0.5} z" fill="#f5d5b0"/>'
            f'<rect x="{x-s*0.4}" y="{y-s*1.1}" width="{s*0.8}" height="{s*0.35}" fill="{PINK}"/>')


def block(x, y, s=11):
    return (f'<rect x="{x-s*0.85}" y="{y-s*0.85}" width="{s*1.7}" height="{s*1.7}" rx="2" fill="{GREEN}"/>'
            f'<rect x="{x-s*0.85}" y="{y-s*0.85}" width="{s*1.7}" height="{s*0.5}" fill="#58d68d"/>')


DRAW = {'apple': apple, 'pear': pear, 'peach': peach, 'bird': bird, 'fish': fish,
        'balloon': balloon, 'flower': flower, 'star': star, 'pencil': pencil, 'block': block}


def count_svg(slug, n):
    cols = 5
    rows = math.ceil(n / cols)
    step_x, step_y, size = 52, 48, 14
    w = 5 * step_x + 10
    h = 34 + rows * step_y + 10
    body = []
    for i in range(n):
        r, c = divmod(i, cols)
        x = 10 + c * step_x
        y = 34 + r * step_y
        body.append(DRAW[slug](x, y, size))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<rect width="{w}" height="{h}" fill="#ffffff"/>{"".join(body)}</svg>')


P1 = re.compile(r'图中有\s*(\d+)\s*个(.+?)，用数字表示是几')
P2 = re.compile(r'数一数[：:]\s*(.+?)一共有几个？?（共\s*(\d+)\s*个）')
P3 = re.compile(r'^(\d+)\s*个(.+?)，这个数写作什么')
Q_BLOCK = re.compile(r'(<q\b[^>]*>)(.*?)(</q>)', re.S)


def main():
    text = open(BANK, encoding='utf-8').read()
    made = {}
    changed = {'img': 0, 'compose': 0}

    def repl_q(m):
        open_tag, body, close = m.group(1), m.group(2), m.group(3)
        sm = re.search(r'<stem>(.*?)</stem>', body, re.S)
        if not sm:
            return m.group(0)
        stem = sm.group(1).strip()
        item = n = None
        if P1.search(stem):
            item, n = P1.search(stem).group(2), int(P1.search(stem).group(1))
        elif P2.search(stem):
            item, n = P2.search(stem).group(1), int(P2.search(stem).group(2))
        elif P3.search(stem):
            n, item = int(P3.search(stem).group(1)), P3.search(stem).group(2)
        if item is None or item not in SLUG:
            return m.group(0)
        slug = SLUG[item]

        if n <= 20:
            name = f'count-{slug}-{n}.svg'
            if name not in made:
                with open(os.path.join(IMG_DIR, name), 'w', encoding='utf-8') as f:
                    f.write(count_svg(slug, n))
                made[name] = 1
            new_stem = f'数一数，图中一共有几个{item}？'
            new_body = body.replace(sm.group(0), f'<stem>{new_stem}</stem>\n      <img src="img/{name}"/>', 1)
            changed['img'] += 1
            return open_tag + new_body + close
        else:
            tens, ones = divmod(n, 10)
            if ones == 0:
                new_stem = f'{tens} 个十组成的数是多少？'
            else:
                new_stem = f'一个数由 {tens} 个十和 {ones} 个一组成，这个数是多少？'
            new_body = body.replace(sm.group(0), f'<stem>{new_stem}</stem>', 1)
            changed['compose'] += 1
            return open_tag + new_body + close

    text = Q_BLOCK.sub(repl_q, text)
    open(BANK, 'w', encoding='utf-8').write(text)
    print('改造完成：配图题 %d 道，组成题 %d 道，新增图片 %d 张' %
          (changed['img'], changed['compose'], len(made)))


if __name__ == '__main__':
    main()
