/* ================= 应用外壳与路由 ================= */
(function () {
  const A = window.App;

  // 导航图标：原版官方 SVG（assets/icons）
  const TABS = [
    ['tasks', '任务', 'checklist'],
    ['teaching', '教学', 'teaching-quiz'],
    ['game', '游戏厅', 'stars-purple'],
    ['character', '角色', 'user'],
    ['inventory', '背包', 'gift'],
    ['shop', '商店', 'gold'],
    ['quests', '副本', 'quest'],
    ['achievements', '成就', 'star-badge'],
    ['gm', 'GM', 'sword'],
    ['log', '日志', 'report'],
    ['settings', '设置', 'menu'],
  ];

  function brand () {
    return `<div class="brand">${A.icon('habitica-logo-purple', 'brand-logo')}<span>习惯冒险</span></div>`;
  }

  function icon (name) {
    return A.icon(name, 'nav-ico') || '';
  }

  A.applyDensity = function () {
    const s = A.state.settings;
    document.body.classList.remove('d-compact', 'd-normal', 'd-relaxed');
    document.body.classList.add('d-' + (s.density || 'normal'));
    const bar = document.querySelector('.topbar');
    if (bar) bar.classList.toggle('off', !s.sticky);
  };

  function hud () {
    const u = A.state.user;
    const sc = A.HV.statsComputed(u);
    const tnl = A.HV.tnl(u.stats.lvl);
    const hp = Math.min(100, Math.round((u.stats.hp / A.HV.maxHealth) * 100));
    const exp = Math.min(100, Math.round((u.stats.exp / tnl) * 100));
    const mp = Math.min(100, Math.round((u.stats.mp / sc.maxMP) * 100));
    const dp = Math.round(A.dayProgress() * 100);
    return `<div class="hud">
      <div class="hud-item" title="等级"><span class="pill">Lv ${u.stats.lvl}</span></div>
      <div class="hud-item" title="生命 ${Math.round(u.stats.hp)}/${A.HV.maxHealth}">
        <span style="color:var(--hp);font-size:11px">HP</span><div class="hud-bar"><i style="width:${hp}%;background:var(--hp)"></i></div>
      </div>
      <div class="hud-item" title="经验 ${Math.round(u.stats.exp)}/${tnl}">
        <span style="color:var(--exp);font-size:11px">XP</span><div class="hud-bar"><i style="width:${exp}%;background:var(--exp)"></i></div>
      </div>
      <div class="hud-item" title="法力 ${Math.round(u.stats.mp)}/${sc.maxMP}">
        <span style="color:var(--mp);font-size:11px">MP</span><div class="hud-bar"><i style="width:${mp}%;background:var(--mp)"></i></div>
      </div>
      <div class="hud-item" title="金币">${A.icon('gold', 'hud-ico')}<b>${A.gp()}</b></div>
      <div class="hud-item" title="宝石">${A.icon('gem', 'hud-ico')}<b>${A.gems()}</b></div>
      <div class="hud-item" title="今日进度：已完成 ${dp}%">
        <span style="font-size:11px;color:var(--mut)">今日 ${dp}%</span><div class="hud-bar" style="width:64px"><i style="width:${dp}%;background:var(--accent)"></i></div>
      </div>
    </div>`;
  }

  function shell () {
    return `<div class="topbar">
      <div class="topbar-inner">
        ${brand()}
        ${hud()}
      </div>
    </div>
    <div class="layout">
      <nav class="nav" id="nav">
        ${TABS.map(t => `<button data-tab="${t[0]}">${icon(t[2])}<span>${t[1]}</span></button>`).join('')}
      </nav>
      <main class="main" id="view"></main>
    </div>
    <div class="footer-note">离线单机版 · 存档文件：<span id="save-file">data\habitica-save.xml</span> · <span id="save-status">…</span></div>`;
  }

  let lastRenderedTab = null;   // 上一次 render 的页签；用于区分「同页重绘」与「切换页签」
  A.render = function () {
    let tab = A.state.ui.tab || 'tasks';
    if (A.isProtectedGMTab && A.isProtectedGMTab(tab) && !A.hasGMTabAuthorization(tab)) {
      // 不恢复上次保存的敏感页签；每次重启应用后都必须重新验证。
      tab = 'tasks';
      A.state.ui.tab = tab;
    }
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    const view = document.getElementById('view');
    if (!view) return;
    // 整页 innerHTML 替换会让文档高度瞬间归零，浏览器随后把滚动位置甩到空白处（长列表尤其明显）。
    // 这里记住当前滚动位置，重绘后原样恢复；但只在同一个页签内重绘时才这样做。
    // 不能用 A.state.ui.tab === tab 判断：switchTab 先写 ui.tab 再 render，那个条件恒真，
    // 会把旧页的滚动位置带到新页，再被 switchTab 滚回顶部，出现一次可见的跳动。
    const keepScroll = lastRenderedTab === tab ? window.scrollY : 0;
    lastRenderedTab = tab;
    if (tab === 'game' && A.gameBusy && A.gameBusy()) {
      // 教学/存档等异步回调也会重绘；不要销毁正在运行的 canvas，只刷新状态栏。
      const bar = document.querySelector('.topbar-inner');
      if (bar) bar.innerHTML = `${brand()}` + hud();
      A.applyDensity();
      return;
    }
    let html = '';
    if (tab === 'tasks') html = A.renderTasks();
    else if (tab === 'teaching') html = A.renderTeaching();
    else if (tab === 'game') html = A.renderGame();
    else if (tab === 'character') html = A.renderCharacter();
    else if (tab === 'inventory') html = A.renderInventory();
    else if (tab === 'shop') html = A.renderShop();
    else if (tab === 'quests') html = A.renderQuests();
    else if (tab === 'achievements') html = A.renderAchievements();
    else if (tab === 'settings') html = A.renderSettings();
    else if (tab === 'gm') html = A.renderGM();
    else if (tab === 'log') html = A.renderLog();
    view.innerHTML = html;
    if (keepScroll > 0 && typeof window.scrollTo === 'function') window.scrollTo(0, keepScroll);
    if (tab === 'settings' && A.loadBackupList) A.loadBackupList();
    // 日志面板挂载（用于增量追加新记录）
    if (A.log && A.log.panelAttach) A.log.panelAttach();
    // 刷新顶栏
    const bar = document.querySelector('.topbar-inner');
    if (bar) bar.innerHTML = `${brand()}` + hud();
    A.applyDensity();
  };

  A.switchTab = function (tab) {
    const currentTab = A.state.ui.tab || 'tasks';
    if (A.isProtectedGMTab && A.isProtectedGMTab(tab) && !A.hasGMTabAuthorization(tab)) {
      if (A.state.ui.tab === 'game' && typeof A.gameBusy === 'function') A.gameBusy(false);
      const label = tab === 'gm' ? 'GM' : (tab === 'settings' ? '设置' : '日志');
      A.requireGMAuth('进入' + label + '模块').then(ok => {
        if (!ok) return;
        A.grantGMTabAuthorization(tab);
        A.switchTab(tab);
      });
      return;
    }
    if (A.isProtectedGMTab && A.isProtectedGMTab(currentTab) && currentTab !== tab
      && !(A.isProtectedGMTab(tab) && A.hasGMTabAuthorization(tab))) {
      A.clearGMTabAuthorization();
    }
    // 离开教学页签时立即落盘教学进度。此前 teaching.js 里的包装会被本函数覆盖而失效，
    // 导致只剩 400ms 防抖兜底；切页后快速关页会丢最后一次答题进度。
    if (A.state.ui.tab === 'teaching' && tab !== 'teaching' && typeof A.teachSaveProgress === 'function') {
      A.teachSaveProgress(true);
    }
    if (A.state.ui.tab === 'game' && tab !== 'game' && typeof A.gameBusy === 'function' && A.gameBusy()) {
      A.gameBusy(false);
    }
    // 顶部“游戏厅”按钮始终回游戏大厅，不能恢复刚才暂停/正在进行的游戏。
    if (tab === 'game' && typeof A.gameHome === 'function') A.gameHome();
    A.state.ui.tab = tab;
    A.save();
    A.render();
    // render 在切页时已不恢复旧滚动位置，这里立即回到顶部（不用 smooth，避免从旧位置动画滑回）
    window.scrollTo(0, 0);
  };

  function welcome () {
    if (A.state.ui.welcomeSeen) return;
    A.state.ui.welcomeSeen = true;
    A.save();
    A.openModal('欢迎来到习惯冒险', `
      <div class="small" style="line-height:2">
        <p>这是一个把日常任务变成角色扮演的离线小游戏。核心循环很简单：</p>
        <p><b>1.</b> 在「任务」里写下你想养成的习惯、每天要做的事、一次性的待办。</p>
        <p><b>2.</b> 完成后打勾，获得经验、金币，偶尔掉落蛋、药水与食物。</p>
        <p><b>3.</b> 用金币买装备、食物、蛋、药水和副本卷轴，去打首领、收集宠物。</p>
        <p><b>4.</b> 漏做「日记」会掉血。血量归零会损失金币并降级。</p>
        <p style="color:var(--mut)">进度保存在本游戏文件夹的 <b>data\habitica-save.xml</b> 里，每次操作后立即写入，换浏览器也不会丢。游戏运行时请保持 <b>start-game.bat</b> 打开的窗口不要关闭。</p>
      </div>
      <div class="row" style="justify-content:flex-end;margin-top:14px">
        <button class="btn" data-act="closemodal">开始</button>
      </div>`);
  }

  document.addEventListener('click', function (e) {
    const nav = e.target.closest('#nav button[data-tab]');
    if (nav) { A.switchTab(nav.dataset.tab); }
  });

  function showLoading (text) {
    document.body.innerHTML = '<div class="boot-card"><div class="brand">' + brand() + '</div><p class="boot-msg">' + A.esc(text) + '</p></div>';
  }

  // 直接双击 index.html（file://）打开时：不运行游戏，只提示如何启动，并提供旧版存档的迁移下载
  A.showFileScreen = function () {
    const hasOld = (function () { try { return !!localStorage.getItem('habitica-local-save-v1'); } catch (e) { return false; } })();
    document.body.innerHTML = '<div class="boot-card wide">' +
      '<div class="brand">' + brand() + '</div>' +
      '<h3>请用 start-game.bat 启动游戏</h3>' +
      '<p>直接双击 index.html 打开时，进度无法写入本游戏文件夹里的 <b>data</b> 文件夹，因此游戏没有启动。</p>' +
      '<ol class="small" style="line-height:2">' +
      '<li>双击游戏文件夹里的 <b>start-game.bat</b>，保持弹出的「Habitica save service」窗口打开。</li>' +
      '<li>游戏会在浏览器里打开，地址是 <a href="http://127.0.0.1:8765/">http://127.0.0.1:8765/</a>。</li>' +
      '</ol>' +
      (hasOld ? '<div class="warn-box" style="margin-top:14px"><b>检测到旧版浏览器存档</b>（只存在于之前打开旧版时用的这个浏览器里）。<br>' +
        '请先点下面的按钮，把它保存为 <b>habitica-save.xml</b>；然后把下载的文件放进游戏文件夹里的 <b>data</b> 文件夹（没有就新建），再运行 start-game.bat。<br>' +
        '<button class="btn" data-act="migrate-download" style="margin-top:10px">下载为 habitica-save.xml</button></div>' : '') +
      '</div>';
    document.addEventListener('click', function (e) {
      const el = e.target.closest('[data-act="migrate-download"]');
      if (!el) return;
      const text = A.legacyXmlFromBrowser();
      if (!text) { A.toast('没有找到旧版存档', 'bad'); return; }
      const blob = new Blob([text], { type: 'application/xml;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'habitica-save.xml';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      A.toast('已下载。请把它放进 data 文件夹后再运行 start-game.bat。', 'ok', 8000);
    });
  };

  A.boot = async function () {
    if (location.protocol === 'file:') { A.showFileScreen(); return; }
    showLoading('正在连接本地存档服务…');
    for (;;) {
      try {
        await A.connect();
        break;
      } catch (e) {
        if (e.corrupt) {
          showLoading('存档文件无法读取');
          A.showCorrupt(e.message);
          return;
        }
        showLoading('无法连接本地存档服务（' + e.message + '）。请双击 start-game.bat 并保持窗口打开，这里会自动重试。');
        await new Promise(r => setTimeout(r, 2000));
      }
    }
    document.body.innerHTML = shell();
    const fileEl = document.getElementById('save-file');
    if (fileEl) fileEl.textContent = (A.storage.dataDir ? A.storage.dataDir + '\\' : '') + A.storage.file;
    A.renderStatus();
    // 首次进入给一些初始资源，便于马上体验
    const u = A.state.user;
    if (!u.flags.started) {
      u.flags.started = true;
      // 新建角色才发放起步物品；迁移或导入的旧存档保持原样
      if (A.storage.created || (u.stats.lvl <= 1 && A.state.tasks.length === 0)) {
        u.items.eggs.Wolf = 1;
        u.items.hatchingPotions.Base = 1;
        u.items.food.Meat = 3;
        u.items.quests.basilist = 1;
        u.items.gear.owned.weapon_warrior_0 = true;
        u.items.gear.equipped.weapon = 'weapon_warrior_0';
        u.stats.gp = 60;
        A.addGems(12);
      }
      A.save();
    }
    A.runCron(false);
    if (A.log && A.log.bootProbe) A.log.bootProbe();
    A.render();
    welcome();
    A.startSync();
    // 每 30 秒刷新一次顶栏进度，并在跨天时自动结算
    setInterval(() => {
      if (A.missedDays() > 0 && !(A.gameBusy && A.gameBusy())) { A.runCron(false); A.render(); }
      else {
        const bar = document.querySelector('.topbar-inner');
        if (bar) bar.innerHTML = `${brand()}` + hud();
      }
    }, 30000);
  };

  window.addEventListener('DOMContentLoaded', () => {
    A.boot().catch(e => {
      document.body.innerHTML = '<pre style="padding:20px;font-size:12px;color:#b33">启动失败：' + (e && e.stack ? e.stack : e) + '</pre>';
    });
  });
})();
