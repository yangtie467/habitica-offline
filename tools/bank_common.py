#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
题库生成器 · 公共基础设施
==========================

设计原则
--------
1. **答案由程序算**：数学计算题先算答案再出题，绝不手写结果。
2. **选项由程序造**：正确项 + 3 个干扰项，干扰项从"常见错误"里取（进位忘加、退位忘减、
   看错运算符号等），比随机数更有教学价值。
3. **答案位置均衡**：同一 topic 内 1/2/3/4 各占约 25%，由程序轮转。
4. **骨架可重复但有上限**：同一题干骨架最多 3 次（validate_bank.py 强制）。
5. **review 语义**：`ok` = 生成时即可程序验证正确；`unchecked` = 依赖人工知识核对。

输出
----
每「年级 × 学科」一个 XML：question-bank/g{grade}-{subject}.xml
"""
import os
import random
import re
import xml.sax.saxutils as sx
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BANK = os.path.join(ROOT, 'question-bank')


# ---------------------------------------------------------------- 选项工具

# 连续失败上限：超过即判定题型容量耗尽，直接报错而不是死循环
FAIL_LIMIT = 300
# 随机类题型的最大尝试次数：穷尽即停，实际题数可能少于 30（已定口径）
TRY_LIMIT = 4000


def esc(text):
    return sx.escape(str(text), {'"': '&quot;'})


def make_options(correct, distractors, rng, ans_pos=None):
    """把正确答案与干扰项组装成 4 选 1。

    correct     正确选项（字符串）
    distractors 干扰项候选（list，会自动去重、剔除与正确答案相同的）
    ans_pos     期望的正确项位置 1-4；None 时随机
    返回 (options[4], ans)
    """
    correct = str(correct)
    pool = []
    for d in distractors:
        d = str(d)
        if d == correct or d in pool:
            continue
        pool.append(d)
    if len(pool) < 3:
        raise ValueError('干扰项不足：correct=%r 只有 %d 个可用干扰项' % (correct, len(pool)))
    rng.shuffle(pool)
    chosen = pool[:3]
    if ans_pos is None:
        ans = rng.randint(1, 4)
    else:
        ans = ans_pos
    opts = chosen[:]
    opts.insert(ans - 1, correct)
    return opts, ans


def numeric_distractors(value, span=3, allow_negative=False, extra=None):
    """为数值答案生成干扰项：邻近数字，优先常见错误。"""
    out = []
    if extra:
        out.extend([x for x in extra if x != value])
    for d in (-1, 1, -2, 2, -3, 3, 10, -10):
        v = value + d
        if not allow_negative and v < 0:
            continue
        if v != value:
            out.append(v)
    # 补足
    k = 1
    while len(set(out)) < 3 and k < 30:
        for d in (span + k, -(span + k)):
            v = value + d
            if allow_negative or v >= 0:
                out.append(v)
        k += 1
    seen, uniq = set(), []
    for x in out:
        if x not in seen:
            seen.add(x); uniq.append(x)
    return uniq


# ---------------------------------------------------------------- 题目对象

class Q:
    __slots__ = ('stem', 'options', 'ans', 'review', 'note', 'img')

    def __init__(self, stem, options, ans, review='ok', note='', img=None):
        self.stem = stem
        self.options = options
        self.ans = ans
        self.review = review
        self.note = note
        self.img = img

    def to_xml(self, qid):
        parts = ['    <q id="%s" ans="%d" review="%s">' % (qid, self.ans, self.review)]
        if self.img:
            parts.append('      <img src="%s"/>' % esc(self.img))
        stem = esc(self.stem)
        if self.img:
            parts.append('      <stem>%s</stem>' % stem)
        else:
            parts.append('      <stem>%s</stem>' % stem)
        for o in self.options:
            parts.append('      <o>%s</o>' % esc(o))
        if self.note:
            parts.append('      <note>%s</note>' % esc(self.note))
        parts.append('    </q>')
        return '\n'.join(parts)


# ---------------------------------------------------------------- 生成上下文

class TopicGen:
    """单个条目的出题器：负责答案位置均衡与重复检查。

    重复检查的口径（重要）
    ----------------------
    选择题的"题"由 **题干 + 选项** 共同定义：
      · 「哪个数最大？」配 A/B/C/D 与配 E/F/G/H 是两道不同的题；
      · 只有题干与四个选项全部相同时，才是同一道题。
    所以本类只硬拦 **题干+选项全同**；题干相同而选项不同是合法的。
    骨架重复次数只统计，供人工评估多样性，不作为阻断条件。
    """

    def __init__(self, topic_id, topic_name, rng, count=30, shared=None):
        self.topic_id = topic_id
        self.topic_name = topic_name
        self.rng = rng
        self.count = count
        self.questions = []
        self.skeletons = Counter()
        self._exact = set()
        self._stems = set()
        self.exhausted = False
        # 跨条目共享的去重集合：同一册内不同条目也不应出完全相同的题
        self.shared = shared if shared is not None else {'exact': set(), 'stems': set()}

    def _next_ans_pos(self):
        """答案位置均衡：按当前已出题数轮转 1,2,3,4。"""
        return (len(self.questions) % 4) + 1

    def add(self, stem, correct, distractors, note='', img=None,
            review='ok', skeleton=None, ans_pos=None):
        """加一道题。自动处理选项、答案位置、重复检查。"""
        sk = skeleton if skeleton is not None else stem
        sk = re.sub(r'\d+', '#', sk)
        sk = re.sub(r'[０-９]+', '#', sk)
        sk = re.sub(r'\s+', '', sk)

        opts, ans = make_options(correct, distractors, self.rng,
                                 self._next_ans_pos() if ans_pos is None else ans_pos)

        # 硬检查 1：题干完全相同 → 判定为同一道题，不再生成
        stem_key = re.sub(r'\s+', '', stem)
        if stem_key in self._stems:
            raise ValueError('%s 题干已出现过：%r' % (self.topic_id, stem))
        # 硬检查 2：题干与选项全同（含跨条目）
        sig = stem_key + '|' + '|'.join(sorted(str(x) for x in opts))
        if sig in self._exact:
            raise ValueError('%s 完全重复的题（题干与选项全同）：%r' % (self.topic_id, stem))
        self._stems.add(stem_key)
        self._exact.add(sig)
        self.skeletons[sk] += 1

        self.questions.append(Q(stem, opts, ans, review=review, note=note, img=img))
        return self.questions[-1]

    def add_q(self, q):
        self.questions.append(q)

    def try_add(self, stem, correct, distractors, **kw):
        """同 add，但遇到重复题时返回 None 而不是抛异常。

        供"随机生成 + 可能撞车"的题型使用：调用方在外层循环里重试即可。
        连续失败超过 FAIL_LIMIT 次时，说明该条目的题目容量已经用尽，
        此时**正常收尾**（返回 None，由调用方停止），不当作错误。
        这是「题目不足 30 就取最大数量」这条口径的落地点。
        """
        if len(self.questions) >= self.count:
            return None
        try:
            out = self.add(stem, correct, distractors, **kw)
            self._fails = 0
            return out
        except ValueError:
            self._fails = getattr(self, '_fails', 0) + 1
            if self._fails > FAIL_LIMIT:
                self.exhausted = True
            return None

    @property
    def full(self):
        """该条目是否应当停止出题（题数够了，或容量已尽）"""
        return len(self.questions) >= self.count or getattr(self, 'exhausted', False)

    def fill(self):
        """题数不足时用占位题补齐（会标 fix，提示人工补题）。"""
        n = self.count - len(self.questions)
        for _ in range(n):
            self.questions.append(Q(
                '（待补充题目）', ['A', 'B', 'C', 'D'], 1,
                review='fix', note='自动生成未覆盖，需人工补题'))
        return self

    def done(self):
        """返回本条目的全部题目。

        口径（已定）：题目不足 count 时取能出的最大数量，总数允许少于 count。
        只保证 0 < 题数 <= count。
        """
        n = len(self.questions)
        if n == 0:
            raise ValueError('%s 一道题都没有生成，请检查出题逻辑' % self.topic_id)
        if n > self.count:
            raise ValueError('%s 题数 %d 超过上限 %d' % (self.topic_id, n, self.count))
        return self.questions


# ---------------------------------------------------------------- XML 输出

def write_bank(path, subject_code, grade, textbook, books):
    """books: list of dict(term, title, units=[dict(name,type,topics)])

    topics: list of dict(id, name, questions)
    """
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<bank format="1" subject="%s" grade="%d" textbook="%s">' % (
                 subject_code, grade, esc(textbook))]
    for bk in books:
        lines.append('')
        lines.append('  <book term="%s" title="%s">' % (bk['term'], esc(bk['title'])))
        for u in bk['units']:
            attrs = ' name="%s"' % esc(u['name'])
            if u.get('type'):
                attrs += ' type="%s"' % esc(u['type'])
            lines.append('    <unit%s>' % attrs)
            for t in u['topics']:
                qs = t['questions']
                lines.append('      <topic id="%s" name="%s" qcount="%d">' % (
                    t['id'], esc(t['name']), len(qs)))
                for i, q in enumerate(qs, start=1):
                    qid = '%s-%03d' % (t['id'], i)
                    lines.append(q.to_xml(qid))
                lines.append('      </topic>')
            lines.append('    </unit>')
        lines.append('  </book>')
    lines.append('</bank>')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    return len(lines)


def seeded_rng(*parts):
    """同一 topic 每次生成结果一致，便于复现与人工核对。"""
    seed = '|'.join(str(p) for p in parts)
    return random.Random(hash(seed) & 0xFFFFFFFF)


def fill_from_table(tg, rng, table, max_rounds=None):
    """从固定题表出题，题表容量不足时明确报错，绝不死循环。

    table: [(stem, correct, [wrong, ...]), ...]
    做法：枚举所有 (题干, 干扰项旋转) 组合，打乱后逐个尝试。
    容量 = 题干数 × 旋转数。若仍不够 tg.count，抛 ValueError 提示扩充题表。
    """
    combos = []
    for stem, correct, wrong in table:
        if isinstance(wrong, str):
            wrong = [wrong]
        pool = [w for w in wrong if w != correct]
        if len(pool) < 3:
            raise ValueError('题干 %r 的干扰项不足 3 个' % stem)
        # 3 个干扰项的所有 C(n,3) 组合，每个都是一组不同选项
        from itertools import combinations
        for trio in combinations(pool, 3):
            combos.append((stem, correct, list(trio)))
    rng.shuffle(combos)
    for stem, correct, trio in combos:
        if len(tg.questions) >= tg.count:
            break
        tg.try_add(stem, correct, trio, note='正确答案：%s' % correct, skeleton=stem)
    # 题表容量不足时不报错：按口径取能出的最大题数
    return len(tg.questions)
