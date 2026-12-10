/* ================= 实物奖励 =================
   自制奖励：可以上传本地图片 → 拖框选范围 → 裁切保存到 assets/rewards/ → 直接用作图标。
   兑换记录只做展示（背包里列出已兑换的实物及数量），不参与任何数值计算。
*/
(function () {
  const A = window.App;

  // 运行时状态（不进存档）
  const R = {
    draft: null,      // { img: Image, name: '' }
    sel: null,        // { x, y, w, h } 画布坐标
    dragging: false,
    dragStart: null,
    addAuthorized: false,
  };
  const closeModal = A.closeModal;
  A.closeModal = function () {
    R.addAuthorized = false;
    if (closeModal) closeModal();
  };

  const MIN_SIZE = 8;   // 选区最小边长（画布像素）

  /* ---------------- 背包里的展示 ---------------- */

  /* 奖励清单（商店里的定义）：全部实物奖励，新建后还没兑换过也要显示。 */
  A.rewardDefList = function () {
    const u = A.state.user;
    return ((u.items && u.items.realGoods) || []).filter(g => g && g.id);
  };

  /* 兑换记录：每兑换一次记一条，相同奖励也逐条记录，各自核销。 */
  A.redeemedList = function () {
    const u = A.state.user;
    return ((u.items && u.items.redeemedGoods) || []).filter(r => r && r.rid);
  };

  function fmtTime (ts) {
    if (!ts) return '';
    return new Date(ts).toLocaleString('zh-CN', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  }

  /* 背包「物品」页底部：每条兑换记录单独一张卡，显示兑换时间、核销状态；未核销可点「核销」。 */
  A.renderRedeemedGoods = function () {
    const list = A.redeemedList();
    if (!list.length) return '';
    const pending = list.filter(r => !r.usedAt).length;
    return `<div class="section-title" style="margin-top:16px">实物奖励 <span class="pill" style="font-size:11px">未核销 ${pending} / 共 ${list.length}</span></div>
      <div class="small mut" style="margin-bottom:8px">每次兑换单独记一条。现实中领到后点「核销」，会记下核销时间。这里不影响角色属性。</div>
      <div class="items">${list.map(r => {
        const img = `<img src="${A.esc(r.icon || 'assets/images/gift.png')}" class="shop-img" alt="" onerror="this.style.display='none'">`;
        const when = r.at ? '兑换于 ' + fmtTime(r.at) : '兑换时间未记录（旧记录）';
        const status = r.usedAt
          ? `<div class="price" style="color:var(--ok)">已核销</div><div class="small mut" style="font-size:11px">核销于 ${A.esc(fmtTime(r.usedAt))}</div>`
          : '<div class="price">未核销</div>';
        const btn = r.usedAt
          ? '<button class="btn ghost sm" disabled>已核销</button>'
          : `<button class="btn sm" data-act="useredeemed" data-id="${A.esc(r.rid)}">核销</button>`;
        return `<div class="item">
          <div style="display:grid;place-items:center;height:56px">${img}</div>
          <div class="nm">${A.esc(r.name || '实物')}</div>
          ${status}
          <div class="small mut" style="font-size:11px">${A.esc(when)}</div>
          ${btn}
        </div>`;
      }).join('')}</div>`;
  };

  /* 核销：点击即记下核销时间，之后不能撤销 */
  A.useRedeemedGoods = function (rid) {
    return A.requireGMAuth('核销背包中的实物奖励').then(ok => {
      if (!ok) return;
      const u = A.state.user;
      const rec = (u.items.redeemedGoods || []).find(r => r && r.rid === rid);
      if (!rec) return;
      if (rec.usedAt) { A.toast('这个奖励已经核销过了', 'bad'); return; }
      rec.usedAt = A.now();
      A.save(); A.render(); A.sound('done');
      A.toast('已核销「' + rec.name + '」', 'ok');
      if (A.log) A.log.info('背包', '核销实物奖励', { name: rec.name, rid });
    });
  };

  /* ---------------- 商店里的入口 ---------------- */

  A.renderRealGoodsShop = function () {
    const list = A.rewardDefList();
    return `<div class="section-title" style="margin-top:22px;padding-top:14px;border-top:1px solid var(--line)">实物奖励</div>
      <div class="small mut" style="margin-bottom:10px">
        自己定义奖励：上传一张图片，框选要用的部分，保存后就会成为这个奖励的图标。兑换记录会出现在背包里。
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">
        <button class="btn sm" data-act="newgoods">＋ 新增实物奖励</button>
      </div>
      ${list.length ? `<div class="items">${list.map(g => `<div class="item">
        <button class="goods-del" data-act="delgoods" data-id="${A.esc(g.id)}" title="删除这个实物奖励">×</button>
        <div style="display:grid;place-items:center;height:56px">
          <img src="${A.esc(g.icon || 'assets/images/gift.png')}" class="shop-img" alt="" onerror="this.style.display='none'">
        </div>
        <div class="nm">${A.esc(g.name || '实物')}</div>
        <div class="price">${g.cost || 0}${A.icon(g.costCur === 'gem' ? 'gem' : 'gold', 'mini-ico')}</div>
        <button class="btn sm" data-act="buygoods" data-id="${A.esc(g.id)}">兑换</button>
      </div>`).join('')}</div>` : '<div class="empty">还没有实物奖励。点上面的按钮创建一个。</div>'}`;
  };

  /* 删除奖励定义：只删商店里的清单，已兑换的记录保留（兑换记录里存的是当时的快照） */
  A.deleteRealGoods = function (id) {
    return A.requireGMAuth('删除商店里的实物奖励').then(ok => {
      if (!ok) return;
      const u = A.state.user;
      const list = (u.items && u.items.realGoods) || [];
      const g = list.find(x => x && x.id === id);
      if (!g) return;
      if (!confirm('删除实物奖励「' + g.name + '」？已兑换的记录会保留。')) return;
      u.items.realGoods = list.filter(x => x && x.id !== id);
      A.save(); A.render();
      A.toast('已删除「' + g.name + '」', 'ok');
      if (A.log) A.log.info('商店', '删除实物奖励', { name: g.name, id });
    });
  };

  /* ---------------- 新建流程：上传 → 框选 → 裁切 ---------------- */

  A.openRealGoodsModal = function () {
    if (!R.addAuthorized) {
      return A.requireGMAuth('新增商店实物奖励').then(ok => {
        if (!ok) return;
        R.addAuthorized = true;
        A.openRealGoodsModal();
      });
    }
    R.draft = null; R.sel = null; R.dragging = false; R.dragStart = null;
    A.openModal('新增实物奖励', `
      <div class="small mut" style="margin-bottom:10px;line-height:1.8">
        1. 先填名称和价格<br>
        2. 选择本地图片（不会上传到任何服务器）<br>
        3. 在图片上按住鼠标拖动，框出要用的范围<br>
        4. 点「保存并使用」，图标会存进 <code>assets/rewards/</code>
      </div>
      <div class="field"><label>奖励名称</label><input id="g-name" type="text" maxlength="40" placeholder="例如：一杯奶茶"></div>
      <div class="row" style="gap:8px;margin-bottom:10px">
        <div class="field" style="flex:1"><label>价格</label><input id="g-cost" type="number" min="1" step="1" value="100"></div>
        <div class="field" style="flex:0 0 auto"><label>币种</label>
          <select id="g-cur"><option value="gold">金币</option><option value="gem">宝石</option></select></div>
      </div>
      <div class="field"><label>图片</label><input id="g-file" type="file" accept="image/*"></div>
      <div id="g-stage" style="margin-top:10px"></div>
      <div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px">
        <button class="btn ghost" data-act="closemodal">取消</button>
        <button class="btn" data-act="savegoods" id="g-save" disabled>保存并使用</button>
      </div>`);

    const file = document.getElementById('g-file');
    file.onchange = function () {
      const f = file.files && file.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () {
        const img = new Image();
        img.onload = function () { setupCanvas(img); };
        img.onerror = function () { A.toast('这张图片无法读取', 'bad'); };
        img.src = reader.result;
      };
      reader.readAsDataURL(f);
    };
  };

  function setupCanvas (img) {
    R.draft = { img };
    // 缩放到适合弹窗的尺寸
    const maxW = 520, maxH = 340;
    let w = img.naturalWidth, h = img.naturalHeight;
    const scale = Math.min(1, maxW / w, maxH / h);
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
    R.viewW = w; R.viewH = h;

    const stage = document.getElementById('g-stage');
    stage.innerHTML = `<div style="position:relative;display:inline-block;border:1px solid var(--line);border-radius:8px;overflow:hidden;cursor:crosshair">
        <canvas id="g-canvas" width="${w}" height="${h}"></canvas>
        <div id="g-sel" style="position:absolute;border:2px dashed var(--accent);background:rgba(107,70,214,.16);display:none;pointer-events:none"></div>
      </div>
      <div class="small mut" style="margin-top:6px">按住鼠标拖动框选范围；选好后点右下角「保存并使用」。</div>`;

    const cvs = document.getElementById('g-canvas');
    const ctx = cvs.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);

    const box = document.getElementById('g-sel');
    const pos = e => {
      const r = cvs.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(w, Math.round(e.clientX - r.left))),
        y: Math.max(0, Math.min(h, Math.round(e.clientY - r.top))),
      };
    };
    let start = null;

    cvs.onmousedown = e => {
      e.preventDefault();
      start = pos(e);
      R.dragging = true;
      box.style.display = 'none';
    };
    cvs.onmousemove = e => {
      if (!R.dragging || !start) return;
      const cur = pos(e);
      const x = Math.min(start.x, cur.x), y = Math.min(start.y, cur.y);
      const ww = Math.abs(cur.x - start.x), hh = Math.abs(cur.y - start.y);
      box.style.display = 'block';
      box.style.left = x + 'px'; box.style.top = y + 'px';
      box.style.width = ww + 'px'; box.style.height = hh + 'px';
    };
    cvs.onmouseup = e => {
      if (!R.dragging || !start) return;
      R.dragging = false;
      const cur = pos(e);
      const x = Math.min(start.x, cur.x), y = Math.min(start.y, cur.y);
      const ww = Math.abs(cur.x - start.x), hh = Math.abs(cur.y - start.y);
      if (ww < MIN_SIZE || hh < MIN_SIZE) {
        R.sel = null;
        box.style.display = 'none';
        document.getElementById('g-save').disabled = true;
        A.toast('选区太小，请拖出一个更大的范围', 'bad');
        return;
      }
      R.sel = { x, y, w: ww, h: hh };
      document.getElementById('g-save').disabled = false;
    };
    // 鼠标移出画布时结束拖动，避免选区卡住
    cvs.onmouseleave = () => { if (R.dragging) { R.dragging = false; } };
  }

  /* 把选区裁成正方形 PNG 的 dataURL（保持视觉不变形：取选区中心的最大正方形） */
  function cropToDataURL () {
    if (!R.draft || !R.sel) return null;
    const img = R.draft.img;
    const scaleX = img.naturalWidth / R.viewW;
    const scaleY = img.naturalHeight / R.viewH;
    // 选区在原始图上的范围
    let sx = R.sel.x * scaleX, sy = R.sel.y * scaleY;
    let sw = R.sel.w * scaleX, sh = R.sel.h * scaleY;
    // 取中心正方形，保证图标不变形
    const side = Math.min(sw, sh);
    sx += (sw - side) / 2;
    sy += (sh - side) / 2;
    sw = sh = side;

    const out = document.createElement('canvas');
    const SIZE = 128;
    out.width = SIZE; out.height = SIZE;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, SIZE, SIZE);
    return out.toDataURL('image/png');
  }

  /* 保存：dataURL → Blob → 上传到服务端写入 assets/rewards/ */
  A.saveRealGoods = async function () {
    if (!R.addAuthorized) {
      A.toast('请先验证GM口令再新增实物奖励', 'bad');
      return;
    }
    const name = (document.getElementById('g-name').value || '').trim();
    const cost = Math.max(1, Math.round(Number(document.getElementById('g-cost').value) || 1));
    const cur = document.getElementById('g-cur').value === 'gem' ? 'gem' : 'gold';
    if (!name) { A.toast('请填写奖励名称', 'bad'); return; }
    if (!R.draft) { A.toast('请先选择图片', 'bad'); return; }
    if (!R.sel) { A.toast('请在图片上框选要用的范围', 'bad'); return; }

    const dataURL = cropToDataURL();
    if (!dataURL) { A.toast('裁切失败，请重新框选', 'bad'); return; }

    // 文件名：时间戳 + 随机串，避免覆盖
    const safeName = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const blob = await (await fetch(dataURL)).blob();

    try {
      const res = await fetch('api/reward-image?name=' + encodeURIComponent(safeName), {
        method: 'POST',
        headers: { 'Content-Type': 'image/png', 'X-Habitica-Client': '1' },
        body: blob,
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) throw new Error(j.error || ('HTTP ' + res.status));

      const u = A.state.user;
      u.items.realGoods = u.items.realGoods || [];
      // 同名的视为同一个奖励，只更新价格与图标
      const exist = u.items.realGoods.find(g => g.name === name);
      if (exist) {
        exist.icon = j.path;
        exist.cost = cost;
        exist.costCur = cur;
      } else {
        u.items.realGoods.push({
          id: 'g' + Math.random().toString(36).slice(2, 8),
          name, cost, costCur: cur,
          icon: j.path,
        });
      }
      A.save(); A.closeModal(); A.render();
      A.toast('已保存实物奖励：' + name, 'ok', 3800);
      if (A.log) A.log.info('商店', '新增实物奖励', { name, cost, costCur: cur, icon: j.path });
    } catch (e) {
      // 「unknown api route」说明正在运行的本地服务是旧版本，不认识这个接口；连不上则是服务没有启动
      let msg = '保存失败：' + e.message;
      if (/unknown api route/.test(e.message || '')) msg = '保存失败：本地服务还是旧版本，不认识保存实物奖励的接口。请关闭游戏后重新运行 start-game.bat 再保存。';
      else if (e instanceof TypeError) msg = '保存失败：连不上本地服务，请确认 start-game.bat 正在运行。';
      A.toast(msg, 'bad', 9000);
    }
  };

  /* 兑换：只记录数量，不参与数值 */
  A.buyRealGoods = function (id) {
    const u = A.state.user;
    const g = (u.items.realGoods || []).find(x => x.id === id);
    if (!g) return;
    const cur = g.costCur === 'gem' ? 'gem' : 'gold';
    const cost = Math.max(1, Math.round(Number(g.cost) || 1));
    if (cur === 'gem') {
      if (A.gems() < cost) { A.toast('宝石不够', 'bad'); return; }
      u.balance = Math.max(0, (u.balance || 0) - cost / 4);
    } else {
      if (A.gp() < cost) { A.toast('金币不够', 'bad'); return; }
      u.stats.gp -= cost;
    }
    // 每次兑换单独记一条（相同奖励也逐条记录），名称与图标取兑换当时的快照
    u.items.redeemedGoods = u.items.redeemedGoods || [];
    u.items.redeemedGoods.push({
      rid: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      gid: g.id, name: g.name, icon: g.icon || '', cost, costCur: cur,
      at: A.now(), usedAt: null,
    });
    A.save(); A.render();
    A.sound('buy');
    A.toast('已兑换「' + g.name + '」，可在背包物品里核销', 'gold', 4200);
    if (A.log) A.log.info('商店', '兑换实物奖励', { name: g.name, cost, costCur: cur });
  };

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'newgoods') A.openRealGoodsModal();
    else if (act === 'savegoods') A.saveRealGoods();
    else if (act === 'buygoods') A.buyRealGoods(el.dataset.id);
    else if (act === 'delgoods') A.deleteRealGoods(el.dataset.id);
    else if (act === 'useredeemed') A.useRedeemedGoods(el.dataset.id);
  });
})();
