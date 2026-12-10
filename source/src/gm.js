/* ================= GM 工具界面 =================
   以页签形式嵌入游戏，入口在左侧导航"GM"。
   功能：调整金币、钻石（宝石）；跳到下一天；设置任意模拟日期时间；恢复真实时间。 */
(function () {
  const A = window.App;

  const QUICK_GOLD = [-100, -10, 10, 100, 1000];
  const QUICK_GEM = [-20, -4, 4, 20, 100];
  const PROTECTED_TABS = new Set(['gm', 'settings', 'log']);
  let authorizedTab = null;
  let authPromise = null;
  let resolveAuth = null;
  let authMaskClick = null;
  let authBusy = false;

  A.isProtectedGMTab = tab => PROTECTED_TABS.has(tab);
  A.hasGMTabAuthorization = tab => authorizedTab === tab;
  A.grantGMTabAuthorization = tab => { if (PROTECTED_TABS.has(tab)) authorizedTab = tab; };
  A.clearGMTabAuthorization = () => { authorizedTab = null; };

  function finishGMAuth (ok) {
    if (!resolveAuth) return;
    const resolve = resolveAuth;
    resolveAuth = null;
    authPromise = null;
    authBusy = false;
    const mask = document.getElementById('mask');
    if (mask && authMaskClick) mask.removeEventListener('click', authMaskClick);
    authMaskClick = null;
    A.closeModal();
    if (resolve) resolve(!!ok);
  }

  async function submitGMAuth () {
    if (!resolveAuth || authBusy) return;
    const input = document.getElementById('gm-password');
    const message = document.getElementById('gm-password-message');
    const button = document.getElementById('gm-password-submit');
    const password = input ? input.value : '';
    if (!password) {
      if (message) message.textContent = '请输入GM口令。';
      if (input) input.focus();
      return;
    }
    authBusy = true;
    if (button) button.disabled = true;
    if (message) message.textContent = '正在验证…';
    try {
      const response = await fetch('/api/gm/verify', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Habitica-Client': '1' },
        body: JSON.stringify({ password }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.ok) {
        A.log && A.log.info('安全', 'GM口令验证通过');
        finishGMAuth(true);
        return;
      }
      if (message) message.textContent = response.status === 401
        ? '口令不正确，请重试。'
        : (result.error === 'gm_config_missing' || result.error === 'gm_config_invalid'
          ? '口令配置文件缺失或格式错误，请检查 data\\gm-config.json。'
          : '验证服务不可用，请确认已用 start-game.bat 启动。');
      if (input) { input.value = ''; input.focus(); }
    } catch (err) {
      if (message) message.textContent = '无法连接本地验证服务，请确认 start-game.bat 正在运行。';
      if (input) input.focus();
    } finally {
      authBusy = false;
      const submit = document.getElementById('gm-password-submit');
      if (submit) submit.disabled = false;
    }
  }

  A.requireGMAuth = function (purpose) {
    if (authPromise) {
      A.toast('正在等待GM口令验证，请完成后再试', 'bad');
      return Promise.resolve(false);
    }
    authPromise = new Promise(resolve => {
      resolveAuth = resolve;
      const label = A.esc(purpose || '继续此操作');
      A.openModal('GM口令验证', `<div class="small mut" style="margin-bottom:10px">请验证口令后继续：${label}</div>
        <div class="field"><label for="gm-password">GM口令</label><input id="gm-password" type="password" autocomplete="current-password" placeholder="请输入GM口令"></div>
        <div id="gm-password-message" class="small mut" style="min-height:20px;margin:4px 0 10px"></div>
        <div class="row" style="justify-content:flex-end;gap:8px">
          <button class="btn ghost" data-gm-auth="cancel">取消</button>
          <button class="btn" id="gm-password-submit" data-gm-auth="submit">验证</button>
        </div>`);
      const mask = document.getElementById('mask');
      if (mask) {
        authMaskClick = e => {
          if (e.target === mask && resolveAuth) finishGMAuth(false);
        };
        mask.addEventListener('click', authMaskClick);
      }
      setTimeout(() => { const input = document.getElementById('gm-password'); if (input) input.focus(); }, 0);
    });
    return authPromise;
  };

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-gm-auth]');
    if (!el) return;
    e.preventDefault();
    if (el.dataset.gmAuth === 'cancel') finishGMAuth(false);
    else if (el.dataset.gmAuth === 'submit') submitGMAuth();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'gm-password') {
      e.preventDefault();
      submitGMAuth();
    }
    if (e.key === 'Escape' && resolveAuth) finishGMAuth(false);
  });

  function fmtNow () {
    return A.gmFormatTime(A.now());
  }

  function offsetLabel () {
    const off = A.gmOffset();
    if (!off) return '真实时间';
    const days = off / A.gmDayMs;
    const sign = off > 0 ? '+' : '−';
    const abs = Math.abs(days);
    return '模拟偏移 ' + sign + (abs >= 1 ? abs.toFixed(2) + ' 天' : Math.round(Math.abs(off) / 3600000) + ' 小时');
  }

  A.renderGM = function () {
    const u = A.state.user;
    const gems = Math.round((u.balance || 0) * 4);
    const defaultTime = A.gmFormatTime(A.now()).replace(' ', 'T');

    return `<div class="card">
      <div class="section-title">GM 工具</div>
      <div class="small mut" style="margin-bottom:10px">仅用于本机调试与体验。修改仅影响这份存档。</div>

      <div class="gm-grid">
        <div class="gm-cell"><div class="small mut">当前金币</div><div class="gm-num" id="gm-gold-now">${Math.round(u.stats.gp)}</div></div>
        <div class="gm-cell"><div class="small mut">当前钻石</div><div class="gm-num" id="gm-gem-now">${gems}</div></div>
        <div class="gm-cell"><div class="small mut">游戏时间</div><div class="gm-num gm-time" id="gm-time-now">${fmtNow()}</div><div class="small mut">${offsetLabel()}</div></div>
      </div>
    </div>

    <div class="card">
      <div class="section-title">金币</div>
      <div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:10px">
        ${QUICK_GOLD.map(n => `<button class="btn line sm" data-gm="addgold" data-n="${n}">${n > 0 ? '+' : ''}${n}</button>`).join('')}
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <span class="small mut">自定义</span>
        <input id="gm-gold-in" type="number" step="1" placeholder="数量" class="gm-input">
        <button class="btn sm" data-gm="addgold-custom">增加</button>
        <button class="btn ghost sm" data-gm="subgold-custom">减少</button>
        <button class="btn line sm" data-gm="setgold-custom">设为此数</button>
      </div>
    </div>

    <div class="card">
      <div class="section-title">钻石（宝石）</div>
      <div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:10px">
        ${QUICK_GEM.map(n => `<button class="btn line sm" data-gm="addgem" data-n="${n}">${n > 0 ? '+' : ''}${n}</button>`).join('')}
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <span class="small mut">自定义</span>
        <input id="gm-gem-in" type="number" step="1" placeholder="数量" class="gm-input">
        <button class="btn sm" data-gm="addgem-custom">增加</button>
        <button class="btn ghost sm" data-gm="subgem-custom">减少</button>
        <button class="btn line sm" data-gm="setgem-custom">设为此数</button>
      </div>
    </div>

    <div class="card">
      <div class="section-title">时间</div>
      <div class="small mut" style="margin-bottom:10px">跳到下一天会推进游戏时间到下一个日切时刻，并立即执行一次每日结算（未完成的日记会按规则判定）。</div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">
        <button class="btn sm" data-gm="nextday">跳到下一天</button>
        <button class="btn line sm" data-gm="resettime">恢复真实时间</button>
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <span class="small mut">设为指定时间</span>
        <input id="gm-time-in" type="datetime-local" value="${defaultTime}" class="gm-input gm-input-wide">
        <button class="btn line sm" data-gm="settime">应用</button>
      </div>
    </div>

    <div class="card">
      <div class="section-title">测试商品</div>
      <div class="small mut" style="margin-bottom:8px">原「商店 · 测试」页签的内容已迁移到这里，并加入图鉴里要靠神秘宝箱抽取的装备与特殊宠物；全部 10 宝石/个。</div>
      ${A.shopTestTab ? A.shopTestTab() : '<div class="empty">测试商品未加载</div>'}
    </div>`;
  };

  function num (id) {
    const el = document.getElementById(id);
    const v = el ? Number(el.value) : NaN;
    return isFinite(v) ? v : null;
  }

  function refresh (msg, type) {
    if (msg) A.toast(msg, type || 'ok');
    A.save();
    A.render();
  }

  function run (action) {
    switch (action) {
      case 'addgold': {
        const n = Number(this.dataset.n);
        A.gmAddGold(n);
        return refresh((n > 0 ? '+' : '') + n + ' 金币');
      }
      case 'addgold-custom': {
        const n = num('gm-gold-in');
        if (n === null || n === 0) return A.toast('请输入数量', 'bad');
        A.gmAddGold(Math.abs(n));
        return refresh('+' + Math.abs(n) + ' 金币');
      }
      case 'subgold-custom': {
        const n = num('gm-gold-in');
        if (n === null || n === 0) return A.toast('请输入数量', 'bad');
        A.gmAddGold(-Math.abs(n));
        return refresh('−' + Math.abs(n) + ' 金币');
      }
      case 'setgold-custom': {
        const n = num('gm-gold-in');
        if (n === null) return A.toast('请输入数量', 'bad');
        A.gmSetGold(n);
        return refresh('金币已设为 ' + Math.max(0, Math.round(n)));
      }
      case 'addgem': {
        const n = Number(this.dataset.n);
        A.gmAddGems(n);
        return refresh((n > 0 ? '+' : '') + n + ' 钻石');
      }
      case 'addgem-custom': {
        const n = num('gm-gem-in');
        if (n === null || n === 0) return A.toast('请输入数量', 'bad');
        A.gmAddGems(Math.abs(n));
        return refresh('+' + Math.abs(n) + ' 钻石');
      }
      case 'subgem-custom': {
        const n = num('gm-gem-in');
        if (n === null || n === 0) return A.toast('请输入数量', 'bad');
        A.gmAddGems(-Math.abs(n));
        return refresh('−' + Math.abs(n) + ' 钻石');
      }
      case 'setgem-custom': {
        const n = num('gm-gem-in');
        if (n === null) return A.toast('请输入数量', 'bad');
        A.gmSetGems(n);
        return refresh('钻石已设为 ' + Math.max(0, Math.round(n)));
      }
      case 'nextday': {
        const before = A.gmFormatTime(A.now());
        const r = A.gmNextDay();
        return refresh('时间推进到 ' + A.gmFormatTime(r.to) + '（原 ' + before + '）', 'gold');
      }
      case 'resettime': {
        A.gmResetTime();
        return refresh('已恢复真实时间', 'ok');
      }
      case 'settime': {
        const el = document.getElementById('gm-time-in');
        const ts = A.gmParseLocal(el && el.value);
        if (!isFinite(ts)) return A.toast('时间格式不正确', 'bad');
        A.gmSetSimulatedTime(ts);
        A.runCron(false);
        return refresh('模拟时间已设为 ' + A.gmFormatTime(A.now()), 'gold');
      }
    }
  }

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-gm]');
    if (!el) return;
    run.call(el, el.dataset.gm);
  });
})();
