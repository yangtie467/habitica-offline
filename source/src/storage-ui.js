/* ================= 数据与备份：界面与动作 =================
   存档保存在 data\habitica-save.xml（核心逻辑在 core.js）。这里负责展示与按钮。 */
(function () {
  const A = window.App;
  const KIND_LABEL = {
    auto: '自动备份', manual: '手动备份', import: '导入前备份', restore: '恢复前备份',
    reset: '清空前备份', corrupt: '异常存档副本',
  };
  const fmt = ts => ts ? new Date(ts).toLocaleString('zh-CN') : '—';

  A.storageCardHTML = function () {
    const S = A.storage;
    const s = A.state;
    const where = (S.dataDir ? S.dataDir + '\\' : '') + S.file;
    return `<div class="card">
      <div class="section-title">数据与备份</div>
      <div class="small mut" style="line-height:1.9;margin-bottom:10px">
        存档以 <b>XML 文件</b>保存在游戏文件夹的 <b>data</b> 目录里，每次操作后立即写入，不依赖浏览器。
        运行游戏时请保持 <b>start-game.bat</b> 打开的窗口；关闭它会暂停保存。
      </div>
      <div class="kv-grid" style="margin-bottom:12px">
        <div><div class="small mut">存档文件</div><div class="path-text">${A.esc(where)}</div></div>
        <div><div class="small mut">版本号 (rev)</div><div>${S.rev}</div></div>
        <div><div class="small mut">最后保存</div><div>${fmt(S.savedAt)}</div></div>
        <div><div class="small mut">存档服务</div><div>${S.online ? '已连接' : '未连接（已暂停）'}</div></div>
        <div><div class="small mut">任务数</div><div>${s.tasks.length}</div></div>
        <div><div class="small mut">上次导出</div><div>${fmt(s.lastExportAt)}</div></div>
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button class="btn line sm" data-act="export">导出 XML 副本</button>
        <button class="btn line sm" data-act="import">导入存档（XML 或旧版 JSON）</button>
        <button class="btn line sm" data-act="backup">立即备份</button>
        <button class="btn danger sm" data-act="reset">清空并重新开始（会先备份）</button>
      </div>
      <input type="file" id="import-file" accept=".xml,.json" style="display:none">
      <div class="section-title" style="font-size:14px;margin-top:16px">备份（保存在 data\backups）</div>
      <div id="bk-list"><div class="small mut">正在读取备份列表…</div></div>
    </div>`;
  };

  let lastListAt = 0;
  A.loadBackupList = async function (force) {
    const box = document.getElementById('bk-list');
    if (!box) return;
    if (!force && Date.now() - lastListAt < 3000) return;
    lastListAt = Date.now();
    let list;
    try { list = await A.refreshBackups(); }
    catch (e) { box.innerHTML = '<div class="small mut">读取备份失败：' + A.esc(e.message) + '</div>'; return; }
    if (!list.length) { box.innerHTML = '<div class="small mut">还没有备份。任务增减或每 30 分钟会自动备份一次。</div>'; return; }
    box.innerHTML = list.slice(0, 20).map(b => `<div class="bk-row">
        <div>${fmt(b.mtime)}</div><div class="small mut">${A.esc(KIND_LABEL[b.kind] || b.kind)}</div>
        <div class="small mut">${Math.round(b.size / 102.4) / 10} KB</div>
        <button class="btn line sm" data-act="restore" data-name="${A.esc(b.name)}">恢复</button>
      </div>`).join('');
  };

  async function pickBackup (fromCorrupt) {
    A.openModal('选择要恢复的备份', '<div id="bk-pick"><div class="small mut">正在读取…</div></div>');
    const box = document.getElementById('bk-pick');
    try {
      const list = await A.refreshBackups();
      if (!list.length) { box.innerHTML = '<div class="small mut">没有可用的备份。</div>'; return; }
      box.innerHTML = list.slice(0, 30).map(b => `<div class="bk-row">
          <div>${fmt(b.mtime)}</div><div class="small mut">${A.esc(KIND_LABEL[b.kind] || b.kind)}</div>
          <div class="small mut">${Math.round(b.size / 102.4) / 10} KB</div>
          <button class="btn line sm" data-act="restore-pick" data-name="${A.esc(b.name)}" data-corrupt="${fromCorrupt ? 1 : 0}">恢复这份</button>
        </div>`).join('');
    } catch (e) {
      box.innerHTML = '<div class="small mut">读取失败：' + A.esc(e.message) + '</div>';
    }
  }

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const fail = err => A.toast('操作失败：' + (err && err.message ? err.message : err), 'bad', 7000);
    if (act === 'backup') {
      A.manualBackup()
        .then(async () => { A.toast('已创建一份手动备份', 'ok'); await A.loadBackupList(true); })
        .catch(fail);
    } else if (act === 'restore') {
      if (!confirm('恢复这份备份？当前存档会先自动备份，不会丢失。')) return;
      A.restoreFromBackup(el.dataset.name, false)
        .then(() => A.loadBackupList(true))
        .catch(fail);
    } else if (act === 'restore-pick') {
      const fromCorrupt = el.dataset.corrupt === '1';
      if (!confirm(fromCorrupt ? '用这份备份替换无法读取的存档？损坏的文件会先保存为「异常存档副本」。' : '恢复这份备份？当前存档会先自动备份。')) return;
      A.restoreFromBackup(el.dataset.name, fromCorrupt).catch(fail);
    } else if (act === 'corrupt-restore') {
      pickBackup(true);
    } else if (act === 'corrupt-new') {
      if (!confirm('保留无法读取的存档副本，然后新建一个角色？副本会保存在 data\\backups 中。')) return;
      A.keepCorruptAndNew().catch(fail);
    }
  });
})();
