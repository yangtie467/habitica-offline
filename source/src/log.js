/* ================= 调试日志内核 =================
   目的：出问题时能把"刚才发生了什么"完整拿出来。
   - 记录全部业务操作、状态变化、结算细节、GM 操作与未捕获异常。
   - 内存保留最近 600 条；同时把最近 200 条写入独立存储键（不进游戏存档）。
   - 提供筛选、搜索、复制、导出。
   级别：debug < info < warn < error */
(function () {
  const A = window.App;
  const MAX_MEM = 600;
  const MAX_STORE = 200;

  const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
  const LABEL = { debug: 'DEBUG', info: 'INFO', warn: 'WARN', error: 'ERROR' };
  const STYLE = { debug: 'color:#878190', info: 'color:#2995CD', warn: 'color:#EE9109', error: 'color:#C92B2B' };

  const buf = [];
  let seq = 0;
  let fileOk = true;          // 日志文件写入是否正常（失败时只保留内存）
  let fileTimer = null;
  let fileQueue = [];
  let fileBusy = false;
  let errorCount = 0;
  let lastMark = 0;
  let panelEl = null;

  // 面板筛选状态（不写入存档）
  const ui = { level: 'info', module: 'all', q: '', autoScroll: true };

  function pad (n, w) { return String(n).padStart(w || 2, '0'); }

  function realTime (ts) {
    const d = new Date(ts);
    return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + '.' + pad(d.getMilliseconds(), 3);
  }

  function gameTime () {
    try { return A.gmFormatTime(A.now()); } catch (e) { return '?'; }
  }

  /* 轻量状态快照：只取排查时最需要的字段 */
  function snapshot () {
    try {
      const s = A.state; if (!s) return null;
      const u = s.user;
      const q = u.party && u.party.quest;
      return {
        t: gameTime(),
        lvl: u.stats.lvl,
        hp: Math.round(u.stats.hp),
        hpMax: (A.HV && A.HV.maxHealth) || null,
        mp: Math.round(u.stats.mp),
        exp: Math.round(u.stats.exp),
        gp: Math.round(u.stats.gp),
        gems: Math.round((u.balance || 0) * 4),
        cls: u.stats.class,
        quest: q && q.key ? q.key : null,
        qUp: q && q.progress ? Math.round(q.progress.up || 0) : 0,
        qDown: q && q.progress ? Math.round(q.progress.down || 0) : 0,
        tasks: s.tasks.length,
        cron: s.lastCron,
        off: s.gmTimeOffset || 0,
      };
    } catch (e) { return { error: 'snapshot failed: ' + e.message }; }
  }

  const SNAP_KEYS = ['lvl', 'hp', 'mp', 'exp', 'gp', 'gems', 'cls', 'quest', 'qUp', 'qDown', 'tasks', 'cron', 'off'];

  /* 前后快照差异，只保留变化项 */
  function diff (a, b) {
    if (!a || !b) return null;
    const out = {};
    let n = 0;
    SNAP_KEYS.forEach(k => {
      if (a[k] !== b[k]) { out[k] = a[k] + '→' + b[k]; n++; }
    });
    return n ? out : null;
  }

  /* 参数摘要：避免把 DOM、函数、巨大对象写进日志 */
  function summarize (v, depth) {
    const d = depth || 0;
    if (v === null) return null;
    if (v === undefined) return undefined;
    const t = typeof v;
    if (t === 'string') return v.length > 80 ? v.slice(0, 80) + '…(' + v.length + ')' : v;
    if (t === 'number' || t === 'boolean') return v;
    if (t === 'function') return '[fn]';
    if (d >= 2) return t === 'object' ? (Array.isArray(v) ? '[…]' : '{…}') : t;
    if (Array.isArray(v)) return v.length > 6 ? v.slice(0, 6).map(x => summarize(x, d + 1)).concat(['…+' + (v.length - 6)]) : v.map(x => summarize(x, d + 1));
    if (t === 'object') {
      if (v.nodeType) return '[DOM ' + (v.tagName || v.nodeName) + ']';
      if (v.isConnected === false) return '[DOM]';
      const o = {};
      Object.keys(v).slice(0, 10).forEach(k => { o[k] = summarize(v[k], d + 1); });
      return o;
    }
    return String(v);
  }

  function fmtPayload (p) {
    if (p === undefined) return '';
    try {
      const s = JSON.stringify(p);
      if (!s || s === '{}') return '';
      return s.length > 700 ? s.slice(0, 700) + '…' : s;
    } catch (e) { return '[unserializable]'; }
  }

  function fmtLine (e) {
    const head = realTime(e.ts) + ' [' + LABEL[e.level] + '] ' + (e.module || '-') + ' · ' + e.event;
    const g = e.snap ? ' | ' + e.snap.t + ' Lv' + e.snap.lvl + ' hp' + e.snap.hp + ' gp' + e.snap.gp + ' 钻' + e.snap.gems + (e.snap.quest ? (' 副本' + e.snap.quest + ' 伤害' + e.snap.qUp + ' 反击' + e.snap.qDown) : '') : '';
    const p = fmtPayload(e.data);
    return head + g + (p ? '  ' + p : '');
  }

  /* 写入数据文件 data/logs/game-日期.log（经本机存档服务追加，不使用浏览器存储） */
  function queueFileLine (e) {
    fileQueue.push(fmtLine(e));
    if (fileQueue.length > 5000) fileQueue.splice(0, fileQueue.length - 5000);
    if (!fileTimer) fileTimer = setTimeout(flushFile, 1000);
  }

  async function flushFile () {
    fileTimer = null;
    if (fileBusy || !fileQueue.length || location.protocol === 'file:') return;
    fileBusy = true;
    const batch = fileQueue.splice(0, 400);
    try {
      const r = await fetch('/api/log', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Habitica-Client': '1' },
        body: batch.join('\n') + '\n',
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      fileOk = true;
    } catch (err) {
      fileQueue = batch.concat(fileQueue).slice(-5000);
      fileOk = false;
    } finally {
      fileBusy = false;
    }
    if (fileQueue.length && !fileTimer) fileTimer = setTimeout(flushFile, fileOk ? 0 : 3000);
  }

  /* 核心记录函数 */
  function record (level, module, event, data) {
    const e = { id: ++seq, ts: Date.now(), level, module, event, data, snap: snapshot() };
    buf.push(e);
    if (buf.length > MAX_MEM) buf.shift();
    if (level === 'warn' || level === 'error') errorCount++;
    // 控制台镜像（结构化，方便在浏览器控制台直接看）
    if (window.console) {
      const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
      try { fn.call(console, '%c' + e.event, STYLE[level], data === undefined ? '' : data); } catch (err) {}
    }
    queueFileLine(e);
    if (panelEl) appendOne(e);
    return e;
  }

  A.log = function (level, module, event, data) {
    return record(LEVELS[level] ? level : 'info', module, event, data);
  };
  A.log.debug = (m, e, d) => record('debug', m, e, d);
  A.log.info = (m, e, d) => record('info', m, e, d);
  A.log.warn = (m, e, d) => record('warn', m, e, d);
  A.log.error = (m, e, d) => record('error', m, e, d);

  A.log.snapshot = snapshot;
  A.log.diff = diff;
  A.log.summarize = summarize;
  A.log.levelActive = lvl => (LEVELS[ui.level] || 20) <= (LEVELS[lvl] || 20);
  A.log.debugEnabled = () => ui.level === 'debug';
  A.log.entries = () => buf.slice();
  A.log.fmtLine = fmtLine;
  A.log.errorCount = () => errorCount;

  A.log.text = function (filter) {
    const f = filter || {};
    const min = LEVELS[f.level || 'debug'] || 0;
    const mod = f.module && f.module !== 'all' ? f.module : null;
    const q = (f.q || '').trim().toLowerCase();
    return buf.filter(e => LEVELS[e.level] >= min && (!mod || e.module === mod) && (!q || fmtLine(e).toLowerCase().includes(q))).map(fmtLine).join('\n');
  };

  A.log.report = function () {
    const s = A.state || {};
    const head = [
      '=== 习惯冒险 调试报告 ===',
      '生成时间: ' + new Date().toLocaleString('zh-CN'),
      '游戏时间: ' + gameTime() + (s.gmTimeOffset ? '（GM 偏移 ' + s.gmTimeOffset + 'ms）' : '（真实时间）'),
      '页面: ' + location.href,
      '浏览器: ' + navigator.userAgent,
      '存档文件: ' + (A.storage ? (A.storage.dataDir || '（未连接）') + '\\' + A.storage.file : '（未知）') + '  连接: ' + (A.storage && A.storage.online ? '正常' : '未连接'),
      '日志条数: ' + buf.length + '（警告/错误 ' + errorCount + '）',
      '存档版本: rev ' + (s.rev || 0) + ' · 存档ID ' + (s.saveId || '-') + ' · 备份 ' + ((A.backupCache || []).length) + ' 份（列表可能未刷新）',
      '--- 状态快照 ---',
      JSON.stringify(snapshot(), null, 1),
      '--- 关键状态 ---',
      JSON.stringify({
        settings: s.settings,
        ui: s.ui,
        tasks: (s.tasks || []).map(t => ({ id: t.id, type: t.type, text: t.text, value: Math.round(t.value * 100) / 100, priority: t.priority, streak: t.streak, completed: t.completed })),
        quest: s.user && s.user.party ? s.user.party.quest : null,
        achievements: s.user ? { perfect: s.user.achievements.perfect, deaths: s.user.achievements.deaths, quests: s.user.achievements.quests } : null,
      }, null, 1),
      '--- 日志（全部级别） ---',
      A.log.text({ level: 'debug' }),
    ].join('\n');
    return head;
  };

  A.log.clear = function () {
    buf.length = 0;
    errorCount = 0;
    if (panelEl) A.render();
  };

  A.log.copy = function () {
    const text = A.log.text({ level: ui.level, module: ui.module, q: ui.q });
    const done = ok => A.toast(ok ? '已复制 ' + text.split('\n').filter(Boolean).length + ' 条日志' : '复制失败，请用「导出」按钮', ok ? 'ok' : 'bad', 3000);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => done(true)).catch(() => fallback(text, done));
    } else fallback(text, done);
  };

  function fallback (text, done) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      done(ok);
    } catch (e) { done(false); }
  }

  A.log.download = function () {
    const text = A.log.report();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'habitica-log-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    A.toast('已导出日志文件', 'ok');
  };

  /* ---------- 面板渲染 ---------- */
  function levelChip (id, name) {
    return `<button class="chip ${ui.level === id ? 'on' : ''}" data-log="level" data-v="${id}">${name}</button>`;
  }

  function rowHTML (e) {
    const t = fmtLine(e);
    const cls = 'log-row lv-' + e.level;
    return `<div class="${cls}" title="${t.replace(/"/g, '&quot;').slice(0, 400)}">${t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</div>`;
  }

  function visible (e) {
    const min = LEVELS[ui.level] || 20;
    if ((LEVELS[e.level] || 20) < min) return false;
    if (ui.module !== 'all' && e.module !== ui.module) return false;
    if (ui.q) {
      const q = ui.q.trim().toLowerCase();
      if (q && !fmtLine(e).toLowerCase().includes(q)) return false;
    }
    return true;
  }

  function appendOne (e) {
    if (!visible(e)) return;
    const box = document.getElementById('log-box');
    if (!box) return;
    box.insertAdjacentHTML('beforeend', rowHTML(e));
    while (box.childElementCount > 900) box.removeChild(box.firstElementChild);
    if (ui.autoScroll) box.scrollTop = box.scrollHeight;
  }

  function modules () {
    const set = {};
    buf.forEach(e => { set[e.module || '-'] = (set[e.module || '-'] || 0) + 1; });
    return Object.keys(set).sort().map(m => `<option value="${m}" ${ui.module === m ? 'selected' : ''}>${m} (${set[m]})</option>`).join('');
  }

  A.renderLog = function () {
    const rows = buf.filter(visible);
    const counts = { debug: 0, info: 0, warn: 0, error: 0 };
    buf.forEach(e => { counts[e.level] = (counts[e.level] || 0) + 1; });
    return `<div class="card">
      <div class="spread" style="flex-wrap:wrap;gap:8px">
        <div><div class="section-title" style="margin:0">调试日志</div>
          <div class="small mut">共 ${buf.length} 条 · 错误 ${counts.error || 0} · 警告 ${counts.warn || 0}${fileOk ? '' : ' · 日志文件暂时无法写入（存档服务未连接）'}</div></div>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button class="btn sm" data-log="copy">复制当前视图</button>
          <button class="btn line sm" data-log="download">导出报告</button>
          <button class="btn ghost sm" data-log="clear">清空</button>
        </div>
      </div>

      <div class="log-tools">
        <div class="row" style="gap:4px;flex-wrap:wrap">
          ${levelChip('debug', '全部')}${levelChip('info', '常规')}${levelChip('warn', '警告')}${levelChip('error', '仅错误')}
        </div>
        <select id="log-module" class="gm-input" style="width:150px" data-log="module">
          <option value="all" ${ui.module === 'all' ? 'selected' : ''}>全部模块</option>
          ${modules()}
        </select>
        <input id="log-q" class="gm-input" style="flex:1;min-width:140px" placeholder="搜索关键词，如 副本 / 金币 / taskId" value="${(ui.q || '').replace(/"/g, '&quot;')}" data-log="q">
        <label class="small mut row" style="gap:4px"><input type="checkbox" id="log-auto" ${ui.autoScroll ? 'checked' : ''} data-log="auto">自动滚动</label>
      </div>

      <div id="log-box" class="log-box">${rows.map(rowHTML).join('') || '<div class="empty">没有符合条件的日志。做点操作就会出现记录。</div>'}</div>
      <div class="small mut" style="margin-top:8px">提示：出问题时点「导出报告」，把文件或「复制当前视图」的内容贴给我即可。日志不写入游戏存档，导出/导入存档不受影响。</div>
    </div>`;
  };

  /* 面板事件：只绑定一次 */
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-log]');
    if (!el) return;
    const act = el.dataset.log;
    if (act === 'level') { ui.level = el.dataset.v; A.render(); }
    else if (act === 'copy') A.log.copy();
    else if (act === 'download') A.log.download();
    else if (act === 'clear') { if (confirm('清空全部调试日志？')) A.log.clear(); }
  });

  document.addEventListener('change', function (e) {
    const el = e.target.closest('[data-log]');
    if (!el) return;
    if (el.dataset.log === 'module') { ui.module = el.value; A.render(); }
    else if (el.dataset.log === 'auto') { ui.autoScroll = el.checked; }
  });

  document.addEventListener('input', function (e) {
    const el = e.target.closest('[data-log="q"]');
    if (!el) return;
    ui.q = el.value;
    // 只刷新列表，避免输入时丢焦点
    const box = document.getElementById('log-box');
    if (box) box.innerHTML = buf.filter(visible).map(rowHTML).join('') || '<div class="empty">没有符合条件的日志。</div>';
  });

  /* 面板出现时记录引用，方便增量追加 */
  A.log.panelAttach = function () { panelEl = document.getElementById('log-box'); };

  /* 捕获未处理异常 */
  window.addEventListener('error', function (ev) {
    if (ev && ev.message) record('error', 'window', '未捕获异常: ' + ev.message, { file: ev.filename, line: ev.lineno, col: ev.colno, stack: ev.error && ev.error.stack ? String(ev.error.stack).slice(0, 600) : null });
  });
  window.addEventListener('unhandledrejection', function (ev) {
    const r = ev && ev.reason;
    record('error', 'window', '未处理的 Promise 拒绝: ' + (r && r.message ? r.message : String(r)), { stack: r && r.stack ? String(r.stack).slice(0, 600) : null });
  });

  /* ---------- 按钮点击记录 ----------
     每次点击带 data-act / data-gm 的按钮都会记入日志。
     点击后 300ms 内，若状态、界面、弹窗、提示都没有任何变化，记为 WARN「没有反应」，
     方便直接定位"点了没效果"的按钮。 */
  const NO_FEEDBACK_OK = new Set(['testsound', 'import']); // 效果是声音或文件选择框，不算失败
  function uiSignature () {
    const v = document.getElementById('view');
    const m = document.getElementById('mask');
    const t = document.querySelector('.topbar-inner');
    const maskOn = !!(m && m.classList.contains('on'));
    return JSON.stringify(A.state) + '\u0002' + (v ? v.innerHTML : '') + '\u0002' +
      (m ? m.innerHTML : '') + (maskOn ? '[on]' : '[off]') + '\u0002' +
      (t ? t.innerHTML : '') + '\u0002' + document.querySelectorAll('#toasts .toast').length;
  }
  document.addEventListener('click', function (e) {
    const el = e.target && e.target.closest ? e.target.closest('[data-act],[data-gm]') : null;
    if (!el || !A.state || el.disabled) return;
    const kind = el.dataset.act ? 'act' : 'gm';
    const name = el.dataset.act || el.dataset.gm;
    const label = ((el.textContent || '') + ' ' + (el.getAttribute('title') || '')).replace(/\s+/g, ' ').trim().slice(0, 24) || name;
    const before = uiSignature();
    A.log.info('界面', '点击「' + label + '」', { kind: kind, name: name });
    setTimeout(function () {
      if (uiSignature() !== before || NO_FEEDBACK_OK.has(name)) return;
      A.log.warn('界面', '点击后没有任何变化（这个按钮可能没有生效）', { kind: kind, name: name, label: label });
    }, 300);
  });

  /* 启动自检 */
  A.log.bootProbe = function () {
    A.log.info('boot', '应用启动', {
      href: location.href,
      ua: navigator.userAgent.slice(0, 120),
      assets: { images: (window.ASSET_IMAGES || []).length, icons: (window.ASSET_ICONS || []).length },
      saveService: A.storage && A.storage.online ? 'ok' : 'offline',
      logFile: fileOk ? 'ok' : 'pending',
      compat: { off: A.gmOffset ? A.gmOffset() : 'n/a' },
    });
  };
})();
