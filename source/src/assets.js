/* 官方素材接入层：图片、图标、音效、头像叠层、外观面板。
   素材位于 assets/ 目录（与 index.html 同级），全部取自原版 Habitica 仓库与其官方素材站。 */
(function () {
  const A = window.App = window.App || {};
  const IMG = new Set(window.ASSET_IMAGES || []);
  const ICO = new Set(window.ASSET_ICONS || []);
  const ZH = window.ZH_STRINGS || {};

  // 查找顺序：1x png → 1x gif → 2x png（官方部分成就只提供 2x 版本）
  function imgPath (name) {
    if (!name) return null;
    const cands = [name + '.png', name + '.gif', name + '2x.png', name + '2x.gif'];
    for (const c of cands) if (IMG.has(c)) return 'assets/images/' + c;
    return null;
  }

  A.hasImg = name => !!imgPath(name);
  // 直接返回图片路径，供需要自己控制 <img> 属性的地方（如图鉴的 loading="lazy"）使用
  A.imgSrc = name => imgPath(name);

  A.img = function (name, cls) {
    const src = imgPath(name);
    return src ? `<img class="${cls || ''}" src="${src}" alt="" draggable="false">` : '';
  };

  A.icon = function (name, cls) {
    if (!name || !ICO.has(name + '.svg')) return '';
    return `<img class="ico ${cls || ''}" src="assets/icons/${name}.svg" alt="" draggable="false">`;
  };

  /* ---------- 装备部件 ---------- */
  A.partName = function (type, key) {
    if (!key) return null;
    if (type === 'armor') return ((A.state.user.preferences.size) || 'slim') + '_' + key;
    return key;
  };
  A.partImg = (type, key) => A.img(A.partName(type, key), 'layer-img');
  A.slotImg = key => (key ? A.img('shop_' + key, 'shop-img') : '');

  /* ---------- 头像：按原版图层顺序叠加官方部件 ---------- */
  A.avatarHTML = function () {
    const u = A.state.user;
    const p = u.preferences;
    const H = p.hair || {};
    const eq = u.items.gear.equipped || {};
    const co = u.items.gear.costume || {};
    // 幻化的 *_base_0 表示“没有幻化”：应回退显示装备，而不是把头像这一格清空
    const realKey = k => (k && !/_base_0$/.test(String(k)) ? k : null);
    const gear = t => realKey(co[t]) || realKey(eq[t]);
    const hair = (slot, n) => (n ? A.img('hair_' + slot + '_' + n + '_' + H.color) : '');
    const parts = [
      p.chair && p.chair !== 'none' ? A.img('chair_' + p.chair) : '',
      A.partImg('back', gear('back')),
      A.img('skin_' + p.skin),
      A.img(p.size + '_shirt_' + p.shirt),
      A.img('head_0'),
      A.partImg('armor', gear('armor')),
      hair('bangs', H.bangs),
      hair('base', H.base),
      hair('mustache', H.mustache),
      hair('beard', H.beard),
      A.partImg('body', gear('body')),
      A.partImg('eyewear', gear('eyewear')),
      A.partImg('head', gear('head')),
      A.partImg('headAccessory', gear('headAccessory')),
      H.flower ? A.img('hair_flower_' + H.flower) : '',
      A.partImg('shield', gear('shield')),
      A.partImg('weapon', gear('weapon')),
    ].filter(Boolean);

    const mount = u.items.currentMount;
    // 旧存档可能残留已进化宠物的 currentPet，成长值 ≤ 0 时不再渲染，避免出现点不到的宠物
    const petKey = u.items.currentPet;
    const pet = petKey && (u.items.pets || {})[petKey] > 0 ? petKey : '';
    const mountBody = mount ? `<span class="layer mount">${A.img('Mount_Body_' + mount)}</span>` : '';
    const mountHead = mount ? `<span class="layer mount">${A.img('Mount_Head_' + mount)}</span>` : '';
    const petImg = pet ? A.img('Pet-' + pet, 'pet-on') : '';
    return `<div class="stage">${mountBody}${parts.map(h => `<span class="layer">${h}</span>`).join('')}${mountHead}${petImg}</div>`;
  };

  /* ---------- 外观面板（只列原版免费的选项，且有对应图片） ---------- */
  A.appearancePanel = function () {
    const u = A.state.user;
    const p = u.preferences;
    const H = p.hair;
    const app = A.C.appearances;
    const free = (group, ok) => Object.keys(app[group]).filter(k => !app[group][k].price && ok(k));
    const hairFree = (sub, ok) => Object.keys(app.hair[sub]).filter(k => !app.hair[sub][k].price && ok(k));

    const skins = free('skin', k => A.hasImg('skin_' + k));
    const shirts = free('shirt', k => A.hasImg(p.size + '_shirt_' + k));
    const colors = hairFree('color', k => A.hasImg('hair_base_1_' + k));
    const bases = hairFree('base', k => k === '0' || A.hasImg('hair_base_' + k + '_' + H.color));
    const bangs = hairFree('bangs', k => k === '0' || A.hasImg('hair_bangs_' + k + '_' + H.color));
    const flowers = hairFree('flower', k => k === '0' || A.hasImg('hair_flower_' + k));
    const none = '<span class="small mut">无</span>';

    const btn = (kind, val, on, inner) => `<button class="app-btn ${on ? 'on' : ''}" data-app="${kind}" data-val="${val}">${inner}</button>`;
    const row = (label, html) => `<div class="app-row"><div class="app-label">${label}</div><div class="app-list">${html}</div></div>`;

    return `<div class="card"><div class="section-title">外观</div>
      ${row('肤色', skins.map(k => btn('skin', k, p.skin === k, A.img('skin_' + k, 'app-thumb'))).join(''))}
      ${row('衣服', shirts.map(k => btn('shirt', k, p.shirt === k, A.img(p.size + '_shirt_' + k, 'app-thumb'))).join(''))}
      ${row('发色', colors.map(k => btn('hcolor', k, H.color === k, A.img('hair_base_1_' + k, 'app-thumb hair-thumb'))).join(''))}
      ${row('发型', bases.map(k => btn('hbase', k, Number(H.base) === Number(k), k === '0' ? none : A.img('hair_base_' + k + '_' + H.color, 'app-thumb hair-thumb'))).join(''))}
      ${row('刘海', bangs.map(k => btn('hbangs', k, Number(H.bangs) === Number(k), k === '0' ? none : A.img('hair_bangs_' + k + '_' + H.color, 'app-thumb hair-thumb'))).join(''))}
      ${row('花饰', flowers.map(k => btn('hflower', k, Number(H.flower) === Number(k), k === '0' ? none : A.img('hair_flower_' + k, 'app-thumb'))).join(''))}
      <div class="small mut" style="margin-top:6px">选项取自原版免费外观，点击即时生效。</div>
    </div>`;
  };

  /* ---------- 音效：原版 15 套主题的官方 mp3 ---------- */
  const SFX = {
    up: 'Plus_Habit', down: 'Minus_Habit', level: 'Level_Up', drop: 'Item_Drop',
    buy: 'Reward', done: 'Achievement_Unlocked', death: 'Death', daily: 'Daily', todo: 'Todo',
  };
  const DEFAULT_THEME = 'rosstavoTheme';
  const themeIds = (window.HV && window.HV.default.content.audioThemes) || [];
  A.soundThemes = [{ id: 'off', name: '关闭' }].concat(themeIds.map(id => ({ id, name: ZH['audioTheme_' + id] || id })));
  A.themeExists = id => themeIds.indexOf(id) !== -1;

  A.sound = function (kind) {
    const s = A.state && A.state.settings;
    if (!s || s.sound === 'off') return;
    const file = SFX[kind];
    if (!file) return;
    const theme = A.themeExists(s.sound) ? s.sound : DEFAULT_THEME;
    const volume = Math.max(0, Math.min(1, s.volume == null ? 0.5 : s.volume));
    const play = (t, canFallback) => {
      const a = new Audio('assets/audio/' + t + '/' + file + '.mp3');
      a.volume = volume;
      const pr = a.play();
      if (pr && pr.catch) pr.catch((err) => {
        if (A.log) A.log.warn('音效', '音效播放失败', { theme: t, file, message: err && err.message });
        if (canFallback && t !== DEFAULT_THEME) play(DEFAULT_THEME, false);
      });
    };
    play(theme, true);
  };

  /* ---------- 交互：出战宠物/坐骑、切换外观 ---------- */
  document.addEventListener('click', function (e) {
    const u = A.state && A.state.user;
    if (!u) return;
    const pet = e.target.closest('[data-act="setpet"],[data-act="setmount"]');
    if (pet) {
      const key = pet.dataset.pet;
      if (pet.dataset.act === 'setpet') u.items.currentPet = u.items.currentPet === key ? '' : key;
      else u.items.currentMount = u.items.currentMount === key ? '' : key;
      A.save(); A.render();
      return;
    }
    const look = e.target.closest('[data-app]');
    if (look) {
      const k = look.dataset.app;
      const v = look.dataset.val;
      const p = u.preferences;
      if (k === 'skin') p.skin = v;
      else if (k === 'shirt') p.shirt = v;
      else if (k === 'hcolor') p.hair.color = v;
      else if (k === 'hbase') p.hair.base = Number(v);
      else if (k === 'hbangs') p.hair.bangs = Number(v);
      else if (k === 'hflower') p.hair.flower = Number(v);
      A.save(); A.render();
    }
  });
})();
