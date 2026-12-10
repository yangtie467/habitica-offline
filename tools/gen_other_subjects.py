#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成语文（1-6）、科学（1-6）、英语（3-6）题库。
结构沿用 册 → 单元 → 条目，每条目尽量 8-10 题（题库池有限时少一些）。
"""
import json, os, random

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QB = os.path.join(BASE, 'question-bank')
rng = random.Random(20261211)

CH_LOW = [
    ('下列哪个是声母？', 'b', ['a', 'o', 'e'], 'b 是声母，a o e 是韵母'),
    ('下列哪个是韵母？', 'ɑ', ['b', 'p', 'm'], 'ɑ 是韵母'),
    ('“ zh ch sh r ” 都是什么？', '翘舌音', ['平舌音', '韵母', '声调'], 'zh ch sh r 是翘舌音'),
    ('“ z c s ” 都是什么？', '平舌音', ['翘舌音', '韵母', '声母'], 'z c s 是平舌音'),
    ('“天地人” 的 “天” 有几画？', 4, ['3', '5', '6'], '天：横、横、撇、捺，共 4 画'),
    ('“口” 字的第二笔是什么？', '横折', ['竖', '横', '撇'], '口：竖、横折、横'),
    ('“日” 字有几画？', 4, ['3', '5', '2'], '日：竖、横折、横、横'),
    ('“月” 字的第一笔是什么？', '撇', ['横', '竖', '点'], '月的第一笔是撇'),
    ('“水” 的偏旁是什么？', '水', ['氵', '木', '火'], '水字本身是部首'),
    ('“你” 的偏旁是什么？', '亻', ['尔', '小', '人'], '你：亻+尔'),
    ('“妈” 的偏旁是什么？', '女', ['马', '口', '木'], '妈：女+马'),
    ('和 “大” 意思相反的词是？', '小', ['多', '高', '长'], '大—小'),
    ('和 “上” 意思相反的词是？', '下', ['左', '前', '里'], '上—下'),
    ('和 “来” 意思相反的词是？', '去', ['走', '回', '进'], '来—去'),
    ('一（ ）小鸟，括号里填什么？', '只', ['条', '头', '朵'], '小鸟用“只”'),
    ('一（ ）河，括号里填什么？', '条', ['只', '头', '朵'], '河用“条”'),
    ('一（ ）牛，括号里填什么？', '头', ['只', '条', '朵'], '牛用“头”'),
    ('一（ ）花，括号里填什么？', '朵', ['只', '条', '头'], '花用“朵”'),
    ('《咏鹅》的作者是谁？', '骆宾王', ['李白', '杜甫', '王维'], '骆宾王七岁作《咏鹅》'),
    ('“床前明月光” 的下一句是？', '疑是地上霜', ['低头思故乡', '举头望明月', '李白乘舟将欲行'], '《静夜思》'),
    ('“春眠不觉晓” 的下一句是？', '处处闻啼鸟', ['夜来风雨声', '花落知多少', '白日依山尽'], '《春晓》'),
]

CH_MID = [
    ('“蜻蜓” 的 “蜻” 是什么结构？', '左右结构', ['上下结构', '半包围结构', '独体字'], '虫+青，左右结构'),
    ('“森” 字由几个 “木” 组成？', 3, ['2', '4', '5'], '三木成森'),
    ('“休” 字表示什么？', '人靠在树旁休息', ['人在喝水', '人在走路', '人在说话'], '亻+木，会意字'),
    ('下列词语中没有错别字的是？', '一鼓作气', ['一古作气', '一股作气', '一骨作气'], '正确写法：一鼓作气'),
    ('“成群结队” 的 “结” 在这里读什么？', 'jié', ['jiē', 'jiè', 'jiě'], '结队读 jié'),
    ('“漂亮” 的近义词是？', '美丽', ['难看', '丑陋', '普通'], '漂亮—美丽'),
    ('“寒冷” 的反义词是？', '炎热', ['冰凉', '凉快', '寒风'], '寒冷—炎热'),
    ('“因为……所以……” 表示什么关系？', '因果关系', ['转折关系', '并列关系', '假设关系'], '前因后果'),
    ('“虽然……但是……” 表示什么关系？', '转折关系', ['因果', '并列', '递进'], '转折'),
    ('“小明像小鸟一样飞跑出去” 用了什么修辞？', '比喻', ['拟人', '排比', '夸张'], '像……一样，比喻'),
    ('“花儿在风中点头” 用了什么修辞？', '拟人', ['比喻', '夸张', '排比'], '把花当人写'),
    ('“飞流直下三千尺” 用了什么修辞？', '夸张', ['比喻', '拟人', '排比'], '三千尺是夸张'),
    ('“停车坐爱枫林晚” 的 “坐” 是什么意思？', '因为', ['坐下', '乘坐', '座位'], '坐：因为'),
    ('“每逢佳节倍思亲” 出自哪首诗？', '《九月九日忆山东兄弟》', ['《静夜思》', '《赠汪伦》', '《春晓》'], '王维'),
    ('“遥知兄弟登高处” 的下一句是？', '遍插茱萸少一人', ['每逢佳节倍思亲', '独在异乡为异客', '只缘身在此山中'], '《九月九日忆山东兄弟》'),
]

CH_HIGH = [
    ('“人固有一死，或重于泰山，或轻于鸿毛” 出自？', '司马迁', ['李白', '鲁迅', '孔子'], '司马迁《报任安书》'),
    ('“横眉冷对千夫指” 的作者是？', '鲁迅', ['毛泽东', '闻一多', '朱自清'], '鲁迅《自嘲》'),
    ('《草船借箭》 出自哪部名著？', '《三国演义》', ['《水浒传》', '《西游记》', '《红楼梦》'], '罗贯中'),
    ('《景阳冈》 讲的是谁打虎？', '武松', ['林冲', '李逵', '鲁智深'], '武松打虎'),
    ('《猴王出世》 出自哪部名著？', '《西游记》', ['《三国演义》', '《水浒传》', '《红楼梦》'], '吴承恩'),
    ('“其身正，不令而行” 出自？', '《论语》', ['《孟子》', '《庄子》', '《大学》'], '《论语》'),
    ('“学弈” 中两人学棋结果不同，原因是什么？', '一人专心，一人分心', ['老师不同', '智力不同', '棋盘不同'], '专心致志'),
    ('“两小儿辩日” 中孔子为什么不能判断？', '当时科学不发达', ['孔子不懂', '小孩说错了', '太阳变了'], '实事求是'),
    ('“粉骨碎身浑不怕” 的下一句是？', '要留清白在人间', ['烈火焚烧若等闲', '千锤万凿出深山', '任尔东西南北风'], '于谦《石灰吟》'),
    ('“千磨万击还坚劲” 的下一句是？', '任尔东西南北风', ['立根原在破岩中', '咬定青山不放松', '要留清白在人间'], '郑燮《竹石》'),
    ('“比喻事情非常容易做” 的成语是？', '轻而易举', ['画蛇添足', '守株待兔', '杯弓蛇影'], '轻而易举'),
    ('“形容说话或做事很有条理” 的成语是？', '井井有条', ['乱七八糟', '手忙脚乱', '东倒西歪'], '井井有条'),
    ('“无论……都……” 表示什么关系？', '条件关系', ['因果', '转折', '并列'], '条件关系'),
    ('“他跑得比兔子还快” 用了什么修辞？', '夸张', ['比喻', '拟人', '排比'], '夸张'),
    ('“桂林的山真奇啊，一座座拔地而起” 用了什么修辞？', '排比', ['比喻', '拟人', '夸张'], '三个“真”构成排比'),
]

SC_LOW = [
    ('观察植物时，我们一般先看什么？', '整体样子', ['根的内部', '细胞', ' DNA'], '先整体后局部'),
    ('植物的根主要有什么作用？', '吸收水分', ['开花', '结果', '光合作用'], '根吸收水分和养料'),
    ('植物的叶主要有什么作用？', '制造养分', ['吸收水分', '固定身体', '繁殖'], '叶进行光合作用'),
    ('下列哪个是动物？', '蚂蚁', ['石头', '小草', '水'], '蚂蚁是动物'),
    ('蚂蚁有几条腿？', 6, ['4', '8', '10'], '昆虫 6 条腿'),
    ('蜗牛用什么爬行？', '腹足', ['脚', '翅膀', '鳍'], '蜗牛用腹足'),
    ('下列哪个材料能吸水？', '纸巾', ['玻璃', '塑料', '铁片'], '纸巾吸水'),
    ('下列哪个材料最硬？', '铁', ['纸', '木头', '棉花'], '铁最硬'),
    ('磁铁能吸引什么？', '铁钉', ['塑料尺', '木块', '纸片'], '磁铁吸铁'),
    ('白天天空中最亮的是什么？', '太阳', ['月亮', '星星', '云'], '太阳'),
    ('夜晚天空中最多的是什么？', '星星', ['太阳', '彩虹', '雨'], '星星'),
    ('一年有几个季节？', 4, ['2', '3', '5'], '春夏秋冬'),
    ('下雨前天空通常怎么样？', '乌云密布', ['万里无云', '阳光明媚', '满天星斗'], '乌云'),
    ('我们用什么器官看东西？', '眼睛', ['耳朵', '鼻子', '舌头'], '眼睛'),
    ('我们用什么器官听声音？', '耳朵', ['眼睛', '鼻子', '皮肤'], '耳朵'),
]

SC_MID = [
    ('水沸腾时的温度大约是多少？', '100℃', ['0℃', '50℃', '200℃'], '标准大气压下水沸点 100℃'),
    ('水结冰时的温度大约是多少？', '0℃', ['100℃', '50℃', '-10℃'], '水的冰点 0℃'),
    ('冰变成水的过程叫什么？', '融化', ['凝固', '蒸发', '凝结'], '冰→水是融化'),
    ('水蒸气遇冷变成水珠叫什么？', '凝结', ['蒸发', '融化', '沸腾'], '凝结'),
    ('声音是由什么产生的？', '振动', ['发光', '发热', '流动'], '振动发声'),
    ('声音在哪种物质中传播最快？', '固体', ['液体', '气体', '真空'], '固体最快'),
    ('光在空气中是怎样传播的？', '沿直线', ['沿曲线', '四处散开', '不能传播'], '光沿直线传播'),
    ('下列哪个是光源？', '太阳', ['月亮', '镜子', '书本'], '太阳自己发光'),
    ('下列哪个是导体？', '铜丝', ['塑料', '木头', '橡胶'], '金属导电'),
    ('下列哪个是绝缘体？', '橡胶', ['铁', '铜', '铝'], '橡胶不导电'),
    ('空气占据空间吗？', '占据', ['不占据', '有时占据', '无法判断'], '空气占据空间'),
    ('空气有质量吗？', '有', ['没有', '有时有', '无法判断'], '空气有质量'),
    ('植物进行光合作用主要需要什么？', '阳光', ['黑暗', '月光', '灯光'], '阳光'),
    ('蚕的一生要经过几个阶段？', 4, ['2', '3', '5'], '卵—幼虫—蛹—成虫'),
    ('岩石按成因可以分为哪几类？', '岩浆岩、沉积岩、变质岩', ['硬岩、软岩', '大岩、小岩', '红岩、黑岩'], '三大类'),
]

SC_HIGH = [
    ('热传递的方式有哪三种？', '传导、对流、辐射', ['传导、对流、蒸发', '辐射、蒸发、凝结', '对流、融化、凝固'], '三种方式'),
    ('下列哪个是热的良导体？', '铁勺', ['木勺', '塑料勺', '竹勺'], '金属导热快'),
    ('杠杆省力的条件是什么？', '动力臂大于阻力臂', ['动力臂小于阻力臂', '两臂相等', '与臂无关'], '省力杠杆'),
    ('滑轮组的作用是什么？', '省力', ['省距离', '改变方向但不能省力', '既不省力也不省距离'], '滑轮组省力'),
    ('地球内部大致分为哪三层？', '地壳、地幔、地核', ['地表、地下、地心', '岩石、土壤、水', '山地、平原、海洋'], '三层结构'),
    ('地震一般发生在什么地带？', '板块交界处', ['平原中央', '海洋中心', '沙漠地区'], '板块交界'),
    ('太阳系有几颗行星？', 8, ['7', '9', '10'], '八大行星'),
    ('月相变化的周期大约是多少天？', '30 天', ['15 天', '7 天', '60 天'], '约一个月'),
    ('日食发生时，什么挡住了太阳？', '月球', ['地球', '火星', '云层'], '月球挡太阳'),
    ('生态系统中，植物属于什么？', '生产者', ['消费者', '分解者', '非生物'], '植物是生产者'),
    ('食物链通常从什么开始？', '绿色植物', ['食草动物', '食肉动物', '分解者'], '从生产者开始'),
    ('人体呼吸系统的主要器官是什么？', '肺', ['心脏', '胃', '肝'], '肺'),
    ('人体消化和吸收营养的主要器官是什么？', '小肠', ['胃', '大肠', '食道'], '小肠'),
    ('电磁铁磁力大小与什么有关？', '电流大小和线圈匝数', ['铁芯颜色', '导线颜色', '使用时间'], '电流与匝数'),
    ('下列哪个是化学变化？', '铁生锈', ['水结冰', '玻璃破碎', '糖溶解'], '生成新物质'),
]

EN_WORDS = [
    ('“苹果”的英文是？', 'apple', ['banana', 'orange', 'pear'], 'apple'),
    ('“香蕉”的英文是？', 'banana', ['apple', 'grape', 'peach'], 'banana'),
    ('“老师”的英文是？', 'teacher', ['doctor', 'farmer', 'driver'], 'teacher'),
    ('“学校”的英文是？', 'school', ['park', 'hospital', 'library'], 'school'),
    ('“红色”的英文是？', 'red', ['blue', 'green', 'yellow'], 'red'),
    ('“星期一”的英文是？', 'Monday', ['Sunday', 'Tuesday', 'Friday'], 'Monday'),
    ('“狗”的英文是？', 'dog', ['cat', 'pig', 'duck'], 'dog'),
    ('“书”的英文是？', 'book', ['pen', 'bag', 'desk'], 'book'),
    ('“水”的英文是？', 'water', ['milk', 'juice', 'tea'], 'water'),
    ('“快乐的”的英文是？', 'happy', ['sad', 'angry', 'tired'], 'happy'),
    ('“跑”的英文是？', 'run', ['jump', 'swim', 'walk'], 'run'),
    ('“十二”的英文是？', 'twelve', ['twelve', 'twenty', 'two'], 'twelve'),
]

EN_SENT = [
    ('—How are you?\n—_________', 'I\'m fine, thank you.', ['I\'m nine.', 'It\'s red.', 'Yes, I do.'], '问候回答'),
    ('—What\'s your name?\n—_________', 'My name is Tom.', ['I\'m fine.', 'It\'s a book.', 'I\'m nine.'], '问名字'),
    ('—How old are you?\n—_________', 'I\'m ten.', ['I\'m fine.', 'It\'s blue.', 'I\'m Tom.'], '问年龄'),
    ('—What colour is it?\n—_________', 'It\'s red.', ['It\'s a pen.', 'I\'m nine.', 'Yes, it is.'], '问颜色'),
    ('—How many books?\n—_________', 'Five.', ['It\'s five.', 'I\'m five.', 'Yes.'], '问数量'),
    ('—Do you like apples?\n—_________', 'Yes, I do.', ['Yes, I am.', 'Yes, it is.', 'Yes, I can.'], 'Do 问句回答'),
    ('—Can you swim?\n—_________', 'Yes, I can.', ['Yes, I do.', 'Yes, I am.', 'Yes, it is.'], 'Can 问句回答'),
    ('—Where is the cat?\n—_________', 'It\'s under the desk.', ['It\'s a cat.', 'Yes, it is.', 'I\'m here.'], '问位置'),
    ('—What time is it?\n—_________', 'It\'s eight o\'clock.', ['It\'s Monday.', 'It\'s sunny.', 'It\'s red.'], '问时间'),
    ('—What\'s the weather like?\n—_________', 'It\'s sunny.', ['It\'s Monday.', 'It\'s a book.', 'I\'m fine.'], '问天气'),
    ('—Whose bag is this?\n—_________', 'It\'s mine.', ['It\'s a bag.', 'Yes, it is.', 'I\'m nine.'], '问所属'),
    ('—How do you go to school?\n—_________', 'By bus.', ['At seven.', 'It\'s far.', 'Yes, I do.'], '问交通方式'),
]

EN_GRAM = [
    ('I ___ a student.', 'am', ['is', 'are', 'be'], 'I 用 am'),
    ('She ___ my sister.', 'is', ['am', 'are', 'be'], '第三人称单数用 is'),
    ('They ___ playing football.', 'are', ['am', 'is', 'be'], '复数用 are'),
    ('He ___ to school every day.', 'goes', ['go', 'going', 'went'], '第三人称单数加 -es'),
    ('There ___ two books on the desk.', 'are', ['is', 'am', 'be'], '复数用 are'),
    ('Look! The boys ___ running.', 'are', ['is', 'am', 'be'], '现在进行时复数'),
    ('I ___ my homework yesterday.', 'did', ['do', 'does', 'doing'], '过去式'),
    ('We ___ visit Grandma tomorrow.', 'will', ['did', 'are', 'was'], '一般将来时'),
    ('This book is ___ than that one.', 'thicker', ['thick', 'thickest', 'more thick'], '比较级'),
    ('She is the ___ girl in our class.', 'tallest', ['taller', 'tall', 'more tall'], '最高级'),
    ('I have ___ apple.', 'an', ['a', 'the', '／'], '元音音素前用 an'),
    ('___ sun rises in the east.', 'The', ['A', 'An', '／'], '独一无二的事物用 the'),
]



def q(stem, ans, opts, note):
    a = str(ans)
    o = []
    for x in opts:
        t = str(x)
        if t != a and t not in o:
            o.append(t)
    filler = ['无法确定', '以上都不对', '都不正确']
    i = 0
    while len(o) < 3:
        f = filler[i % 3]; i += 1
        if f != a and f not in o:
            o.append(f)
    return {'stem': stem, 'ans': a, 'opts': o[:3] + [a], 'note': note}


import pools_extra as _ex
CH_LOW += _ex.CH_LOW_EXTRA
CH_MID += _ex.CH_MID_EXTRA
CH_HIGH += _ex.CH_HIGH_EXTRA
SC_LOW += _ex.SC_LOW_EXTRA
SC_MID += _ex.SC_MID_EXTRA
SC_HIGH += _ex.SC_HIGH_EXTRA
EN_WORDS += _ex.EN_WORDS_EXTRA
EN_SENT += _ex.EN_SENT_EXTRA
EN_GRAM += _ex.EN_GRAM_EXTRA
import pools_ch as _ch, pools_sc as _sc, pools_en as _en
CH_LOW += _ch.LOW
CH_MID += _ch.MID
CH_HIGH += _ch.HIGH
SC_LOW += _sc.LOW
SC_MID += _sc.MID
SC_HIGH += _sc.HIGH
EN_WORDS[:] = _en.WORDS
EN_SENT[:] = _en.SENTS
EN_GRAM[:] = _en.GRAM

CH_POOLS = {'low': CH_LOW, 'mid': CH_MID, 'high': CH_HIGH}
SC_POOLS = {'low': SC_LOW, 'mid': SC_MID, 'high': SC_HIGH}
EN_POOLS = {'word': EN_WORDS, 'sent': EN_SENT, 'gram': EN_GRAM}


def ch_pool(grade, name, unit):
    text = (unit or '') + (name or '')
    if grade <= 2:
        if '拼音' in text or any(k in text for k in ['ɑ', 'b p m', 'd t n', 'g k h', 'j q x', 'z c s', 'zh ch', 'y w', 'ai', 'ei', 'ao', 'ou']):
            return 'low'
        return 'low'
    if grade <= 4:
        return 'mid'
    return 'high'


def sc_pool(grade, name, unit):
    text = (unit or '') + (name or '')
    if any(k in text for k in ['光', '电', '声音', '热', '磁', '运动', '力', '机械']):
        return 'mid' if ('声音' in text or '光' in text or '电' in text) else 'high'
    if any(k in text for k in ['植物', '动物', '蚕', '生命', '人体', '健康', '生态']):
        return 'mid' if ('蚕' in text or '植物' in text or '动物' in text) else 'high'
    if any(k in text for k in ['地球', '宇宙', '月', '太阳', '岩石', '土壤', '天气', '水']):
        return 'low' if ('天气' in text or '太阳' in text or '月' in text) else 'mid'
    return 'low'


def en_pool(name):
    n = name or ''
    if 'Part A' in n and ('greet' in n or 'Who' in n or 'What' in n):
        return 'sent'
    if 'Project' in n:
        return 'word'
    return 'word' if rng.random() < 0.5 else 'sent'


def build_subject(subject, grades, pools, picker, prefix_map):
    cat = json.load(open(os.path.join(QB, '_catalog.json'), encoding='utf-8'))
    total = 0
    for g in grades:
        books = [b for b in cat['books'] if b['subjectCode'] == subject and b['grade'] == g]
        if not books:
            continue
        GLOBAL = set()
        lines = ['<?xml version="1.0" encoding="UTF-8"?>',
                 f'<bank format="1" subject="{subject}" grade="{g}" textbook="人教版">', '']
        for bk in books:
            lines.append(f'  <book term="{bk["term"]}" title="{bk["book"]}">')
            for u in bk['units']:
                lines.append(f'    <unit name="{u["name"]}" type="新授单元">')
                for ti, t in enumerate(u['topics'], 1):
                    pool_key = picker(g, t['name'], u['name']) if subject != 'english' else picker(t['name'])
                    pool = pools[pool_key]
                    items = []
                    k = ti % max(1, len(pool))
                    for i in range(len(pool)):
                        row = pool[(k + i) % len(pool)]
                        if row[0] in GLOBAL:
                            continue
                        GLOBAL.add(row[0])
                        items.append(row)
                        need = 4 if subject == 'english' else 2
                        if len(items) >= need:
                            break
                    if not items:
                        continue
                    lines.append(f'      <topic id="{t["id"]}" name="{t["name"]}" qcount="{len(items)}">')
                    for qi, (stem, ans, opts, note) in enumerate(items, 1):
                        x = q(stem, ans, opts, note)
                        os_ = list(x['opts']); rng.shuffle(os_)
                        an = os_.index(x['ans']) + 1
                        lines.append(f'    <q id="{t["id"]}-{qi:03d}" ans="{an}" review="ok">')
                        lines.append(f'      <stem>{esc(x["stem"])}</stem>')
                        for o in os_:
                            lines.append(f'      <o>{esc(o)}</o>')
                        lines.append(f'      <note>{esc(x["note"])}</note>')
                        lines.append('    </q>')
                        total += 1
                    lines.append('      </topic>')
                lines.append('    </unit>')
            lines.append('  </book>')
        lines.append('</bank>')
        out = os.path.join(QB, f'g{g}-{prefix_map[subject]}.xml')
        open(out, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
        print('写出', out)
    return total


def esc(s):
    return str(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


if __name__ == '__main__':
    t1 = build_subject('chinese', [1, 2, 3, 4, 5, 6], CH_POOLS, ch_pool, {'chinese': 'chinese'})
    t2 = build_subject('science', [1, 2, 3, 4, 5, 6], SC_POOLS, sc_pool, {'science': 'science'})
    t3 = build_subject('english', [3, 4, 5, 6], EN_POOLS, en_pool, {'english': 'english'})
    print('题数 语文', t1, '科学', t2, '英语', t3)
