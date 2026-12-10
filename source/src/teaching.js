/* ================= 教学模块 =================
   中国小学 1-6 年级四科题库练习。
   - 练习题按「年级 → 学科 → 单元 → 条目」分级浏览
   - 每道题连续答对 3 次即永久掌握，之后不再抽到
   - 进度单独存 data/teaching-progress.xml（不进主存档）
   - 题库来自 question-bank/g{年级}-{学科}.xml，按需懒加载
   - 主观解答数学应用题使用独立 JSON 侧载数据，不记进度/掌握/奖励
*/
(function () {
  const A = window.App;

  const SUBJECT_NAME = { chinese: '语文', math: '数学', science: '科学', english: '英语' };
  const GRADES = ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'];
  /* 24 个教学模块：1–6 年级 × 语文 / 数学 / 科学，另含 1–6 年级英语（低年级为启蒙内容） */
  const MODULES = (() => {
    const out = [];
    for (let g = 1; g <= 6; g++) {
      ['chinese', 'math', 'science', 'english'].forEach(s => out.push([g, s]));
    }
    return out;
  })();
  const MASTER_STREAK = 3;          // 连对 3 次即掌握
  const MASTERED_PER_GEM = 10;      // 每掌握 10 道题奖励 1 宝石
  const GEMS_PER_REWARD = 1;
  const GEM_TIER_FIELD = 'teachingGemTiers';

  // 运行时状态（不进存档）
  const T = {
    bank: {},              // 'g1-math' -> 解析后的题库对象
    loading: {},
    progress: null,        // { topicId: { qid: {s: streak, ok: 1} } }
    progressIndex: null,   // { total, ids } 全题库进度索引
    progressIndexAttempted: false,
    progressDirty: false,
    progressLoaded: false,   // 只有成功读取（含服务端确实为空）后才允许写回
    progressWritable: false, // 读取失败时为 false，杜绝空进度覆盖云端记录
    rewardsSynced: false,
    view: { grade: null, subject: null, unitIdx: null },  // 浏览位置
    practice: null,        // 当前练习会话
    applicationProblems: null,
    applicationProblemsLoading: null,
    applicationProblemsError: null,
    applicationView: null, // 独立应用题浏览，不写入教学进度
    saveTimer: null,
  };

  /* ---------------- 进度存取 ---------------- */

  function emptyProgress () {
    return { topics: {}, gemTiers: 0 };
  }

  function parseProgress (text) {
    const out = emptyProgress();
    if (!text) return out;
    try {
      const doc = new DOMParser().parseFromString(text, 'application/xml');
      if (doc.querySelector('parsererror')) return out;
      const tiers = parseInt(doc.documentElement.getAttribute('gemTiers') || '0', 10);
      out.gemTiers = Number.isFinite(tiers) && tiers > 0 ? tiers : 0;
      doc.querySelectorAll('topic').forEach(tp => {
        const tid = tp.getAttribute('id');
        if (!tid) return;
        const qt = {};
        tp.querySelectorAll('q').forEach(q => {
          const qid = q.getAttribute('id');
          if (!qid) return;
          qt[qid] = {
            s: parseInt(q.getAttribute('streak') || '0', 10) || 0,
            ok: q.getAttribute('ok') === '1' ? 1 : 0,
            n: parseInt(q.getAttribute('seen') || '0', 10) || 0,
          };
        });
        out.topics[tid] = qt;
      });
    } catch (e) { /* 解析失败按空进度处理，不阻断游戏 */ }
    return out;
  }

  function progressToXml (p) {
    const lines = ['<?xml version="1.0" encoding="UTF-8"?>',
      '<progress format="1" gemTiers="' + (Math.max(0, Math.floor(Number(p.gemTiers) || 0))) + '" updated="' + new Date().toISOString() + '">', '<topics>'];
    Object.keys(p.topics).sort().forEach(tid => {
      const qt = p.topics[tid];
      const ids = Object.keys(qt).sort();
      if (!ids.length) return;
      // 只写答过的题，避免文件无谓膨胀
      const rows = ids.filter(qid => qt[qid].n > 0);
      if (!rows.length) return;
      lines.push('  <topic id="' + tid + '">');
      rows.forEach(qid => {
        const r = qt[qid];
        lines.push('    <q id="' + qid + '" streak="' + r.s + '" ok="' + (r.ok ? 1 : 0) + '" seen="' + r.n + '"/>');
      });
      lines.push('  </topic>');
    });
    lines.push('</topics>', '</progress>');
    return lines.join('\n');
  }

  A.teachLoadProgress = async function () {
    if (T.progress) return T.progress;
    try {
      const res = await fetch('api/progress', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      // 服务端没有进度文件时返回空内容，此时新建空进度是安全的
      T.progress = parseProgress(text);
      T.progressLoaded = true;
      T.progressWritable = true;
    } catch (e) {
      // 读取失败时进度未知，绝不能用空进度覆盖云端已有记录
      T.progress = emptyProgress();
      T.progressLoaded = false;
      T.progressWritable = false;
      A.toast('教学进度读取失败，本次答题不会保存进度', 'bad', 5000);
    }
    return T.progress;
  };

  A.teachLoadProgressIndex = async function () {
    if (T.progressIndex) return T.progressIndex;
    try {
      const res = await fetch('question-bank/progress-index.xml', { cache: 'no-store' });
      const data = res.ok ? await res.json() : null;
      if (data && Number(data.total) > 0 && Array.isArray(data.ids)) {
        T.progressIndex = {
          total: Number(data.total),
          ids: data.ids,
          modules: data.modules && typeof data.modules === 'object' ? data.modules : null,
        };
      }
    } catch (e) { /* 总进度索引不可用时只隐藏总进度 */ }
    T.progressIndexAttempted = true;
    return T.progressIndex;
  };

  function masteredCount () {
    if (!T.progress || !T.progressIndex) return 0;
    const mastered = new Set();
    Object.keys(T.progress.topics || {}).forEach(tid => {
      const qt = T.progress.topics[tid] || {};
      Object.keys(qt).forEach(qid => { if (qt[qid] && qt[qid].ok) mastered.add(qid); });
    });
    let done = 0;
    T.progressIndex.ids.forEach(qid => { if (mastered.has(qid)) done++; });
    return done;
  }

  function moduleProgressFromIndex (key) {
    if (!T.progress || !T.progressIndex || !T.progressIndex.modules) return null;
    const topics = T.progressIndex.modules[key];
    if (!Array.isArray(topics)) return null;
    let mastered = 0;
    let total = 0;
    topics.forEach(topic => {
      const start = Number(topic.start);
      const count = Number(topic.count);
      if (!topic.id || !Number.isInteger(start) || !Number.isInteger(count) || start < 0 || count < 0) return;
      total += count;
      const records = T.progress.topics[topic.id] || {};
      for (let i = start; i < start + count; i++) {
        const qid = T.progressIndex.ids[i];
        if (qid && records[qid] && records[qid].ok) mastered++;
      }
    });
    return { mastered, total };
  }

  function rewardTiers () {
    const fromSave = A.state && A.state.user && A.state.user.achievements
      ? Number(A.state.user.achievements[GEM_TIER_FIELD]) || 0 : 0;
    const fromProgress = T.progress ? Number(T.progress.gemTiers) || 0 : 0;
    return Math.max(0, Math.floor(Math.max(fromSave, fromProgress)));
  }

  // 奖励档位写进主存档，和宝石原子保存；教学进度里的 gemTiers 只作镜像。
  function settleMasteryRewards () {
    if (!T.progress || !T.progressIndex || !A.state || !A.state.user) return 0;
    // 进度没读成功时掌握数是未知的，凭空进度结算会误判甚至重复发奖
    if (!T.progressWritable) return 0;
    T.rewardsSynced = true;
    const target = Math.floor(masteredCount() / MASTERED_PER_GEM);
    const old = rewardTiers();
    if (target <= old) {
      T.progress.gemTiers = old;
      return 0;
    }
    const gained = (target - old) * GEMS_PER_REWARD;
    const u = A.state.user;
    if (!u.achievements) u.achievements = {};
    u.achievements[GEM_TIER_FIELD] = target;
    T.progress.gemTiers = target;
    T.progressDirty = true;
    A.addGems(gained);
    A.save();
    A.teachSaveProgress(true);
    if (A.log && A.log.info) A.log.info('教学', '掌握奖励', { gems: gained, mastered: target * MASTERED_PER_GEM });
    return gained;
  }

  function overallProgress () {
    if (!T.progress || !T.progressIndex) return null;
    const done = masteredCount();
    const tiers = rewardTiers();
    return {
      done,
      total: T.progressIndex.total,
      pct: pct(done, T.progressIndex.total),
      tiers,
      remaining: Math.max(0, (tiers + 1) * MASTERED_PER_GEM - done)
    };
  }

  A.teachSaveProgress = async function (immediate, opts) {
    if (!T.progress) return;
    // 读取失败时进度未知，任何写回都会把已有记录清空，因此直接放弃保存
    if (!T.progressWritable) {
      T.progressDirty = false;
      clearTimeout(T.saveTimer);
      T.saveTimer = null;
      return;
    }
    if (!immediate) {
      // 合并短时间内的多次保存
      T.progressDirty = true;
      clearTimeout(T.saveTimer);
      T.saveTimer = setTimeout(() => A.teachSaveProgress(true), 400);
      return;
    }
    // 立即保存时取消尚未触发的防抖，避免同一次答题写两遍
    clearTimeout(T.saveTimer);
    T.saveTimer = null;
    const body = progressToXml(T.progress);
    try {
      const res = await fetch('api/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/xml; charset=utf-8', 'X-Habitica-Client': '1' },
        body,
        keepalive: !!(opts && opts.keepalive),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      T.progressDirty = false;
    } catch (e) {
      A.toast('教学进度保存失败：' + e.message, 'bad');
    }
  };

  /* ---------------- 题库加载 ---------------- */

  function bankKey (grade, subject) {
    return 'g' + grade + '-' + subject;
  }

  A.teachLoadBank = function (grade, subject) {
    const key = bankKey(grade, subject);
    if (T.bank[key]) return Promise.resolve(T.bank[key]);
    if (T.loading[key]) return T.loading[key];
    const url = 'question-bank/' + key + '.xml';
    T.loading[key] = fetch(url, { cache: 'no-store' })
      .then(res => {
        if (!res.ok) throw new Error(res.status === 404 ? '这个年级还没有' + SUBJECT_NAME[subject] + '题库' : 'HTTP ' + res.status);
        return res.text();
      })
      .then(text => {
        const doc = new DOMParser().parseFromString(text, 'application/xml');
        if (doc.querySelector('parsererror')) throw new Error('题库文件格式有误：' + url);
        const bank = parseBank(doc, grade, subject);
        T.bank[key] = bank;
        delete T.loading[key];
        return bank;
      })
      .catch(err => {
        delete T.loading[key];
        throw err;
      });
    return T.loading[key];
  };

  function loadApplicationProblems () {
    if (T.applicationProblems) return Promise.resolve(T.applicationProblems);
    if (T.applicationProblemsLoading) return T.applicationProblemsLoading;
    T.applicationProblemsError = null;
    T.applicationProblemsLoading = fetch('question-bank/application-problems.json', { cache: 'no-store' })
      .then(res => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(data => {
        if (!data || data.format !== 1 || !data.byGrade) throw new Error('应用题文件格式有误');
        for (let grade = 1; grade <= 6; grade++) {
          const questions = data.byGrade[String(grade)];
          if (!Array.isArray(questions)) throw new Error('缺少' + GRADES[grade - 1] + '应用题数据');
          questions.forEach(q => {
            if (!q.id || !q.stem || !q.answer || !q.solution || Object.prototype.hasOwnProperty.call(q, 'options')) {
              throw new Error('应用题字段不完整或包含选项');
            }
          });
        }
        T.applicationProblems = data;
        return data;
      })
      .catch(err => {
        T.applicationProblemsError = err;
        throw err;
      })
      .finally(() => { T.applicationProblemsLoading = null; });
    return T.applicationProblemsLoading;
  }

  function parseBank (doc, grade, subject) {
    const out = { grade, subject, books: [], topics: {}, order: [] };
    doc.querySelectorAll('book').forEach(bk => {
      const book = {
        term: bk.getAttribute('term') || 'up',
        title: bk.getAttribute('title') || '',
        units: [],
      };
      bk.querySelectorAll('unit').forEach(un => {
        const unit = { name: un.getAttribute('name') || '', type: un.getAttribute('type') || '', topics: [] };
        un.querySelectorAll('topic').forEach(tp => {
          const topic = {
            id: tp.getAttribute('id') || '',
            name: tp.getAttribute('name') || '',
            questions: [],
          };
          tp.querySelectorAll('q').forEach(q => {
            const opts = Array.from(q.querySelectorAll('o')).map(o => o.textContent.trim());
            const img = q.querySelector('img');
            const stemEl = q.querySelector('stem');
            topic.questions.push({
              id: q.getAttribute('id') || '',
              ans: parseInt(q.getAttribute('ans') || '1', 10),
              review: q.getAttribute('review') || 'ok',
              stem: stemEl ? stemEl.textContent.trim() : '',
              note: (q.querySelector('note') || {}).textContent || '',
              img: img ? img.getAttribute('src') : null,
              options: opts,
            });
          });
          out.topics[topic.id] = topic;
          out.order.push(topic.id);
          unit.topics.push(topic);
        });
        book.units.push(unit);
      });
      out.books.push(book);
    });
    return out;
  }

  /* ---------------- 统计 ---------------- */

  function topicStats (topic) {
    const p = T.progress ? T.progress.topics[topic.id] || {} : {};
    let mastered = 0;
    topic.questions.forEach(q => {
      if (p[q.id] && p[q.id].ok) mastered++;
    });
    return { mastered, total: topic.questions.length };
  }

  function pct (a, b) {
    return b > 0 ? Math.round(a / b * 100) : 0;
  }

  function barHTML (a, b, color) {
    const w = pct(a, b);
    return `<div class="bar" style="height:8px"><i style="width:${w}%;background:${color || 'var(--ok)'}"></i></div>`;
  }

  /* ---------------- 视图：年级 ---------------- */

  function finishTeachingLoad () {
    const gained = settleMasteryRewards();
    if (gained > 0) A.toast(`教学奖励：每掌握 ${MASTERED_PER_GEM} 道题得 ${GEMS_PER_REWARD} 宝石 · +${gained} 宝石`, 'gold', 4200);
    A.render();
  }

  A.renderTeaching = function () {
    if (!T.progress) {
      // 首次进入先异步载入进度与题库索引
      Promise.all([A.teachLoadProgress(), A.teachLoadProgressIndex()]).then(finishTeachingLoad);
      return '<div class="card"><div class="section-title">教学</div><div class="empty">正在读取教学进度…</div></div>';
    }
    if (!T.progressIndex && !T.progressIndexAttempted) {
      A.teachLoadProgressIndex().then(finishTeachingLoad);
      return '<div class="card"><div class="section-title">教学</div><div class="empty">正在读取教学进度…</div></div>';
    }
    const v = T.view;
    if (T.applicationView) return renderApplicationProblem();
    if (T.practice) return renderPractice();
    if (v.grade && v.subject && v.unitIdx !== null) return renderTopicList();
    if (v.grade && v.subject) return renderUnitList();
    return renderModuleList();
  };

  /* ---------------- 视图：24 个「年级 + 学科」模块 ---------------- */

  function renderModuleList () {
    const card = (g, s) => {
      const key = bankKey(g, s);
      const bk = T.bank[key];
      const miss = (T.bankMissing || {})[key];
      let stats = null;
      if (bk) {
        stats = { mastered: 0, total: 0 };
        bk.order.forEach(tid => {
          const st = topicStats(bk.topics[tid]);
          stats.mastered += st.mastered;
          stats.total += st.total;
        });
      } else {
        stats = moduleProgressFromIndex(key);
      }
      const hasProgress = stats && stats.total > 0;
      const masteryRatio = hasProgress ? Math.min(1, Math.max(0, stats.mastered / stats.total)) : 0;
      const progressClass = masteryRatio <= 0 ? ''
        : masteryRatio < 0.30 ? 't-progress-red'
          : masteryRatio < 0.50 ? 't-progress-orange'
            : masteryRatio <= 0.70 ? 't-progress-light-orange'
              : masteryRatio < 1 ? 't-progress-green' : 't-progress-blue';
      const sub = hasProgress
        ? `已掌握 ${stats.mastered}/${stats.total} · ${pct(stats.mastered, stats.total)}%`
        : (miss ? '暂无题库' : '进度暂不可用');
      return `<button class="card t-module-card${progressClass ? ' ' + progressClass : ''}" data-act="t-module" data-g="${g}" data-s="${s}"
        style="--t-progress:${masteryRatio * 100}%;padding:14px;text-align:left;border:1px solid var(--line);cursor:pointer">
        <div style="font-size:15px;font-weight:600;margin-bottom:6px">${SUBJECT_NAME[s]}</div>
        <div class="small mut">${sub}</div>
      </button>`;
    };
    const blocks = GRADES.map((gname, i) => {
      const g = i + 1;
      const subs = MODULES.filter(m => m[0] === g).map(m => m[1]);
      const sep = i === 0 ? 'margin-top:6px' : 'margin-top:18px;padding-top:12px;border-top:1px dashed var(--line)';
      return `<div class="section-title" style="${sep}">
          ${gname}<span class="pill" style="margin-left:8px">${subs.length} 个学科</span>
        </div>
        <div class="items grade-grid">${subs.map(s => card(g, s)).join('')}</div>`;
    }).join('');
    const totalProgress = overallProgress();
    const totalHTML = totalProgress ? `<div style="margin:8px 0 14px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--card)">
        <div class="spread" style="margin-bottom:6px">
          <div style="font-weight:600">总进度</div>
          <div class="small mut">已掌握 <b>${totalProgress.done}</b> / ${totalProgress.total} 道题 · ${totalProgress.pct}%</div>
        </div>
        ${barHTML(totalProgress.done, totalProgress.total)}
        <div class="small mut" style="margin-top:7px">
          ${icon('gem')} 每掌握 ${MASTERED_PER_GEM} 道题获得 ${GEMS_PER_REWARD} 宝石 · 已领取 ${totalProgress.tiers} 宝石 · 下一档还需 ${totalProgress.remaining} 道
        </div>
      </div>` : '';
    return `<div class="card">
      <div class="spread" style="margin-bottom:4px">
        <div class="section-title" style="margin:0">${icon('star-badge')}教学</div>
        <div class="mut small">共 ${MODULES.length} 个模块 · 连对 3 次即掌握</div>
      </div>
      ${totalHTML}
      <div class="small mut" style="margin-bottom:6px">
        每个年级一个板块，板块内是这个年级的学科；一年级、二年级英语为启蒙内容。
      </div>
      ${blocks}
    </div>`;
  }

  /* 旧的「先选年级再选学科」两级入口已合并为 renderModuleList 的年级 + 学科模块卡片 */

  /* 数学按四个领域（book term="all"），其他学科仍是 册 → 单元 → 条目 */
  function renderUnitList () {
    const g = T.view.grade, s = T.view.subject;
    const key = bankKey(g, s);
    if (!T.bank[key]) {
      A.teachLoadBank(g, s).then(() => A.render()).catch(err => {
        T.view = { grade: null, subject: null, unitIdx: null };
        T.bankMissing = T.bankMissing || {};
        T.bankMissing[key] = err.message;
        A.render();
      });
      return `<div class="card"><div class="empty">正在加载题库…</div></div>`;
    }
    const bank = T.bank[key];
    if (s === 'math' && !T.applicationProblems && !T.applicationProblemsLoading && !T.applicationProblemsError) {
      loadApplicationProblems().then(() => A.render()).catch(() => A.render());
    }
    const isDomain = bank.books.length === 1 && bank.books[0].term === 'all';
    const rows = [];
    bank.books.forEach((book, bi) => {
      book.units.forEach((unit, ui) => {
        let m = 0, t = 0;
        unit.topics.forEach(tp => { const st = topicStats(tp); m += st.mastered; t += st.total; });
        if (t === 0) return;
        if (isDomain) {
          const tid = unit.topics[0] ? unit.topics[0].id : '';
          rows.push(`<button class="card" data-act="t-domain" data-t="${tid}"
            style="padding:14px;text-align:left;border:1px solid var(--line);background:var(--card);cursor:pointer;display:flex;flex-direction:column;gap:4px">
            <div style="font-weight:600;font-size:15px;line-height:1.45">${A.esc(unit.name)}</div>
            <div class="small mut">${t} 道题 · 已掌握 ${m} · ${pct(m, t)}%</div>
            ${barHTML(m, t)}
            <div class="small" style="color:var(--accent);margin-top:2px">开始练习 ›</div>
          </button>`);
        } else {
          rows.push(`<button class="card" data-act="t-unit" data-b="${bi}" data-u="${ui}"
            style="padding:14px;text-align:left;border:1px solid var(--line);background:var(--card);cursor:pointer;display:flex;flex-direction:column;gap:4px">
            <div style="font-weight:600;font-size:14px;line-height:1.45">${A.esc(unit.name)}</div>
            <div class="small mut">${book.title} · ${unit.topics.length} 个条目</div>
            <div class="small mut">已掌握 ${m}/${t} · ${pct(m, t)}%</div>
            ${barHTML(m, t)}
            <div class="small" style="color:var(--accent);margin-top:2px">查看条目 ›</div>
          </button>`);
        }
      });
    });
    if (s === 'math') rows.push(renderApplicationProblemCard(g));
    const tip = isDomain
      ? (s === 'math'
        ? '按课标四个领域练习；应用题为独立部分，不纳入总进度与奖励。'
        : '按课标四个领域练习：物质科学 / 生命科学 / 地球与宇宙科学 / 技术与工程。')
      : '按教材单元练习，进入单元后选择条目。';
    return `<div class="card">
      <div class="row" style="margin-bottom:12px">
        <button class="btn ghost sm" data-act="t-back">‹ 返回</button>
        <div class="section-title" style="margin:0">${GRADES[g - 1]} · ${SUBJECT_NAME[s]}</div>
      </div>
      <div class="small mut" style="margin-bottom:10px">${tip}</div>
      ${rows.length ? `<div class="items list-grid">${rows.join('')}</div>` : '<div class="empty">这个模块还没有题目</div>'}
    </div>`;
  }

  function renderApplicationProblemCard (grade) {
    const questions = T.applicationProblems ? T.applicationProblems.byGrade[String(grade)] : null;
    const count = questions ? questions.length : 0;
    const style = 'padding:14px;text-align:left;border:1px solid var(--line);background:var(--card);display:flex;flex-direction:column;gap:4px;width:100%';
    if (T.applicationProblemsError) {
      return `<button class="card" data-act="t-app-retry" data-g="${grade}" style="${style}">
        <div style="font-weight:600;font-size:15px">应用题</div>
        <div class="small mut">加载失败，点击重试</div>
        <div class="small" style="color:var(--accent);margin-top:2px">重试 ›</div>
      </button>`;
    }
    if (T.applicationProblemsLoading) {
      return `<div class="card" style="${style}">
        <div style="font-weight:600;font-size:15px">应用题</div>
        <div class="small mut">正在加载独立题目…</div>
      </div>`;
    }
    if (!count) {
      return `<div class="card" style="${style};opacity:.78">
        <div class="spread"><div style="font-weight:600;font-size:15px">应用题</div><span class="pill">0 道</span></div>
        <div class="small mut">当前年级暂无适合纳入的应用题</div>
        <div class="small mut">此独立部分不计入总进度与奖励</div>
      </div>`;
    }
    return `<button class="card" data-act="t-app-open" data-g="${grade}" style="${style}">
      <div class="spread"><div style="font-weight:600;font-size:15px">应用题</div><span class="pill">${count} 道</span></div>
      <div class="small mut">问答题与情境填空 · 独立浏览</div>
      <div class="small mut">不计入总进度、掌握数与宝石奖励</div>
      <div class="small" style="color:var(--accent);margin-top:2px">查看题目 ›</div>
    </button>`;
  }

  function renderTopicList () {
    const g = T.view.grade, s = T.view.subject;
    const key = bankKey(g, s);
    const bank = T.bank[key];
    const book = bank.books[T.view.bookIdx];
    const unit = book.units[T.view.unitIdx];
    const rows = unit.topics.map(tp => {
      const st = topicStats(tp);
      const done = st.mastered === st.total && st.total > 0;
      return `<div class="card" style="padding:14px;border:1px solid var(--line);background:var(--card);display:flex;flex-direction:column;gap:4px">
        <div style="font-weight:600;font-size:14px;line-height:1.45;${done ? 'color:var(--ok)' : ''}">${A.esc(tp.name)}${done ? ' ✓ 已全部掌握' : ''}</div>
        <div class="small mut">已掌握 ${st.mastered}/${st.total} · ${pct(st.mastered, st.total)}%</div>
        ${barHTML(st.mastered, st.total)}
        <button class="btn sm" data-act="t-start" data-t="${tp.id}" style="margin-top:6px;width:100%">练习</button>
      </div>`;
    });
    return `<div class="card">
      <div class="row" style="margin-bottom:12px">
        <button class="btn ghost sm" data-act="t-back">‹ 返回</button>
        <div class="section-title" style="margin:0">${A.esc(unit.name)}</div>
      </div>
      ${rows.length ? `<div class="items list-grid">${rows.join('')}</div>` : '<div class="empty">这个单元还没有题目</div>'}
    </div>`;
  }

  /* ---------------- 独立应用题：只浏览题目与参考解答，不记教学进度 ---------------- */

  function readTexGroup (text, openIndex) {
    if (text[openIndex] !== '{') return null;
    let depth = 0;
    for (let i = openIndex; i < text.length; i++) {
      if (text[i] === '\\') { i++; continue; }
      if (text[i] === '{') depth++;
      else if (text[i] === '}' && --depth === 0) return { value: text.slice(openIndex + 1, i), end: i };
    }
    return null;
  }

  function replaceTexGroup (source, command, render) {
    let out = source;
    const token = '\\' + command;
    let pos = 0;
    while (pos < out.length) {
      const start = out.indexOf(token, pos);
      if (start < 0) break;
      let cursor = start + token.length;
      if (/[A-Za-z]/.test(out[cursor] || '')) { pos = cursor; continue; }
      while (/\s/.test(out[cursor] || '')) cursor++;
      const group = readTexGroup(out, cursor);
      if (!group) { pos = cursor; continue; }
      const replacement = render(group.value);
      out = out.slice(0, start) + replacement + out.slice(group.end + 1);
      pos = start + replacement.length;
    }
    return out;
  }

  function replaceTexPair (source, command, render) {
    let out = source;
    const token = '\\' + command;
    let pos = 0;
    while (pos < out.length) {
      const start = out.indexOf(token, pos);
      if (start < 0) break;
      let cursor = start + token.length;
      if (/[A-Za-z]/.test(out[cursor] || '')) { pos = cursor; continue; }
      while (/\s/.test(out[cursor] || '')) cursor++;
      const first = readTexGroup(out, cursor);
      if (!first) { pos = cursor; continue; }
      cursor = first.end + 1;
      while (/\s/.test(out[cursor] || '')) cursor++;
      const second = readTexGroup(out, cursor);
      if (!second) { pos = cursor; continue; }
      const replacement = render(first.value, second.value);
      out = out.slice(0, start) + replacement + out.slice(second.end + 1);
      pos = start + replacement.length;
    }
    return out;
  }

  const TEX_COMMANDS = Object.freeze({
    times: '×', cdot: '×', ast: '∗',
    div: '÷',
    leq: '≤', le: '≤', geq: '≥', ge: '≥',
    neq: '≠', ne: '≠', approx: '≈', equiv: '≡',
    pm: '±', mp: '∓',
    cdots: '…', ldots: '…', dots: '…',
    infty: '∞', pi: 'π', sum: '∑', prod: '∏',
    in: '∈', notin: '∉', nmid: '∤', mid: '|',
    circ: '°', star: '⋆', odot: '⊙', square: '□', triangle: '△', Box: '□',
    lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉',
    gcd: 'gcd', max: 'max', min: 'min',
    to: '→', rightarrow: '→', longrightarrow: '→', leftarrow: '←', leftrightarrow: '↔',
    bmod: ' mod ', varnothing: '∅', setminus: '∖', cap: '∩', cup: '∪',
    lt: '<', gt: '>', item: '• ',
    big: '', Big: '', bigg: '', Bigg: '', bigl: '', Bigl: '', bigr: '', Bigr: '', biggl: '', Biggl: '', biggr: '', Biggr: ''
  });

  function replaceTexCommands (source) {
    return String(source || '').replace(/\\([A-Za-z]+)\*?(?![A-Za-z])/g, (match, command) =>
      Object.prototype.hasOwnProperty.call(TEX_COMMANDS, command) ? TEX_COMMANDS[command] : command);
  }

  function texToPlain (source, depth) {
    if ((depth || 0) > 8) return String(source || '').replace(/[{}]/g, '');
    let out = String(source || '')
      .replace(/\\begin\{[^{}]+\}(?:\{[^{}]*\})?/g, '')
      .replace(/\\end\{[^{}]+\}/g, '')
      .replace(/\\\\(?:\[[^\]]*\])?/g, '\n')
      .replace(/\\(?:left|right|displaystyle|textstyle|scriptstyle|limits|nolimits)(?![A-Za-z])/g, '')
      .replace(/\\hline(?![A-Za-z])/g, '')
      .replace(/\\(?:,|;|!|:|quad|qquad)(?![A-Za-z])/g, ' ');

    const fracPattern = /\\(?:dfrac|tfrac|frac)\s*\{/g;
    let match;
    let guard = 0;
    while ((match = fracPattern.exec(out)) && guard++ < 300) {
      const firstOpen = match.index + match[0].lastIndexOf('{');
      const numerator = readTexGroup(out, firstOpen);
      if (!numerator) { fracPattern.lastIndex = firstOpen + 1; continue; }
      let secondOpen = numerator.end + 1;
      while (/\s/.test(out[secondOpen] || '')) secondOpen++;
      const denominator = readTexGroup(out, secondOpen);
      if (!denominator) { fracPattern.lastIndex = secondOpen + 1; continue; }
      const replacement = '(' + texToPlain(numerator.value, (depth || 0) + 1) + ')/(' + texToPlain(denominator.value, (depth || 0) + 1) + ')';
      out = out.slice(0, match.index) + replacement + out.slice(denominator.end + 1);
      fracPattern.lastIndex = 0;
    }

    out = replaceTexPair(out, 'binom', (n, k) => 'C(' + texToPlain(n, (depth || 0) + 1) + ', ' + texToPlain(k, (depth || 0) + 1) + ')');
    out = replaceTexGroup(out, 'sqrt', value => '√(' + texToPlain(value, (depth || 0) + 1) + ')');
    out = replaceTexGroup(out, 'text', value => texToPlain(value, (depth || 0) + 1));
    out = replaceTexGroup(out, 'mathrm', value => texToPlain(value, (depth || 0) + 1));
    out = replaceTexGroup(out, 'operatorname', value => texToPlain(value, (depth || 0) + 1));
    out = replaceTexGroup(out, 'boxed', value => texToPlain(value, (depth || 0) + 1));
    out = replaceTexGroup(out, 'overline', value => texToPlain(value, (depth || 0) + 1) + '\u0305');
    out = replaceTexGroup(out, 'dot', value => texToPlain(value, (depth || 0) + 1) + String.fromCharCode(0x0307));
    out = replaceTexGroup(out, 'pmod', value => ' mod ' + texToPlain(value, (depth || 0) + 1));
    out = replaceTexGroup(out, 'tag', () => '');
    out = out.replace(/\\dot\s*([A-Za-z0-9])/g, (match, value) => value + String.fromCharCode(0x0307));
    out = replaceTexCommands(out);
    out = out
      .replace(/\\\{/g, '{').replace(/\\\}/g, '}')
      .replace(/\\(?:times|cdot|ast)\b/g, '×')
      .replace(/\\div\b/g, '÷')
      .replace(/\\(?:leq|le)\b/g, '≤').replace(/\\(?:geq|ge)\b/g, '≥')
      .replace(/\\(?:neq|ne)\b/g, '≠').replace(/\\approx\b/g, '≈')
      .replace(/\\equiv\b/g, '≡').replace(/\\pm\b/g, '±').replace(/\\mp\b/g, '∓')
      .replace(/\\(?:cdots|ldots|dots)\b/g, '…')
      .replace(/\\(?:infty)\b/g, '∞').replace(/\\pi\b/g, 'π')
      .replace(/\\sum\b/g, '∑').replace(/\\prod\b/g, '∏')
      .replace(/\\in\b/g, '∈').replace(/\\notin\b/g, '∉').replace(/\\nmid\b/g, '∤')
      .replace(/\\mid\b/g, '|').replace(/\\circ\b/g, '°')
      .replace(/\\star\b/g, '☆').replace(/\\odot\b/g, '⊙').replace(/\\square\b/g, '□')
      .replace(/\\triangle\b/g, '△').replace(/\\Box\b/g, '□')
      .replace(/\\lfloor\b/g, '⌊').replace(/\\rfloor\b/g, '⌋')
      .replace(/\\gcd\b/g, 'gcd').replace(/\\max\b/g, 'max').replace(/\\min\b/g, 'min')
      .replace(/\\to\b/g, '→').replace(/\\rightarrow\b/g, '→').replace(/\\leftarrow\b/g, '←')
      .replace(/\\(?:,|;|:|!|quad|qquad)\b/g, ' ')
      .replace(/\\([A-Za-z]+)\*?/g, '$1')
      .replace(/\^\{([^{}]*)\}/g, '^$1').replace(/_\{([^{}]*)\}/g, '_$1')
      .replace(/\{([^{}]*)\}/g, '$1')
      .replace(/\s*&\s*/g, '  │  ')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/ *\n */g, '\n')
      .trim();
    return out;
  }

  function formatApplicationText (text) {
    const parts = String(text || '').split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g);
    return parts.map(part => {
      if (part.startsWith('$$') && part.endsWith('$$')) {
        return `<div class="app-math-block">${A.esc(texToPlain(part.slice(2, -2))).replace(/\n/g, '<br>')}</div>`;
      }
      if (part.startsWith('$') && part.endsWith('$')) {
        return `<span class="app-inline-math">${A.esc(texToPlain(part.slice(1, -1)))}</span>`;
      }
      return A.esc(part)
        .replace(/\\begin\{(?:itemize|enumerate)\}/g, '')
        .replace(/\\end\{(?:itemize|enumerate)\}/g, '')
        .replace(/\\item(?![A-Za-z])/g, '• ')
        .replace(/\n/g, '<br>');
    }).join('');
  }

  function renderApplicationProblem () {
    const view = T.applicationView;
    const questions = T.applicationProblems && T.applicationProblems.byGrade[String(view.grade)] || [];
    const q = questions[view.index];
    if (!q) {
      T.applicationView = null;
      return renderUnitList();
    }
    const answer = view.showAnswer ? `<div class="app-problem-answer">
        <div class="app-problem-answer-title">参考答案</div>
        <div class="app-problem-answer-text">${formatApplicationText(q.answer)}</div>
        <div class="app-problem-answer-title" style="margin-top:12px">解题过程</div>
        <div class="app-problem-solution">${formatApplicationText(q.solution)}</div>
      </div>
      <div class="row" style="justify-content:flex-end;margin-top:12px">
        <button class="btn" data-act="t-app-next">下一题 ›</button>
      </div>` : `<button class="btn" data-act="t-app-show-answer" style="margin-top:14px">查看答案</button>`;
    const points = (q.knowledgePoints || []).map(point => A.esc(point)).join('、');
    return `<div class="card app-problem-view">
      <div class="spread" style="margin-bottom:12px">
        <button class="btn ghost sm" data-act="t-app-exit">‹ 返回${GRADES[view.grade - 1]}数学</button>
        <span class="pill">第 ${view.index + 1} / ${questions.length} 题</span>
      </div>
      <div class="section-title" style="margin-bottom:8px">${GRADES[view.grade - 1]} · 数学应用题</div>
      <div class="small mut" style="margin-bottom:14px">独立浏览 · 不计入总进度、掌握数与宝石奖励</div>
      <div class="app-problem-stem">${formatApplicationText(q.stem)}</div>
      ${answer}
      ${points ? `<div class="small mut" style="margin-top:14px">知识点：${points}</div>` : ''}
      <div class="small mut" style="margin-top:8px">来源：${A.esc(q.source)} · ${A.esc(q.license)}</div>
    </div>`;
  }

  function pickQuestion (topic) {
    const p = T.progress.topics[topic.id] || {};
    const pool = topic.questions.filter(q => !(p[q.id] && p[q.id].ok));
    if (!pool.length) return null;
    // 尽量不与上一题重复
    const last = T.practice && T.practice.lastQid;
    const filtered = pool.length > 1 ? pool.filter(q => q.id !== last) : pool;
    return filtered[Math.floor(Math.random() * filtered.length)];
  }

  A.teachStart = function (topicId) {
    const g = T.view.grade, s = T.view.subject;
    const bank = T.bank[bankKey(g, s)];
    const topic = bank.topics[topicId];
    if (!topic) return;
    const q = pickQuestion(topic);
    if (!q) {
      A.toast('这个条目的题目已全部掌握', 'ok');
      return;
    }
    T.practice = { topicId, topic, q, answered: false, chosen: 0, streak: 0, lastQid: null, sessionRight: 0, sessionTotal: 0 };
    A.render();
  };

  function renderPractice () {
    const P = T.practice;
    const q = P.q;
    const p = T.progress.topics[P.topicId] || {};
    const rec = p[q.id] || { s: 0, ok: 0, n: 0 };
    const st = topicStats(P.topic);
    const opts = q.options.map((o, i) => {
      const n = i + 1;
      let cls = 'line';
      let extra = '';
      if (P.answered) {
        if (n === q.ans) { cls = ''; extra = 'background:var(--ok);color:#fff;border-color:var(--ok)'; }
        else if (n === P.chosen) { cls = ''; extra = 'background:var(--bad);color:#fff;border-color:var(--bad)'; }
        else extra = 'opacity:.55';
      }
      return `<button class="btn ${cls}" data-act="t-answer" data-n="${n}" ${P.answered ? 'disabled' : ''}
        style="display:block;width:100%;text-align:left;padding:12px 14px;margin-bottom:9px;font-size:14px;${extra}">
        <b style="margin-right:8px">${'ABCD'[i]}</b>${A.esc(o)}
      </button>`;
    }).join('');

    const feedback = P.answered ? `
      <div class="card" style="margin-top:12px;border-color:${P.chosen === q.ans ? 'var(--ok)' : 'var(--bad)'}">
        <div style="font-weight:600;color:${P.chosen === q.ans ? 'var(--ok)' : 'var(--bad)'};margin-bottom:6px">
          ${P.chosen === q.ans ? '✓ 答对了' : '✗ 答错了，正确答案是 ' + 'ABCD'[q.ans - 1]}
        </div>
        ${q.note ? `<div class="small" style="margin-bottom:6px">${A.esc(q.note)}</div>` : ''}
        <div class="small mut">
          本题连对 ${rec.s}/${MASTER_STREAK}${rec.ok ? '（已掌握）' : ''}
        </div>
      </div>` : '';

    return `<div class="card">
      <div class="spread" style="margin-bottom:10px">
        <button class="btn ghost sm" data-act="t-exit">‹ 退出练习</button>
        <div class="small mut">已掌握 ${st.mastered}/${st.total}</div>
      </div>
      <div class="small mut" style="margin-bottom:4px">${A.esc(P.topic.name)}</div>
      <div class="spread" style="margin-bottom:12px">
        <div style="font-size:15px;font-weight:600;line-height:1.6">
          ${A.esc(q.stem)}
        </div>
        <span class="pill">连对 ${rec.s}/${MASTER_STREAK}</span>
      </div>
      ${q.img ? `<div style="margin-bottom:12px"><img src="question-bank/${A.esc(q.img)}" alt="" style="max-width:100%;max-height:220px"></div>` : ''}
      ${opts}
      ${feedback}
      ${P.answered ? `<div class="row" style="justify-content:flex-end;margin-top:12px">
        <button class="btn" data-act="t-next">下一题 ›</button></div>` : ''}
    </div>`;
  }

  A.teachAnswer = function (n) {
    const P = T.practice;
    if (!P || P.answered) return;
    const q = P.q;
    P.answered = true;
    P.chosen = n;
    P.lastQid = q.id;

    const tp = T.progress.topics[P.topicId] || (T.progress.topics[P.topicId] = {});
    const rec = tp[q.id] || (tp[q.id] = { s: 0, ok: 0, n: 0 });
    rec.n++;
    if (n === q.ans) {
      rec.s++;
      P.sessionRight++;
      if (rec.s >= MASTER_STREAK) rec.ok = 1;
      if (A.sound) A.sound('up');
    } else {
      rec.s = 0;          // 答错连对清零
      if (A.sound) A.sound('down');
    }
    P.sessionTotal++;
    const gained = settleMasteryRewards();
    A.teachSaveProgress();
    A.render();
    if (gained > 0) A.toast(`教学奖励：每掌握 ${MASTERED_PER_GEM} 道题得 ${GEMS_PER_REWARD} 宝石 · +${gained} 宝石`, 'gold', 4200);
  };

  A.teachNext = function () {
    const P = T.practice;
    if (!P) return;
    const q = pickQuestion(P.topic);
    if (!q) {
      T.practice = null;
      A.toast('这个条目的题目已全部掌握！', 'ok');
      A.render();
      return;
    }
    T.practice = { topicId: P.topicId, topic: P.topic, q, answered: false, chosen: 0,
      streak: 0, lastQid: P.lastQid, sessionRight: P.sessionRight, sessionTotal: P.sessionTotal };
    A.render();
  };

  A.teachResetTopic = function (topicId) {
    const topic = lookupTopic(topicId);
    if (!topic) return;
    A.openModal('重置这个条目的进度', `
      <div class="small" style="line-height:1.9">
        <p>将把「<b>${A.esc(topic.name)}</b>」下所有题目的连对次数与掌握状态清零，题目重新可抽。</p>
        <p class="mut">这个操作只影响教学进度，不影响角色、金币和其它存档内容。</p>
      </div>
      <div class="row" style="justify-content:flex-end;margin-top:14px">
        <button class="btn ghost" data-act="closemodal">取消</button>
        <button class="btn" data-act="t-do-reset" data-t="${topicId}">确认重置</button>
      </div>`);
  };

  A.teachDoReset = function (topicId) {
    if (T.progress.topics[topicId]) delete T.progress.topics[topicId];
    A.teachSaveProgress(true);
    A.closeModal();
    A.toast('已重置');
    A.render();
  };

  function lookupTopic (topicId) {
    const g = T.view.grade, s = T.view.subject;
    const bank = T.bank[bankKey(g, s)];
    return bank ? bank.topics[topicId] : null;
  }

  function icon (name) {
    return A.icon ? A.icon(name, 'nav-ico') : '';
  }

  /* ---------------- 事件 ---------------- */

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (!act || act.indexOf('t-') !== 0) return;

    if (act === 't-module') { T.view = { grade: Number(el.dataset.g), subject: el.dataset.s, unitIdx: null }; A.render(); }
    else if (act === 't-app-open') {
      const grade = Number(el.dataset.g);
      const questions = T.applicationProblems && T.applicationProblems.byGrade[String(grade)] || [];
      if (questions.length) T.applicationView = { grade, index: 0, showAnswer: false };
      A.render();
    }
    else if (act === 't-app-retry') {
      T.applicationProblemsError = null;
      loadApplicationProblems().then(() => A.render()).catch(() => A.render());
      A.render();
    }
    else if (act === 't-app-show-answer') {
      if (T.applicationView) { T.applicationView.showAnswer = true; A.render(); }
    }
    else if (act === 't-app-next') {
      const view = T.applicationView;
      const questions = view && T.applicationProblems.byGrade[String(view.grade)] || [];
      if (view && questions.length) {
        view.index = (view.index + 1) % questions.length;
        view.showAnswer = false;
        A.render();
      }
    }
    else if (act === 't-app-exit') { T.applicationView = null; A.render(); }
    else if (act === 't-back') {
      if (T.practice) { T.practice = null; }
      else if (T.view.unitIdx !== null) { T.view.unitIdx = null; T.view.bookIdx = null; }
      else { T.view = { grade: null, subject: null, unitIdx: null }; }
      A.render();
    }
    else if (act === 't-domain') { A.teachStart(el.dataset.t); }
    else if (act === 't-unit') { T.view.bookIdx = Number(el.dataset.b); T.view.unitIdx = Number(el.dataset.u); A.render(); }
    else if (act === 't-start') { A.teachStart(el.dataset.t); }
    else if (act === 't-answer') { A.teachAnswer(Number(el.dataset.n)); }
    else if (act === 't-next') { A.teachNext(); }
    else if (act === 't-exit') { T.practice = null; A.render(); }
    else if (act === 't-reset') { A.teachResetTopic(el.dataset.t); }
    else if (act === 't-do-reset') { A.teachDoReset(el.dataset.t); }
  });

  /* 离开教学页签的即时保存已统一放进 app.js 的 A.switchTab（本模块先于 app.js 加载，
     在这里包装会被后加载的实现覆盖）。关页兜底在 core.js 的 pagehide 里。 */
})();
