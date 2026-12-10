/* ================= 任务系统 ================= */
(function () {
  const A = window.App;
  const HV = A.HV;
  const TYPE_LABEL = { habit: '习惯', daily: '日记', todo: '待办', reward: '奖励' };
  const PRI_LABEL = { 0.1: '琐碎', 1: '简单', 1.5: '中等', 2: '困难' };
  const DOW = [['su', '日'], ['mo', '一'], ['tu', '二'], ['we', '三'], ['th', '四'], ['fr', '五'], ['sa', '六']];

  /* 数量上限（按需求设定）：
     · 日记最多 10 个
     · 习惯：整个习惯列表每天共用 20 次「+」（不是每个习惯各 20 次）。「−」只能撤销今天自己点过的「+」，撤销后次数还回来。 */
  const DAILY_LIMIT = 10;
  const HABIT_DAILY_LIMIT = 20;

  function taskById (id) { return A.state.tasks.find(t => t.id === id); }

  function newTask (type) {
    return {
      id: A.uid(), type, text: '', notes: '', value: 0, priority: 1,
      checklist: [], tags: [], streak: 0, completed: false,
      frequency: 'daily', everyX: 1, repeat: { su: true, mo: true, tu: true, we: true, th: true, fr: true, sa: true, dayOfMonth: [] },
      dueDate: null, dateCreated: A.now(), history: [], counterUp: 0, counterDown: 0, group: {},
    };
  }

  function valueBadge (v) {
    if (v > 9) return { cls: 'pri-2', txt: '很难' };
    if (v > 4) return { cls: 'pri-1_5', txt: '偏难' };
    if (v < -9) return { cls: 'pri-1', txt: '很易' };
    return null;
  }

  /* 待办的截止时刻：按「截止那天结束」算，而不是表单里存的具体时分秒。
     · 表单新写入当天 23:59:59；旧档存的是 12:00，中午后会误判逾期，这里统一归一到当天末尾。
     · gmTimeOffset 叠加到同一时间轴，GM 拨时间后仍按游戏日历日判断。 */
  function dueDeadline (t) {
    const d = new Date(t.dueDate);
    const off = Number(A.state.gmTimeOffset) || 0;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime() + off;
  }

  /* 待办截止紧迫度（只看待办）：距离截止 7 天内绿色、4 天内橙色、2 天内红色，超时灰色。
     返回 { cls, label }，用于整张卡片的背景染色。 */
  // 剩余时长文案：不足 1 天按小时显示，避免 12 小时后到期被 ceil 成「还有 1 天」
  function remainingLabel (ms) {
    const hours = ms / 3600000;
    if (hours < 1) return '还有不到 1 小时';
    if (hours < 24) return '还有 ' + Math.max(1, Math.ceil(hours)) + ' 小时';
    return '还有 ' + Math.ceil(ms / 86400000) + ' 天';
  }
  function dueUrgency (t) {
    if (t.type !== 'todo' || !t.dueDate || t.completed) return null;
    const ms = dueDeadline(t) - A.now();
    const days = ms / 86400000;
    if (ms < 0) return { cls: 'due-over', label: '已逾期', days };
    const label = remainingLabel(ms);
    if (days <= 2) return { cls: 'due-red', label, days };
    if (days <= 4) return { cls: 'due-orange', label, days };
    if (days <= 7) return { cls: 'due-green', label, days };
    return null;
  }
  A.dueUrgency = dueUrgency;

  function taskHTML (t) {
    const tagNames = (t.tags || []).map(id => (A.state.tags.find(x => x.id === id) || {}).name).filter(Boolean);
    const due = t.dueDate ? new Date(t.dueDate).toLocaleDateString('zh-CN') : '';
    const overdue = t.dueDate && !t.completed && dueDeadline(t) < A.now();
    const urg = dueUrgency(t);
    const v = valueBadge(t.value);
    const chkTotal = (t.checklist || []).length;
    const chkDone = (t.checklist || []).filter(c => c.completed).length;

    // 已删除的习惯：删除当天仍显示为灰色，不能再操作，隔日结算后清除
    const dead = !!t.deleted;
    const habitToday = t.type === 'habit' ? A.habitTodayCount(t) : 0;
    const habitAllUsed = t.type === 'habit' && habitUsedToday() >= HABIT_DAILY_LIMIT;

    let control = '';
    if (t.type === 'habit') {
      // 「+」：今天还有次数才能点；「−」：今天点过「+」才能点，点了就把次数还回来
      const upOff = dead || habitAllUsed ? 'disabled' : '';
      const downOff = dead || habitToday <= 0 ? 'disabled' : '';
      const upTitle = habitAllUsed ? '今天的习惯次数已用完' : '完成一次';
      const downTitle = habitToday <= 0 ? '今天还没有点过「+」' : '撤销今天的一次完成，次数还回来';
      control = `<div class="t-habit"><button class="up" data-act="habit" data-id="${t.id}" data-dir="up" title="${upTitle}" ${upOff}>+</button><button class="down" data-act="habit" data-id="${t.id}" data-dir="down" title="${downTitle}" ${downOff}>−</button></div>`;
    } else if (t.type === 'daily' || t.type === 'todo') {
      // 已删除的日记：置灰，不能再勾选（去掉 data-act，点击无效）
      control = dead
        ? `<div class="t-check" style="opacity:.35;cursor:not-allowed" title="已删除，明天结算后清除">${A.icon('check', 'chk-ico')}</div>`
        : `<div class="t-check" data-act="${t.type === 'daily' ? 'daily' : 'todo'}" data-id="${t.id}">${A.icon('check', 'chk-ico')}</div>`;
    }

    const meta = [];
    if (t.type === 'daily') {
      if (t.frequency === 'weekly') meta.push(DOW.filter(d => t.repeat && t.repeat[d[0]]).map(d => d[1]).join('') || '每天');
      else if (t.frequency === 'monthly') meta.push('每月' + ((t.repeat && t.repeat.dayOfMonth || []).join('、') || '每日'));
      else meta.push(t.everyX > 1 ? '每 ' + t.everyX + ' 天' : '每天');
    }
    if (t.streak > 0) meta.push('连击 ' + t.streak);
    if (chkTotal) meta.push('清单 ' + chkDone + '/' + chkTotal);
    if (due) meta.push((overdue ? '已逾期 ' : '截止 ') + due);
    if (urg) meta.push(urg.label);
    if (t.type === 'reward') {
      const cur = t.rewardCur === 'gem' ? 'gem' : 'gold';
      meta.push('花费 ' + Math.abs(Math.round(t.value)) + (cur === 'gem' ? ' 宝石' : ' 金币'));
    }
    if (dead) meta.push('已删除 · 明天结算后清除');
    tagNames.forEach(n => meta.push('#' + n));
    if (v) meta.push(v.txt);

    return `<div class="task ${t.completed ? 'done' : ''} ${urg ? urg.cls : ''} ${dead ? 'dead' : ''}" data-id="${t.id}">
      <div class="t-bar ${v ? v.cls : (t.priority === 2 ? 'pri-2' : t.priority === 1.5 ? 'pri-1_5' : 'pri-1')}"></div>
      <div class="t-main">
        ${t.type === 'habit' ? '' : control}
        <div class="t-text ${urg ? urg.cls + '-text' : ''}" ${dead ? '' : `data-act="edit" data-id="${t.id}"`}>${A.esc(t.text || '未命名')}${
          t.type === 'habit' ? `<span class="pill" style="margin-left:6px;font-size:10.5px">今日 ${habitToday} 次</span>` : ''}</div>
        ${t.type === 'habit' ? control : ''}
        <div class="t-actions">
          <button class="icon-btn" ${dead ? 'disabled' : `data-act="edit" data-id="${t.id}"`} title="编辑">${A.icon('edit', 'mini-ico')}</button>
          <button class="icon-btn" ${dead ? 'disabled' : `data-act="del" data-id="${t.id}"`} title="删除">${A.icon('delete', 'mini-ico')}</button>
        </div>
      </div>
      ${meta.length ? `<div class="t-meta">${meta.map(m => `<span>${A.esc(m)}</span>`).join('<span>·</span>')}</div>` : ''}
      ${t.type === 'reward' ? (function () {
        const cur = t.rewardCur === 'gem' ? 'gem' : 'gold';
        const cost = Math.abs(Math.round(t.value));
        if (t.redeemedAt) {
          const when = new Date(t.redeemedAt);
          const stamp = when.toLocaleDateString('zh-CN') + ' ' + when.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
          return `<div class="row" style="margin-top:6px">
            <button class="btn sm" disabled>已兑换</button>
            <span class="small mut">${A.esc(stamp)}</span></div>`;
        }
        const enough = cur === 'gem' ? A.gems() >= cost : A.gp() >= cost;
        return `<div class="row" style="margin-top:6px">
          <button class="btn sm" data-act="buyreward" data-id="${t.id}" ${enough ? '' : 'disabled'}>兑换（${cost}${A.icon(cur === 'gem' ? 'gem' : 'gold', 'mini-ico')}）</button></div>`;
      })() : ''}
    </div>`;
  }

  /* 习惯列表顶部的「今日次数」：所有习惯合计，每天 20 次 */
  function habitUsedToday () {
    return A.state.tasks.reduce((s, t) => s + (t.type === 'habit' ? A.habitTodayCount(t) : 0), 0);
  }
  function habitBadge () {
    const used = habitUsedToday();
    const full = used >= HABIT_DAILY_LIMIT;
    return `<span class="pill" style="font-size:11px;${full ? 'background:#e8f5ee;color:var(--ok)' : ''}" title="所有习惯合计，每天最多 ${HABIT_DAILY_LIMIT} 次">今日 ${used}/${HABIT_DAILY_LIMIT}${full ? ' · 已用完' : ''}</span>`;
  }

  /* 日记总数：包括今天已删除但还没结算的日记（它们仍占用名额），与新建时的上限检查口径一致 */
  function dailyCount () {
    return A.state.tasks.filter(t => t.type === 'daily').length;
  }
  function dailyBadge () {
    const n = dailyCount();
    const full = n >= DAILY_LIMIT;
    return `<span class="pill" style="font-size:11px;${full ? 'background:#e8f5ee;color:var(--ok)' : ''}" title="日记总数，最多 ${DAILY_LIMIT} 个（删除后当日仍计入，结算后释放）">总数 ${n}/${DAILY_LIMIT}${full ? ' · 已满' : ''}</span>`;
  }

  function column (type, title, hint) {
    const list = A.state.tasks.filter(t => t.type === type);
    const shown = type === 'todo' ? list.filter(t => !t.completed).concat(list.filter(t => t.completed)) : list;
    const badge = type === 'habit' ? habitBadge() : (type === 'daily' ? dailyBadge() : '');
    return `<div>
      <div class="col-head"><h3>${title}</h3><div class="row">${badge}<span class="count">${list.filter(t => !t.completed).length}</span><button class="add-btn" data-act="new" data-type="${type}" title="新增${title}">＋</button></div></div>
      ${shown.length ? shown.map(taskHTML).join('') : `<div class="empty">${hint}</div>`}
    </div>`;
  }

  function exportTip () {
    const st = A.state;
    if (!st.tasks.length) return '';
    const last = st.lastExportAt;
    if (last && Date.now() - last < 7 * 86400000) return '';
    return `<div class="card export-tip"><span>存档保存在游戏文件夹的 data/habitica-save.xml，每次操作后自动写入。${last ? '距离上次导出已超过 7 天' : '还没有导出过备份'}，可在「数据与备份」里再留一份。</span><button class="btn sm" data-act="export">导出存档</button></div>`;
  }

  A.renderTasks = function () {
    // 「清除已完成」清的是：已完成的待办 + 已兑换的奖励，两者合计作为数量
    const doneTodos = A.state.tasks.filter(t => t.type === 'todo' && t.completed).length;
    const redeemed = A.state.tasks.filter(t => t.type === 'reward' && t.redeemedAt).length;
    const clearable = doneTodos + redeemed;
    return `${exportTip()}<div class="card" style="padding:14px 16px">
      <div class="spread" style="margin-bottom:12px;flex-wrap:wrap;gap:8px">
        <div>
          <div class="section-title" style="margin:0">任务</div>
          <div class="small mut">完成日记与待办获得经验与金币，漏做日记会扣血。</div>
        </div>
        <div class="row">
          ${clearable ? `<button class="btn line sm" data-act="cleartodos">清除已完成 (${clearable})</button>` : ''}
          <button class="btn ghost sm" data-act="new" data-type="todo">+ 新任务</button>
        </div>
      </div>
      <div class="task-cols">
        ${column('habit', '习惯', '添加想做或想戒掉的习惯，可以反复记录。')}
        ${column('daily', '日记', '每天按时完成，漏做会掉血并断连击。')}
        ${column('todo', '待办', '一次性任务，完成后可以清除。')}
        ${column('reward', '奖励', '用金币兑换给自己的小奖励。')}
      </div>
    </div>
    <div class="card">
      <div class="section-title">今日状态</div>
      <div class="grid3">
        <div><div class="small mut">今日完成</div><div style="font-size:20px;font-weight:600">${A.todayStats().done}</div></div>
        <div><div class="small mut">连击最长</div><div style="font-size:20px;font-weight:600">${A.todayStats().streak}</div></div>
        <div><div class="small mut">待办剩余</div><div style="font-size:20px;font-weight:600">${A.todayStats().left}</div></div>
      </div>
    </div>`;
  };

  A.todayStats = function () {
    // 「今日完成」按游戏自然日统计（跟随 dayStart 与 GM 时间偏移），不能用滚动 24h：
    // 否则昨天晚些时候完成的会被算进今天，GM 跳天后也不会清零。
    // history[].date 由官方 ops 写成真实时间戳（Number(new Date())），
    // 所以先叠加 gmTimeOffset 换算到游戏时间轴，再与「今天起点 ~ 现在」比较。
    const nowTs = A.now();
    const todayStart = A.startOfToday();
    const off = Number(A.state.gmTimeOffset) || 0;
    let done = 0;
    A.state.tasks.forEach(t => (t.history || []).forEach(h => {
      const gameTs = Number(h.date) + off;
      if (gameTs >= todayStart && gameTs <= nowTs && h.scoredUp) done += h.scoredUp;
    }));
    const streak = A.state.tasks.reduce((m, t) => Math.max(m, t.streak || 0), 0);
    const left = A.state.tasks.filter(t => t.type === 'todo' && !t.completed).length;
    return { done, streak, left };
  };

  /* ---------- 习惯加减分：经验与金币成对 ----------
     加分时记下这一次实际获得的经验与金币（含暴击与升级折算），存在任务的 gainLog 里，后进先出。
     减分时收回最近一次加分的同一笔，所以“+”“−”成对点击后经验和金币回到原样，反复点击刷不出来。
     没有记录可收回时（旧存档，或记录超过上限），按同样的非暴击算法估算。
     减分不会把等级降回去（升级已回满生命、增加属性点，这些不回退），经验最低扣到本级 0。
     生命的扣减仍按官方规则进行。 */
  const GAIN_LOG_MAX = 500;
  const round2 = n => Math.round(n * 100) / 100;

  // 从 1 级累计到 lvl 级、已有 exp 的总经验（用于精确算出一次加分是否跨过了等级）
  function expTotal (lvl, exp) {
    let t = exp || 0;
    for (let l = 1; l < lvl; l++) t += HV.tnl(l);
    return t;
  }
  function readGains (task) {
    const s = typeof task.gainLog === 'string' ? task.gainLog : '';
    if (!s) return [];
    return s.split(';').map(p => p.split(',')).filter(p => p.length === 2)
      .map(p => ({ e: Number(p[0]) || 0, g: Number(p[1]) || 0 }));
  }
  function writeGains (task, list) {
    task.gainLog = list.slice(-GAIN_LOG_MAX).map(r => r.e + ',' + r.g).join(';');
  }
  // 与官方 _addPoints 同一公式（不含暴击与连击），只在没有加分记录时使用
  function estimateGain (task, moved, u) {
    const st = HV.statsComputed(u);
    const pri = task.priority || 1;
    return {
      e: Math.round(moved * (1 + (st.int || 0) * 0.025) * pri * 6),
      g: Math.ceil(moved * pri * (1 + (st.per || 0) * 0.02)),
    };
  }
  function settleHabitGains (task, direction, b, u) {
    if (direction === 'up') {
      const e = round2(expTotal(u.stats.lvl, u.stats.exp) - expTotal(b.lvl, b.exp));
      const g = round2(u.stats.gp - b.gp);
      const list = readGains(task);
      list.push({ e: Math.max(0, e), g: Math.max(0, g) });
      writeGains(task, list);
      return;
    }
    if (direction !== 'down') return;
    const list = readGains(task);
    const rec = list.pop();
    const moved = Math.max(0, round2(b.value - task.value));
    const r = rec || estimateGain(task, moved, u);
    if (rec) writeGains(task, list);
    const expBefore = u.stats.exp, gpBefore = u.stats.gp;
    u.stats.exp = Math.max(0, round2(u.stats.exp - r.e));
    u.stats.gp = Math.max(0, round2(u.stats.gp - r.g));
    const de = round2(expBefore - u.stats.exp), dg = round2(gpBefore - u.stats.gp);
    if (A.log) A.log.info('习惯', '反向打分：' + (rec ? '收回加分' : '估算扣除'), { text: task.text, source: rec ? '加分记录' : '估算', moved: round2(moved), expBack: de, gpBack: dg, exp: Math.round(u.stats.exp), ledger: list.length });
    if (de > 0 || dg > 0) A.toast((rec ? '收回加分' : '减分扣除') + '：经验 −' + de + '，金币 −' + dg);
  }

  /* ---------- 打分 ---------- */
  function scoreTask (task, direction, cron) {
    const u = A.state.user;
    const before = { hp: u.stats.hp, exp: u.stats.exp, gp: u.stats.gp, mp: u.stats.mp, value: task.value, lvl: u.stats.lvl };
    const streakAchBefore = Number((u.achievements || {}).streak) || 0;
    try {
      HV.ops.scoreTask({ user: u, task, direction, cron: !!cron });
      // 官方 ops 按 21 天口径写 achievements.streak（断连击时还会 -1）。本版改为 7 天一档，
      // 统一交给 core.js 的 App.localAchievementDerive() 推导，这里先回滚官方写入避免两种口径混算。
      if (u.achievements) u.achievements.streak = streakAchBefore;
      A.lastTaskError = null;
    } catch (e) {
      A.lastTaskError = e && e.message ? e.message : '未知错误';
      if (A.log) A.log.error('任务', '打分失败', { text: task.text, type: task.type, direction, cron: !!cron, message: A.lastTaskError, stack: e && e.stack ? String(e.stack).split('\n').slice(0, 3).join(' | ') : null });
      A.toast(A.lastTaskError, 'bad');
      return false;
    }
    if (task.type === 'habit' && !cron) {
      try { settleHabitGains(task, direction, before, u); }
      catch (e) { if (A.log) A.log.error('习惯', '加减分配对失败', { text: task.text, direction, message: e && e.message }); }
    }
    if (task.type === 'todo' && direction === 'up') { task.completed = true; task.completedAt = A.now(); }
    if (task.type === 'todo' && direction === 'down') { task.completed = false; task.completedAt = 0; }
    if (task.type === 'daily') {
      task.completed = direction === 'up';
      if (task.completed) task.completedAt = A.now();
    }
    // 习惯的「今日次数」在 scoreHabit 里统一记（点「+」加一、点「−」减一）
    if (A.log) {
      A.log.info('任务', '打分 ' + (direction === 'up' ? '正向' : '反向') + (cron ? '（结算）' : ''), {
        text: task.text,
        type: task.type,
        priority: task.priority,
        value: Math.round(before.value * 100) / 100 + '→' + Math.round(task.value * 100) / 100,
        exp: Math.round(before.exp) + '→' + Math.round(u.stats.exp),
        gp: Math.round(before.gp) + '→' + Math.round(u.stats.gp),
        hp: Math.round(before.hp) + '→' + Math.round(u.stats.hp),
        mp: Math.round(before.mp) + '→' + Math.round(u.stats.mp),
        streak: task.streak,
        crit: u._tmp && u._tmp.crit ? u._tmp.crit : 1,
      });
    }
    A.afterScore(task, direction, { cron: !!cron });
    return true;
  }

  /* 习惯的今日次数：只认今天的计数。「+」加一，「−」减一（撤销今天自己点过的 +，次数还回来）。 */
  function setHabitToday (t, n) {
    t.todayCount = Math.max(0, n);
    t.todayCountAt = A.startOfToday();
  }

  A.scoreHabit = function (id, dir) {
    const t = taskById(id); if (!t) return;
    if (t.deleted) { A.toast('这个习惯已删除，明天结算后会清除', 'bad'); return; }
    const today = A.habitTodayCount(t);
    // 「+」：所有习惯合计每天最多 20 次
    if (dir === 'up' && habitUsedToday() >= HABIT_DAILY_LIMIT) {
      A.toast('今天的习惯次数已用完（所有习惯合计 ' + HABIT_DAILY_LIMIT + ' 次），明天再来', 'bad', 3800);
      return;
    }
    // 「−」：只有今天点过这个习惯的「+」才能点
    if (dir === 'down' && today <= 0) {
      A.toast('今天还没有点过这个习惯的「+」，没有可以撤销的次数', 'bad');
      return;
    }
    if (scoreTask(t, dir)) {
      setHabitToday(t, today + (dir === 'up' ? 1 : -1));
      A.save();
      A.sound(dir === 'up' ? 'up' : 'down');
      A.render();
    } else {
      // 明确告知失败原因，避免"点了没反应"
      const v = Number(t.value || 0);
      if (dir === 'up' && v >= 21.5) {
        A.toast('这个习惯已经达到最高难度，再加分不会有额外收益', 'bad', 3800);
      } else {
        A.toast('这次操作没有生效' + (A.lastTaskError ? '：' + A.lastTaskError : ''), 'bad', 3800);
      }
    }
  };
  A.toggleDaily = function (id) {
    const t = taskById(id); if (!t) return;
    if (t.deleted) { A.toast('这个日记已删除，明天结算后会清除', 'bad'); return; }
    const dir = t.completed ? 'down' : 'up';
    if (scoreTask(t, dir)) { A.sound(dir === 'up' ? 'up' : 'down'); A.render(); }
  };
  A.toggleTodo = function (id) {
    const t = taskById(id); if (!t) return;
    const dir = t.completed ? 'down' : 'up';
    if (scoreTask(t, dir)) { A.sound(dir === 'up' ? 'up' : 'down'); A.render(); }
  };
  A.buyReward = function (id) {
    const t = taskById(id); if (!t) return;
    const cur = t.rewardCur === 'gem' ? 'gem' : 'gold';
    const cost = Math.abs(Math.round(t.value));
    // 已兑换过的不能重复兑换
    if (t.redeemedAt) { A.toast('这个奖励已经兑换过了，去「清除已完成」里清除后再兑换', 'bad'); return; }
    if (cur === 'gem') {
      if (A.gems() < cost) { A.toast('宝石不够', 'bad'); return; }
    } else {
      if (A.gp() < cost) { A.toast('金币不够', 'bad'); return; }
    }
    if (cur === 'gem') {
      A.state.user.balance = Math.max(0, (A.state.user.balance || 0) - cost / 4);
      t.redeemedAt = A.now();
      t.completed = false;
      A.save(); A.checkAchievements(); A.render();
      A.sound('buy');
      A.toast('兑换成功，花费 ' + cost + ' 宝石');
      if (A.log) A.log.info('任务', '兑换奖励（宝石）', { text: t.text, cost });
      return;
    }
    // 金币兑换：直接扣金币，不能走 scoreTask。
    // 官方 HV.ops.scoreTask 对 reward 任务的 up/down 都会加 abs(value)，
    // 而奖励任务的 value 存的是负数（见 saveTaskForm），走 scoreTask('up') 反而会加钱。
    A.state.user.stats.gp = Math.max(0, (A.state.user.stats.gp || 0) - cost);
    t.redeemedAt = A.now();
    t.completed = false;
    A.save(); A.checkAchievements(); A.render();
    A.sound('buy');
    A.toast('兑换成功，花费 ' + cost + ' 金币');
    if (A.log) A.log.info('任务', '兑换奖励（金币）', { text: t.text, cost });
  };
  A.clearCompletedTodos = function () {
    const todos = A.state.tasks.filter(t => t.type === 'todo' && t.completed).length;
    // 已兑换的奖励也一并清除（它们已置灰，留着只是占位）
    const rewards = A.state.tasks.filter(t => t.type === 'reward' && t.redeemedAt).length;
    if (!todos && !rewards) { A.toast('没有可清除的内容'); return; }
    A.state.tasks = A.state.tasks.filter(t =>
      !(t.type === 'todo' && t.completed) && !(t.type === 'reward' && t.redeemedAt));
    A.save(); A.render();
    const parts = [];
    if (todos) parts.push(todos + ' 个待办');
    if (rewards) parts.push(rewards + ' 个已兑换奖励');
    A.toast('清除了 ' + parts.join('、'));
  };

  /* ---------- 编辑弹窗 ---------- */
  let editing = null;

  let editingIsNew = true;
  A.openTaskModal = function (type, id) {
    // 新建时检查数量上限
    if (!id && type === 'daily') {
      const n = A.state.tasks.filter(t => t.type === 'daily').length;
      if (n >= DAILY_LIMIT) {
        A.toast('日记最多 ' + DAILY_LIMIT + ' 个，请先删除一些再新增', 'bad', 4200);
        return;
      }
    }
    editing = id ? JSON.parse(JSON.stringify(taskById(id))) : newTask(type);
    editingIsNew = !id;
    renderTaskModal();
  };

  /* 把存档里的截止时间戳转成 <input type="date"> 需要的 YYYY-MM-DD。
     必须用本地日历日（getFullYear/getMonth/getDate）：keepDraft/saveTaskForm 写入用的是
     new Date(value + 'T23:59:59')（本地），dueDeadline 判定也用本地日历日。
     若改用 toISOString().slice(0,10) 取 UTC 日历日，东时区下「本地凌晨」的旧存档/导入档
     会在编辑弹窗里显示成前一天，且什么都不改直接保存就会把错误日期写回存档。 */
  function dateInputValue (ts) {
    if (ts == null || ts === '' || !isFinite(Number(ts))) return '';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  A.dateInputValue = dateInputValue;

  // 把弹窗里尚未保存的输入写回草稿（标题、备注、截止日期、每月几号）
  function keepDraft () {
    const modal = document.querySelector('.modal');
    if (!modal || !editing) return;
    const txt = modal.querySelector('#f-text'); if (txt) editing.text = txt.value;
    const notes = modal.querySelector('#f-notes'); if (notes) editing.notes = notes.value;
    const due = modal.querySelector('#f-due');
    if (due) editing.dueDate = due.value ? new Date(due.value + 'T23:59:59').getTime() : null;
    const dom = modal.querySelector('#f-dom');
    if (dom) {
      editing.repeat = editing.repeat || {};
      editing.repeat.dayOfMonth = dom.value.split(/[,，\s]+/).map(x => parseInt(x, 10)).filter(n => n >= 1 && n <= 31);
    }
    // 奖励：币种与数量
    const cost = modal.querySelector('#f-cost');
    if (cost && editing.type === 'reward') {
      const n = Math.max(1, Math.round(Number(cost.value) || 1));
      editing.value = -n;   // value 保持负数表示"花费"，币种单独存
    }
  }

  // 按草稿渲染弹窗：增删子项、切换标签后用它刷新，已输入的内容不会丢
  function renderTaskModal () {
    const t = editing;
    if (!t) return;
    const tagChips = A.state.tags.map(tag => `<button class="seg-btn" data-act="toggletag" data-id="${tag.id}" style="padding:5px 11px;border-radius:8px;border:1px solid ${t.tags.includes(tag.id) ? 'var(--accent)' : 'var(--line)'};background:${t.tags.includes(tag.id) ? 'var(--accent-soft)' : '#fff'};font-size:12px">${A.esc(tag.name)}</button>`).join('');

    const body = `
      <div class="field"><label>标题</label><input id="f-text" type="text" value="${A.esc(t.text)}" placeholder="要做什么？" maxlength="120"></div>
      <div class="field"><label>备注</label><textarea id="f-notes" placeholder="可选，补充说明">${A.esc(t.notes)}</textarea></div>
      <div class="field"><label>难度</label><div class="seg" id="f-pri">
        ${[[0.1, '琐碎'], [1, '简单'], [1.5, '中等'], [2, '困难']].map(p => `<button data-pri="${p[0]}" class="${Number(t.priority) === p[0] ? 'on' : ''}">${p[1]}</button>`).join('')}
      </div></div>
      ${t.type === 'daily' ? `<div class="field"><label>重复</label><div class="seg" id="f-freq">
        ${[['daily', '每天'], ['weekly', '每周'], ['monthly', '每月']].map(f => `<button data-freq="${f[0]}" class="${t.frequency === f[0] ? 'on' : ''}">${f[1]}</button>`).join('')}
      </div></div>
      <div class="field" id="f-weekly" style="${t.frequency === 'weekly' ? '' : 'display:none'}"><label>星期</label><div class="seg">
        ${DOW.map(d => `<button data-dow="${d[0]}" class="${t.repeat[d[0]] ? 'on' : ''}">${d[1]}</button>`).join('')}
      </div></div>
      <div class="field" id="f-monthly" style="${t.frequency === 'monthly' ? '' : 'display:none'}"><label>每月几号（逗号分隔）</label>
        <input id="f-dom" type="text" value="${(t.repeat.dayOfMonth || []).join(',')}" placeholder="例如 1,15">
      </div>` : ''}
      ${t.type === 'todo' ? `<div class="field"><label>截止日期 <span style="color:var(--bad)">*必填</span></label><input id="f-due" type="date" required value="${t.dueDate ? dateInputValue(t.dueDate) : ''}"></div>` : ''}
      ${t.type === 'reward' ? `<div class="field"><label>花费币种</label>
        <div class="seg" style="gap:6px">
          <button data-rewardcur="gold" class="${(t.rewardCur || 'gold') === 'gold' ? 'on' : ''}">${A.icon('gold', 'mini-ico')} 金币</button>
          <button data-rewardcur="gem" class="${t.rewardCur === 'gem' ? 'on' : ''}">${A.icon('gem', 'mini-ico')} 宝石</button>
        </div></div>
        <div class="field"><label>花费数量</label><input id="f-cost" type="number" min="1" step="1" value="${Math.abs(Math.round(t.value || 10))}"></div>` : ''}
      <div class="field"><label>检查清单</label>
        <div id="f-chk">${(t.checklist || []).map((c, i) => `<div class="row" style="margin-bottom:5px"><input type="checkbox" data-chk="${i}" ${c.completed ? 'checked' : ''}><input type="text" data-chktext="${i}" value="${A.esc(c.text)}" style="flex:1;padding:5px 8px;border:1px solid var(--line);border-radius:7px"><button class="icon-btn" data-act="rmchk" data-i="${i}">${A.icon('close', 'mini-ico')}</button></div>`).join('')}</div>
        <button class="btn line sm" data-act="addchk" style="margin-top:4px">+ 添加一项</button>
      </div>
      <div class="field"><label>标签</label><div class="seg" style="gap:5px">${tagChips || '<span class="small mut">还没有标签</span>'}<button class="btn line sm" data-act="newtag">＋ 新标签</button></div></div>
      <div class="row" style="justify-content:flex-end;gap:8px;margin-top:16px">
        <button class="btn ghost" data-act="closemodal">取消</button>
        <button class="btn" data-act="savetask">保存</button>
      </div>`;

    A.openModal((editingIsNew ? '新增' : '编辑') + TYPE_LABEL[t.type], body);

    const modal = document.querySelector('.modal');
    modal.querySelectorAll('#f-pri button').forEach(b => b.onclick = () => {
      modal.querySelectorAll('#f-pri button').forEach(x => x.classList.remove('on')); b.classList.add('on');
      editing.priority = Number(b.dataset.pri);
    });
    modal.querySelectorAll('#f-freq button').forEach(b => b.onclick = () => {
      modal.querySelectorAll('#f-freq button').forEach(x => x.classList.remove('on')); b.classList.add('on');
      editing.frequency = b.dataset.freq;
      modal.querySelector('#f-weekly').style.display = editing.frequency === 'weekly' ? '' : 'none';
      modal.querySelector('#f-monthly').style.display = editing.frequency === 'monthly' ? '' : 'none';
    });
    modal.querySelectorAll('[data-dow]').forEach(b => b.onclick = () => {
      const k = b.dataset.dow; editing.repeat[k] = !editing.repeat[k]; b.classList.toggle('on', editing.repeat[k]);
    });
    modal.querySelectorAll('[data-chk]').forEach(b => b.onchange = () => {
      const c = editing && editing.checklist && editing.checklist[Number(b.dataset.chk)];
      if (c) c.completed = b.checked;
    });
    modal.querySelectorAll('[data-chktext]').forEach(b => b.oninput = () => {
      const c = editing && editing.checklist && editing.checklist[Number(b.dataset.chktext)];
      if (c) c.text = b.value;
    });
    // 奖励币种切换
    modal.querySelectorAll('[data-rewardcur]').forEach(b => b.onclick = () => {
      keepDraft();
      editing.rewardCur = b.dataset.rewardcur;
      renderTaskModal();
    });
  }

  A.saveTaskForm = function () {
    const modal = document.querySelector('.modal'); if (!modal || !editing) return;
    // 保存入口统一先把弹窗输入写回草稿：尤其奖励任务的 #f-cost 只有 keepDraft 会读，
    // 否则「改完花费直接点保存」会丢掉用户输入，退回打开弹窗时的旧 value。
    keepDraft();
    const t = editing;
    t.text = (modal.querySelector('#f-text').value || '').trim();
    if (!t.text) { A.toast('标题不能为空', 'bad'); return; }
    t.notes = modal.querySelector('#f-notes').value || '';
    const dueEl = modal.querySelector('#f-due');
    if (dueEl) {
      // 待办必须选截止日期：没有截止日期时不允许保存
      if (t.type === 'todo' && !dueEl.value) { A.toast('待办必须选择截止日期才能保存', 'bad', 3800); dueEl.focus(); return; }
      t.dueDate = dueEl.value ? new Date(dueEl.value + 'T23:59:59').getTime() : null;
    }
    const domEl = modal.querySelector('#f-dom');
    if (domEl) {
      t.repeat.dayOfMonth = domEl.value.split(/[,，\s]+/).map(x => parseInt(x, 10)).filter(n => n >= 1 && n <= 31);
    }
    t.checklist = (t.checklist || []).filter(c => (c.text || '').trim());
    if (t.type === 'reward') t.value = -Math.abs(Math.round(t.value || 10));
    const idx = A.state.tasks.findIndex(x => x.id === t.id);
    if (idx < 0 && !editingIsNew) {
      // 另一个窗口已经删掉了这条任务：直接落库会把已删除的任务「复活」，
      // 这里改为提示用户，由用户决定是否作为新任务重新添加。
      editing = null;
      A.closeModal(); A.render();
      A.toast('这个任务已在另一个窗口被删除，保存不会把它恢复；如果仍需要，请重新新建', 'bad', 4800);
      if (A.log) A.log.warn('任务', '编辑时任务已不存在', { id: t.id, text: t.text });
      return;
    }
    if (idx >= 0) A.state.tasks[idx] = t; else A.state.tasks.push(t);
    // 新手引导成就「创建一项任务」：新建任意习惯、日记或待办即可（奖励不算）
    if (idx < 0 && t.type !== 'reward') {
      const u = A.state.user;
      if (u.addAchievement) u.addAchievement('createdTask');
      else u.achievements.createdTask = true;
    }
    if (A.log) A.log.info('任务', idx >= 0 ? '编辑任务' : '新增任务', {
      text: t.text, type: t.type, priority: t.priority, frequency: t.frequency,
      dueDate: t.dueDate ? dateInputValue(t.dueDate) : null,
      checklist: t.checklist.length, tags: t.tags.length,
      repeat: t.frequency === 'weekly' ? Object.keys(t.repeat).filter(k => t.repeat[k]) : t.repeat.dayOfMonth,
    });
    A.closeModal(); A.save(); A.render();
    A.toast(idx >= 0 ? '已保存' : '已添加');
  };

  A.deleteTask = function (id) {
    const t = taskById(id); if (!t) return;
    // 习惯与日记：删除当天仍保留显示（灰色、不能操作），仍占用名额；隔日结算时才真正清除
    if (t.type === 'habit' || t.type === 'daily') {
      const label = t.type === 'habit' ? '习惯' : '日记';
      if (!confirm('删除' + label + '「' + t.text + '」？今天它会保留显示为灰色、不能再操作，并继续占用名额；明天结算后彻底清除。')) return;
      t.deleted = true;
      A.save(); A.render(); A.toast('已删除，明天结算后清除');
      return;
    }
    if (!confirm('删除任务「' + t.text + '」？此操作不可撤销。')) return;
    A.state.tasks = A.state.tasks.filter(x => x.id !== id);
    A.save(); A.render(); A.toast('已删除');
  };

  /* ---------- 弹窗通用 ---------- */
  A.openModal = function (title, html) {
    let mask = document.getElementById('mask');
    if (!mask) {
      mask = document.createElement('div'); mask.id = 'mask'; mask.className = 'mask';
      mask.innerHTML = '<div class="modal"><h3 id="modal-title"></h3><div id="modal-body"></div></div>';
      document.body.appendChild(mask);
      mask.addEventListener('click', e => { if (e.target === mask) A.closeModal(); });
    }
    mask.querySelector('#modal-title').textContent = title;
    mask.querySelector('#modal-body').innerHTML = html;
    mask.classList.add('on');
  };
  A.closeModal = function () {
    const mask = document.getElementById('mask');
    if (mask) { mask.classList.remove('on'); const b = mask.querySelector('#modal-body'); if (b) b.innerHTML = ''; }
    editing = null;
  };

  A.tagAdd = function () {
    keepDraft();
    const name = prompt('标签名称');
    if (name === null) return;
    if (!name.trim()) { A.toast('标签名不能为空', 'bad'); return; }
    A.state.tags.push({ id: 'g' + Math.random().toString(36).slice(2, 8), name: name.trim() });
    A.save();
    if (editing) renderTaskModal(); else A.render();
  };
  A.toggleTaskTag = function (tagId) {
    if (!editing) return;
    keepDraft();
    const i = editing.tags.indexOf(tagId);
    if (i >= 0) editing.tags.splice(i, 1); else editing.tags.push(tagId);
    renderTaskModal();
  };

  /* 事件代理 */
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act, id = el.dataset.id;
    if (act === 'new') A.openTaskModal(el.dataset.type || 'todo');
    else if (act === 'edit') A.openTaskModal(taskById(id).type, id);
    else if (act === 'del') A.deleteTask(id);
    else if (act === 'habit') A.scoreHabit(id, el.dataset.dir);
    else if (act === 'daily') A.toggleDaily(id);
    else if (act === 'todo') A.toggleTodo(id);
    else if (act === 'buyreward') A.buyReward(id);
    else if (act === 'cleartodos') A.clearCompletedTodos();
    else if (act === 'savetask') A.saveTaskForm();
    else if (act === 'closemodal') A.closeModal();
    else if (act === 'addchk') { keepDraft(); editing.checklist.push({ id: A.uid(), text: '', completed: false }); renderTaskModal(); }
    else if (act === 'rmchk') { keepDraft(); editing.checklist.splice(Number(el.dataset.i), 1); renderTaskModal(); }
    else if (act === 'newtag') A.tagAdd();
    else if (act === 'toggletag') A.toggleTaskTag(id);
  });
})();
