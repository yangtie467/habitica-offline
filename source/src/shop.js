/* ================= 商店与货币 ================= */
(function () {
  const A = window.App;
  const C = A.C;
  const HV = A.HV;

  // 装备档次的等级门槛：1 档 1 级，之后每档 +5 级（2→5、3→10、4→15、5→20、6→25）
  function gateOf (idx) { return idx <= 1 ? 1 : (idx - 1) * 5; }
  const GEM_PRICE = { eggs: 1, hatchingPotions: 2, food: 1, quests: 4 };   // 仅作缺字段时的兜底（蛋 100 金、药水 200 金）
  // 单品价格与币种（与官方 buy.js 一致）：有 value 的原本用宝石，宝石数 = value；
  // 只有 goldValue 的用金币（如 basilist）。
  /* 宝石→金币折算率（本版本按用户要求：1 宝石 = 100 金币） */
  const GEM_TO_GOLD = 100;
  // 以下四类商品在本版本里一律用金币结算（原版收宝石）：食物、副本卷轴、蛋、孵化药水
  const GOLD_ONLY_TYPES = ['food', 'quests', 'eggs', 'hatchingPotions'];
  const isGoldType = type => GOLD_ONLY_TYPES.includes(type);
  const toGold = n => n * GEM_TO_GOLD;

  /* ---------- GM 测试商品：统一 10 宝石的调试入口 ----------
     判定逐个物品看「有没有正常来源」：商店在售（canBuy，按当前玩家状态判定）、可买副本掉落、
     随机掉落、完成某个可买副本后解锁。都没有的，才算无法正常获得。
     GM「测试商品」里所有条目（含后来加入的宝箱装备与特殊宠物）统一按 TEST_PRICE_GEM 宝石计价；
     这里的价格只用于 GM 调试购买，不影响正常商店的金币定价（蛋 100 / 药水 200）。
     判定不写死清单，季节商品上下架后会自动跟着变。 */
  const TEST_PRICE_GEM = 10;
  // 官方随机掉落的药水白名单（与 vendor randomDrop 一致，不是全部 dropHatchingPotions）
  const DROP_POTIONS = ['Base', 'White', 'Desert', 'Red', 'Shade', 'Skeleton', 'Zombie', 'CottonCandyPink', 'CottonCandyBlue', 'Golden'];
  const KIND_OF = {
    egg: 'eggs', eggs: 'eggs', hatchingpotion: 'hatchingPotions', hatchingpotions: 'hatchingPotions',
    food: 'food', mount: 'mounts', mounts: 'mounts', pet: 'pets', pets: 'pets', quest: 'quests', quests: 'quests',
  };
  let testCache = null;
  function testSet () {
    if (testCache) return testCache;
    const quests = C.quests || {};
    const eggs = C.eggs || {};
    const pots = C.hatchingPotions || {};
    const foods = C.food || {};
    // reach：可买副本直接给出的东西（副本奖励）
    const buyableQuests = Object.keys(quests).filter(qk => safeCanBuy(quests[qk]));
    const reach = { quests: new Set(), eggs: new Set(), hatchingPotions: new Set(), food: new Set(), mounts: new Set(), pets: new Set() };
    buyableQuests.forEach(qk => {
      ((quests[qk].drop || {}).items || []).forEach(it => {
        const kind = KIND_OF[String(it.type || '').toLowerCase()];
        if (kind) reach[kind].add(it.key);
      });
    });
    // unlocked：完成某个可买副本后，对应的蛋/药水会在商店解锁（canBuy 读的是 user.achievements.quests[副本键]）
    const unlocked = new Set();
    buyableQuests.forEach(qk => {
      const fake = { achievements: { quests: { [qk]: 1 } } };
      Object.keys(eggs).forEach(k => { if (safeCanBuy(eggs[k], fake)) unlocked.add('eggs:' + k); });
      Object.keys(pots).forEach(k => { if (safeCanBuy(pots[k], fake)) unlocked.add('hatchingPotions:' + k); });
    });
    const eggOK = k => !!eggs[k] && (safeCanBuy(eggs[k]) || !!C.dropEggs[k] || reach.eggs.has(k) || unlocked.has('eggs:' + k));
    const potOK = k => !!pots[k] && (safeCanBuy(pots[k]) || DROP_POTIONS.indexOf(k) >= 0 || reach.hatchingPotions.has(k) || unlocked.has('hatchingPotions:' + k));
    const foodOK = k => !!foods[k] && (safeCanBuy(foods[k]) || !!foods[k].canDrop || reach.food.has(k));
    const questOK = k => safeCanBuy(quests[k]) || reach.quests.has(k);
    // 坐骑：副本直接给的可得；特殊/怪异宠物不能喂食，只能靠副本直接给。
    // 其余靠孵化：蛋与药水都可得，且高级/怪异药水只能配随机掉落的蛋（与官方 hatch 规则一致）。
    const mountOK = k => {
      if (reach.mounts.has(k)) return true;
      const info = (C.mountInfo || {})[k] || {};
      if (info.type === 'special' || info.type === 'wacky') return false;
      if (reach.pets.has(k)) return true;
      const i = k.lastIndexOf('-');
      if (i < 0) return false;
      const egg = k.slice(0, i), pot = k.slice(i + 1);
      if (!eggOK(egg) || !potOK(pot)) return false;
      const p = pots[pot] || {};
      return !((p.premium || p.wacky) && !C.dropEggs[egg]);
    };
    const groups = { quests: [], mounts: [], hatchingPotions: [], food: [], eggs: [] };
    Object.keys(quests).forEach(k => { if (!questOK(k)) groups.quests.push(k); });
    // 坐骑按完整清单遍历（含 premium/special），不只看副本掉落
    Object.keys(C.mountInfo || C.mounts || {}).forEach(k => {
      if (k.indexOf('-') > 0 && !mountOK(k)) groups.mounts.push(k);
    });
    const okOf = { hatchingPotions: potOK, food: foodOK, eggs: eggOK };
    Object.keys(okOf).forEach(kind => {
      Object.keys(C[kind] || {}).forEach(k => { if (!okOf[kind](k)) groups[kind].push(k); });
    });
    const set = new Set();
    Object.keys(groups).forEach(kind => groups[kind].forEach(k => set.add(kind + ':' + k)));
    testCache = { set, groups };
    return testCache;
  }
  function isTestItem (type, key) { return !!key && testSet().set.has(type + ':' + key); }
  function inTestGroup (type) { return testSet().groups[type] || []; }

  /* ---------- 节日食物的「购买权限」 ----------
     默认商店不卖这 30 种 Cake/Candy/Pie；只有神秘宝箱的「特殊」档能解锁，
     解锁后永久有效，商店里可以像普通食物一样按金币购买。 */
  function foodUnlocked (key) {
    const f = (((A.state || {}).user || {}).flags || {}).foodUnlocked || {};
    return !!f[key];
  }
  A.foodUnlocked = foodUnlocked;
  A.unlockFood = function (key) {
    const u = A.state.user;
    u.flags = u.flags || {};
    u.flags.foodUnlocked = u.flags.foodUnlocked || {};
    u.flags.foodUnlocked[key] = true;
  };

  /* ---------- 蛋 / 药水的「正常来源」判定（商店置灰与悬浮提示用） ----------
     与测试页的判定同源，不写死清单，通关状态一变就跟着变：
     1) canBuy 直接为 true            → 商店在售
     2) canBuy 读取 achievements.quests[副本键] → 通关该副本后上架（商店才看得到）
     3) 可买副本的 drop 里直接给       → 副本掉落，不上架
     4) dropEggs / DROP_POTIONS      → 野外随机掉落
     5) 都没有                        → 只能去「测试」页签买 */
  let petSourceCache = null;
  const SOURCE_RANK = { unlock: 0, drop: 1, rand: 2, none: 3 };
  function probeUser (quests) {
    return { achievements: { quests: quests || {} }, stats: { lvl: 1 }, items: { gear: { owned: {} }, eggs: {}, hatchingPotions: {} }, flags: {} };
  }
  function canBuyWith (it, quests) {
    try { return typeof it.canBuy === 'function' ? !!it.canBuy(probeUser(quests)) : it.canBuy !== false; }
    catch (e) { return false; }
  }
  // 用 Proxy 记录 canBuy 实际读了哪些副本键，再逐个假装通关，看是否会变成可买
  function questDepsOf (it) {
    const deps = new Set();
    if (typeof it.canBuy !== 'function') return [];
    const spy = new Proxy({}, { get (t, k) { if (typeof k === 'string') deps.add(k); return undefined; } });
    try { it.canBuy(probeUser(spy)); } catch (e) { /* 依赖字段缺失，忽略 */ }
    return Array.from(deps);
  }
  function dropQuestsOf (type, key) {
    const out = [];
    Object.keys(C.quests || {}).forEach(qk => {
      const q = C.quests[qk];
      if (!safeCanBuy(q)) return;
      (((q.drop || {}).items) || []).forEach(it => {
        const t = String(it.type || '').toLowerCase();
        const hit = type === 'eggs' ? (t === 'egg' || t === 'eggs') : (t === 'hatchingpotion' || t === 'hatchingpotions');
        if (hit && it.key === key && out.indexOf(qk) < 0) out.push(qk);
      });
    });
    return out;
  }
  function petSource (type, key) {
    if (!petSourceCache) petSourceCache = new Map();
    const ck = type + ':' + key;
    if (petSourceCache.has(ck)) return petSourceCache.get(ck);
    const it = (C[type] || {})[key] || {};
    let st;
    if (safeCanBuy(it)) st = { state: 'buy' };
    else {
      const q = questDepsOf(it).find(qk => canBuyWith(it, { [qk]: 1 }));
      if (q) {
        const qo = (C.quests || {})[q] || {};
        st = { state: 'unlock', quest: q, questBuyable: safeCanBuy(qo) };
      } else {
        const qs = dropQuestsOf(type, key);
        if (qs.length) st = { state: 'drop', quests: qs };
        else if (type === 'eggs' && C.dropEggs && C.dropEggs[key]) st = { state: 'rand' };
        else if (type === 'hatchingPotions' && DROP_POTIONS.indexOf(key) >= 0) st = { state: 'rand' };
        else st = { state: 'none' };
      }
    }
    petSourceCache.set(ck, st);
    return st;
  }
  function sourceTip (type, st, priceText) {
    // 测试页签后续会移除，提示里不再引用它：药水只保留「宝箱」这条渠道
    const chest = '开启<b>神秘宝箱</b>（10% 概率）可获得。';
    if (st.state === 'unlock') {
      const qn = A.esc(A.questName(st.quest));
      if (!st.questBuyable) {
        const head = `所属副本「${qn}」在当前版本不可购买，商店不会上架。`;
        return type === 'hatchingPotions' ? `${head}<br>${chest}` : `${head}<br>当前版本没有获取途径。`;
      }
      return `通关副本<b>「${qn}」</b>后，本商品才会在商店上架，售价 ${priceText}。<br>先买该副本卷轴（${A.questPriceText(st.quest)}）并完成它。`;
    }
    if (st.state === 'drop') {
      const qn = st.quests.slice(0, 2).map(q => '「' + A.esc(A.questName(q)) + '」').join('、');
      return `完成副本${qn}时直接掉落，不会上架商店。`;
    }
    if (st.state === 'rand') return '野外随机掉落：完成习惯、日记、待办时有概率获得。';
    return `商店、副本与掉落都拿不到。<br>${chest}`;
  }
  // 蛋/药水卡片：locked 时整卡置灰、按钮禁用、悬浮显示来源
  function petCard (type, key, st) {
    const isEgg = type === 'eggs';
    const name = isEgg ? (A.eggName(key) + '蛋') : A.potionName(key);
    const art = isEgg ? A.img('Pet_Egg_' + key, 'shop-img') : A.img('Pet_HatchingPotion_' + key, 'shop-img');
    const owned = Number(((A.state.user.items || {})[type] || {})[key] || 0);
    const locked = st.state !== 'buy';
    const p = priceInfo(type, key);
    const priceText = p.price + (p.cur === 'gold' ? ' 金币' : ' 宝石');
    return `<div class="item${locked ? ' locked tip-host' : ''}">
        <div class="ct">×${owned}</div>
        <div class="${locked ? 'lock-grey' : ''}" style="display:grid;place-items:center;height:42px">${art || A.icon(isEgg ? 'gift' : 'potion', 'shop-ico')}</div>
        <div class="nm">${A.esc(name)}</div>
        ${locked ? '<div class="price mut">未解锁</div>' : priceTag(type, key)}
        ${locked
          ? '<button class="btn ghost sm" disabled>未解锁</button>'
          : `<button class="btn sm" data-act="buyitem" data-type="${type}" data-key="${key}" ${canAfford(type, key) ? '' : 'disabled'}>购买</button>`}
        ${locked ? `<div class="tip-pop">${sourceTip(type, st, priceText)}</div>` : ''}
      </div>`;
  }

  /* 宠物与坐骑的中文名统一走 core.js 的 App.petLabel。kind 为 'pet' 或 'mount'，决定后缀。 */
  function mountTitle (key, kind) { return A.petLabel(key, kind || 'mount'); }
  function testBlock (title, rows, priceNote) {
    if (!rows || !rows.length) return '';
    return `<div class="section-title" style="margin-top:18px;padding-top:12px;border-top:1px dashed var(--line)">
        ${title} <span class="pill">${priceNote || ('测试 · ' + TEST_PRICE_GEM + ' 宝石/个')}</span>
      </div>
      <div class="items">${rows.join('')}</div>`;
  }
  // GM 测试商品统一价签：不复用正常商店的 priceInfo，避免蛋/药水被显示成金币价。
  function gmTestPriceTag () {
    const ico = A.icon('gem', 'mini-ico') || '';
    return '<div class="price gem-price" style="display:inline-flex;align-items:center;justify-content:center;gap:3px">'
      + TEST_PRICE_GEM + ico + '</div>';
  }
  function gmTestCanAfford () { return gems() >= TEST_PRICE_GEM; }

  function priceInfo (type, key) {
    const it = type === 'quests' ? (C.quests || {})[key] : (C[type] || {})[key];
    // GM 新增的宝箱装备 / 特殊宠物只在测试商品里出现，统一 10 宝石
    if (type === 'armoire' && (C.gear.flat || {})[key]) return { cur: 'gem', price: TEST_PRICE_GEM, test: true };
    if (type === 'codexpets' && (C.petInfo || {})[key]) return { cur: 'gem', price: TEST_PRICE_GEM, test: true };

    // 本版本定价：蛋统一 100 金币、孵化药水统一 200 金币（不按官方 value 折算）
    if (type === 'eggs') return { cur: 'gold', price: 100 };
    if (type === 'hatchingPotions') return { cur: 'gold', price: 200 };

    // 已解锁购买权的节日食物走正常金币价（100 金币），不再按「测试品 10 宝石」
    if (isTestItem(type, key) && !(type === 'food' && foodUnlocked(key))) {
      return { cur: 'gem', price: TEST_PRICE_GEM, test: true };
    }

    if (it && typeof it.value === 'number' && it.value > 0) {
      if (isGoldType(type)) return { cur: 'gold', price: toGold(it.value) };
      return { cur: 'gem', price: it.value };
    }
    if (it && type === 'quests' && typeof it.goldValue === 'number') {
      return { cur: 'gold', price: it.goldValue };
    }
    const base = GEM_PRICE[type];
    if (isGoldType(type)) return { cur: 'gold', price: toGold(base) };
    return { cur: 'gem', price: base };
  }
  function priceTag (type, key) {
    const p = priceInfo(type, key);
    const ico = A.icon(p.cur === 'gold' ? 'gold' : 'gem', 'mini-ico') || '';
    return '<div class="price ' + (p.cur === 'gold' ? '' : 'gem-price') + '" '
      + 'style="display:inline-flex;align-items:center;justify-content:center;gap:3px">'
      + p.price + ico + '</div>';
  }
  function canAfford (type, key) {
    const p = priceInfo(type, key);
    return p.cur === 'gold' ? A.gp() >= p.price : gems() >= p.price;
  }

  // 判定能否购买：canBuy 要传入玩家（副本完成记录决定蛋/药水是否解锁），不传会读不到成就而出错。
  // 出错按「不可买」处理，避免把依赖玩家状态的商品误判成在售。
  function safeCanBuy (o, u) {
    const who = (u && typeof u === 'object') ? u : A.state.user;
    try { return typeof o.canBuy === 'function' ? !!o.canBuy(who) : o.canBuy !== false; } catch (e) { return false; }
  }
  function gems () { return A.gems(); }
  function spendGems (n) {
    if (gems() < n) return false;
    A.state.user.balance = Math.max(0, (A.state.user.balance || 0) - n / 4);
    return true;
  }

  A.renderShop = function () {
    testCache = null;   // 每次打开商店都按当前玩家状态重新判定哪些商品是测试品
    petSourceCache = null;   // 同理：刚通关副本后，蛋/药水的「已解锁」状态要立刻生效
    const tabs0 = [['gear', '装备'], ['pets', '蛋与药水'], ['food', '食物'], ['quests', '副本卷轴'], ['special', '特殊'], ['codex', '图鉴']];
    const tab = tabs0.some(t => t[0] === A.state.ui.shopTab) ? A.state.ui.shopTab : 'gear';
    const tabs = [['gear', '装备'], ['pets', '蛋与药水'], ['food', '食物'], ['quests', '副本卷轴'], ['special', '特殊'], ['codex', '图鉴']];
    let body = '';
    if (tab === 'gear') body = gearTab();
    else if (tab === 'pets') body = petsTab();
    else if (tab === 'food') body = foodTab();
    else if (tab === 'quests') body = questsTab();
    else if (tab === 'codex') body = codexTab();
    else body = specialTab();

    return `<div class="card">
      <div class="spread" style="margin-bottom:4px">
        <div><div class="section-title" style="margin:0">商店</div><div class="small mut">装备、食物、副本卷轴、蛋与孵化药水都用金币；特殊用品与坐骑用宝石。</div></div>
        <div class="row" style="gap:14px">
          <span class="hud-item" title="金币">${A.icon('gold', 'hud-ico')}<b>${A.gp()}</b></span>
          <span class="hud-item" title="宝石">${A.icon('gem', 'hud-ico')}<b>${gems()}</b></span>
        </div>
      </div>
      <div class="tabs" style="margin-top:12px">${tabs.map(t => `<button data-act="shoptab" data-tab="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div>
      ${body}
    </div>`;
  };

  /* 装备页签分两组：
     1) 本职业战斗套装（按 5/10/15/20/25 级档位，需按序购买）
     2) 装饰类（背部、身体、头饰、眼镜）—— 原版属 special 类，本版本一并上架 */
  const DECOR_SLOTS = [
    ['back', '背部'],
    ['body', '身体'],
    ['headAccessory', '头饰'],
    ['eyewear', '眼镜'],
  ];
  // 官方中文表里没有这三件眼镜的名字，界面会显示「找不到字符串」，按要求从商店里去掉
  const HIDDEN_DECOR = new Set([
    'eyewear_armoire_blackWizardsBeard', 'eyewear_armoire_greyWizardsBeard', 'eyewear_armoire_whiteWizardsBeard',
  ]);

  function gearTab () {
    const u = A.state.user;
    const cls = u.stats.class;
    const owned = u.items.gear.owned || {};
    const showAll = !!A.state.ui.shopAll;
    const limitLvl = u.stats.lvl + 2;

    // ---- 1. 本职业战斗套装 ----
    const all = Object.values(C.gear.flat || {}).filter(it =>
      it.klass === cls && it.type && Number(it.index) >= 1 && (it.value || 0) > 0
    );

    const groups = {};
    all.forEach(it => {
      const gate = gateOf(Number(it.index));
      if (!showAll && gate > limitLvl) return;
      const setKey = String(it.index);
      groups[setKey] = groups[setKey] || { gate, index: Number(it.index), items: [] };
      groups[setKey].items.push(it);
    });

    const keys = Object.keys(groups).sort((a, b) => Number(a) - Number(b));
    const body = keys.map(k => {
      const g = groups[k];
      const anyOwned = g.items.some(it => owned[it.key]);
      const locked = u.stats.lvl < g.gate;
      return `<div class="section-title" style="margin-top:16px;font-size:13px">
        ${g.gate} 级套装
        <span class="pill">${anyOwned ? '已拥有 ' + g.items.filter(it => owned[it.key]).length + '/' + g.items.length : (locked ? '等级不足' : '可购买')}</span>
      </div>
      <div class="items">${g.items.map(it => {
        const has = !!owned[it.key];
        const price = it.value || 20;
        const stats = ['str', 'int', 'con', 'per'].filter(x => it[x]).map(x => ({ str: '力', int: '智', con: '体', per: '感' }[x] + '+' + it[x])).join(' ');
        return `<div class="item">
          <div style="display:grid;place-items:center;height:56px">${A.img('shop_' + it.key, 'shop-img') || gearGlyph()}</div>
          <div class="nm">${A.esc(A.safeText(it.text))}</div>
          <div class="price">${stats || '无属性'}</div>
          ${has ? '<button class="btn ghost sm" disabled>已拥有</button>'
            : locked ? `<button class="btn line sm" disabled>${g.gate} 级解锁</button>`
              : `<button class="btn sm" data-act="buygear" data-key="${it.key}" ${A.gp() < price ? 'disabled' : ''}>${price}${A.icon('gold', 'mini-ico')}</button>`}
        </div>`;
      }).join('')}</div>`;
    }).join('');

    // ---- 2. 装饰类（背部 / 身体 / 头饰 / 眼镜） ----
    const decor = DECOR_SLOTS.map(([slot, label]) => {
      const items = Object.values(C.gear.flat || {}).filter(it =>
        it.type === slot && (it.value || 0) > 0 && it.key.indexOf('_base_') === -1 && !HIDDEN_DECOR.has(it.key)
      );
      if (!items.length) return '';
      return `<div class="section-title" style="margin-top:18px;font-size:13px">
        ${label}
        <span class="pill">${items.filter(it => owned[it.key]).length}/${items.length} 已拥有</span>
      </div>
      <div class="items">${items.map(it => {
        const has = !!owned[it.key];
        const price = it.value || 20;
        return `<div class="item">
          <div style="display:grid;place-items:center;height:56px">${A.img('shop_' + it.key, 'shop-img') || A.img(it.key, 'shop-img') || gearGlyph()}</div>
          <div class="nm">${A.esc(A.gearCnName ? A.gearCnName(it.key) : A.safeText(it.text))}</div>
          <div class="price">装饰（无属性）</div>
          ${has ? '<button class="btn ghost sm" disabled>已拥有</button>'
            : `<button class="btn sm" data-act="buygear" data-key="${it.key}" ${A.gp() < price ? 'disabled' : ''}>${price}${A.icon('gold', 'mini-ico')}</button>`}
        </div>`;
      }).join('')}</div>`;
    }).join('');

    const hidden = all.some(it => gateOf(Number(it.index)) > limitLvl);
    return `<div class="small mut" style="margin-bottom:6px">当前职业：${(A.CLASSES.find(c => c.key === cls) || {}).name}。同套装备需按顺序购买。${showAll ? '已显示全部档次，未达到等级的显示「X 级解锁」。' : '默认显示到 ' + limitLvl + ' 级（当前等级 +2）以内。'}</div>
      ${body || '<div class="empty">暂时没有可购买的装备，升级后解锁更多。</div>'}
      ${hidden ? `<div class="row" style="justify-content:center;margin-top:14px">
        <button class="btn line sm" data-act="shopall">${showAll ? '只看当前等级' : '显示全部等级装备'}</button></div>` : ''}
      ${decor ? `<div class="section-title" style="margin-top:24px;padding-top:14px;border-top:1px solid var(--line)">装饰装备</div>
        <div class="small mut" style="margin-bottom:4px">背部、身体、头饰、眼镜属于装饰，只改变外观，不影响属性。</div>${decor}` : ''}`;
  }

  // 素材缺失时的中性占位（不再使用 emoji）
  function gearGlyph () {
    return '<span class="slot-empty"></span>';
  }

  function buyRow (type, key, name, qty, extra) {
    return `<div class="item">
      <div class="ct">×${qty == null ? '' : qty}</div>
      <div style="display:grid;place-items:center;height:42px">${extra || ''}</div>
      <div class="nm">${A.esc(name)}</div>
      ${priceTag(type, key)}
      <button class="btn sm" data-act="buyitem" data-type="${type}" data-key="${key}" ${canAfford(type, key) ? '' : 'disabled'}>购买</button>
    </div>`;
  }

  /* 蛋与药水页签：全部条目都列出。
     在售的正常显示；没有正常来源的置灰，悬浮说明「通关哪个副本后上架」「副本掉落」「随机掉落」或「只能测试页买」。 */
  function petGroup (type, title) {
    const keys = Object.keys(C[type] || {});
    const buy = [], lock = [];
    keys.forEach(k => { const st = petSource(type, k); (st.state === 'buy' ? buy : lock).push([k, st]); });
    lock.sort((a, b) => (SOURCE_RANK[a[1].state] || 0) - (SOURCE_RANK[b[1].state] || 0));
    return `<div class="section-title">${title} · 在售（${buy.length}）</div>
      ${buy.length ? `<div class="items">${buy.map(([k, st]) => petCard(type, k, st)).join('')}</div>` : '<div class="empty">暂无可直接购买的商品</div>'}
      <div class="section-title" style="margin-top:16px;padding-top:12px;border-top:1px dashed var(--line)">${title} · 未解锁（${lock.length}）</div>
      <div class="small mut" style="margin-bottom:6px">灰色条目还没有正常来源，鼠标停在卡片上可以看到获取方法。</div>
      ${lock.length ? `<div class="items">${lock.map(([k, st]) => petCard(type, k, st)).join('')}</div>` : ''}`;
  }
  function petsTab () {
    return `<div class="small mut" style="margin-bottom:6px">蛋与药水全部列出；灰色为尚未解锁，全部用<b>金币</b>结算。孵化时消耗 1 个蛋 + 1 瓶药水。</div>
      ${petGroup('eggs', '蛋')}
      ${petGroup('hatchingPotions', '孵化药水')}`;
  }

  /* 食物页签：全部食物放在同一个网格里。节日食物未解锁购买权时置灰，悬浮说明来源。 */
  function foodTab () {
    const u = A.state.user;
    const card = k => {
      const isLocked = !(safeCanBuy(C.food[k]) || foodUnlocked(k));
      const owned = Number(((u.items || {}).food || {})[k] || 0);
      const art = A.img('Pet_Food_' + k, 'shop-img') || A.icon('food', 'shop-ico');
      return `<div class="item${isLocked ? ' locked tip-host' : ''}">
        <div class="ct">×${owned}</div>
        <div class="${isLocked ? 'lock-grey' : ''}" style="display:grid;place-items:center;height:42px">${art}</div>
        <div class="nm">${A.esc(A.foodName(k))}</div>
        ${isLocked ? '<div class="price mut">未解锁</div>' : priceTag('food', k)}
        ${isLocked
          ? '<button class="btn ghost sm" disabled>未解锁</button>'
          : `<button class="btn sm" data-act="buyitem" data-type="food" data-key="${k}" ${canAfford('food', k) ? '' : 'disabled'}>购买</button>`}
        ${isLocked ? '<div class="tip-pop">开启<b>神秘宝箱</b>（10% 概率）可获得购买权限，解锁后即可在商店购买。</div>' : ''}
      </div>`;
    };
    return `<div class="items">${Object.keys(C.food || {}).map(card).join('')}</div>`;
  }

  function questsTab () {
    const quests = Object.values(C.quests || {}).filter(q => safeCanBuy(q));
    const u = A.state.user;
    return `<div class="small mut" style="margin-bottom:8px">副本卷轴购买后可在「副本」页挑战。把鼠标停在卡片上可以看到完成奖励。</div>
      <div class="items">${quests.map(q => `<div class="item tip-host">
        <div class="ct">×${u.items.quests[q.key] || 0}</div>
        <div style="display:grid;place-items:center;height:44px">${A.img('inventory_quest_scroll_' + q.key, 'shop-img')}</div>
        <div class="nm">${A.esc(A.safeText(q.text))}</div>
        ${priceTag('quests', q.key)}
        <button class="btn sm" data-act="buyitem" data-type="quests" data-key="${q.key}" ${canAfford('quests', q.key) ? '' : 'disabled'}>购买</button>
        <div class="tip-pop">
          <div style="font-weight:600;margin-bottom:4px">${A.esc(A.safeText(q.text))}</div>
          <div style="opacity:.8;margin-bottom:5px">${q.boss ? '首领 ' + q.boss.hp + ' HP' : '收集任务'}</div>
          <div style="border-top:1px solid rgba(255,255,255,.2);padding-top:5px">${A.questRewardHTML(q.key)}</div>
        </div>
      </div>`).join('')}</div>`;
  }

  /* 重生之球：官方规则是重置为 1 级战士，保留成就、物品、装备。
     本版本按需求实现为「重置全部已使用的属性点」，价格 5 钻石（=5 宝石），
     使用后累加 achievements.rebirths，从而点亮官方重生成就。 */
  const REBIRTH_ORB_PRICE_GEM = 5;

  function specialTab () {
    return `<div class="section-title">补给</div>
      <div class="items">
        <div class="item">
          <div style="display:grid;place-items:center;height:44px">${A.img('shop_potion', 'shop-img')}</div>
          <div class="nm">治疗药水</div>
          <div class="small mut" style="font-size:10.5px;margin-top:2px">回复 15 生命</div>
          <div class="price">25${A.icon('gold', 'mini-ico')}</div>
          <button class="btn sm" data-act="buypotion" ${A.gp() < 25 ? 'disabled' : ''}>购买</button>
        </div>
        <div class="item">
          <div style="display:grid;place-items:center;height:44px">${A.img('shop_armoire', 'shop-img') || A.icon('gift', 'shop-ico')}</div>
          <div class="nm">神秘宝箱</div>
          <div class="small mut" style="font-size:10.5px;margin-top:2px">随机奖励</div>
          <div class="price">100${A.icon('gold', 'mini-ico')}</div>
          <button class="btn sm" data-act="buyarmoire" ${A.gp() < 100 ? 'disabled' : ''}>开启</button>
        </div>
        <div class="item">
          <div style="display:grid;place-items:center;height:44px">${A.img('rebirth_orb', 'shop-img') || A.icon('star-badge', 'shop-ico')}</div>
          <div class="nm">重生之球</div>
          <div class="small mut" style="font-size:10.5px;margin-top:2px">重置已分配属性点</div>
          <div class="price">${REBIRTH_ORB_PRICE_GEM}${A.icon('gem', 'mini-ico')}</div>
          <button class="btn sm" data-act="userebirth" ${gems() < REBIRTH_ORB_PRICE_GEM ? 'disabled' : ''}>使用</button>
        </div>
      </div>
      <div class="small mut" style="margin-top:12px">本地版说明：蛋与药水已改用金币结算，宝石主要用于特殊用品与坐骑。你可以在「设置 → 本地补给」里领取宝石。</div>
      ${A.renderRealGoodsShop ? A.renderRealGoodsShop() : ''}`;
  }

  /* ---------- 图鉴：神秘宝箱里能开出的全部装备 ----------
     已拥有的显示彩色图标，未拥有的显示灰色图标（用 CSS 滤镜把彩色素材变灰）。
     分组按部位，顺序与「当前装备」一致；每件显示名称与属性（装饰件显示「无属性」）。 */
  const CODEX_PARTS = [
    ['weapon', '武器'], ['armor', '护甲'], ['head', '头部'], ['shield', '副手'],
    ['back', '背部'], ['body', '身体'], ['headAccessory', '头饰'], ['eyewear', '眼镜'],
  ];
  /* 图鉴：仅保留装备与宠物两个子页 */
  const CODEX_TABS = [['gear', '装备'], ['pets', '宠物']];

  function codexTab () {
    // 打开图鉴时补一次检查：覆盖 GM 直接发放、导入存档等不经过常规获得流程的情况
    if (A.checkCodexRewards) A.checkCodexRewards();
    const savedSub = A.state.ui.codexTab || 'gear';
    const sub = CODEX_TABS.some(([key]) => key === savedSub) ? savedSub : 'gear';
    const tabs = `<div class="tabs" style="margin:0 0 12px">${CODEX_TABS.map(([k, n]) =>
      `<button data-act="codextab" data-tab="${k}" class="${sub === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    const body = sub === 'pets' ? petCodex() : gearCodex();
    return tabs + body;
  }

  // 图鉴条目的宝石奖励标签：已点亮且领过奖显示绿色，未点亮显示「点亮 +1 宝石」
  function codexRewardLine (markKey, has) {
    const claimed = has && !!((A.state.user.achievements || {})[markKey]);
    const text = claimed ? '已领取 +1 宝石' : (has ? '待领取 +1 宝石' : '点亮 +1 宝石');
    return `<div class="codex-rw ${claimed ? 'got' : ''}">${text}</div>`;
  }

  function gearCodex () {
    const u = A.state.user;
    const owned = (u.items.gear && u.items.gear.owned) || {};
    const marks = u.achievements || {};
    const all = A.armoirePool();
    const got = all.filter(it => owned[it.key]).length;
    const claimed = all.filter(it => owned[it.key] && marks['_codex_gear_' + it.key]).length;
    const pct = all.length ? Math.round(got / all.length * 100) : 0;

    const blocks = CODEX_PARTS.map(([part, label]) => {
      const items = all.filter(it => it.type === part);
      if (!items.length) return '';
      const have = items.filter(it => owned[it.key]).length;
      return `<div class="section-title" style="margin-top:18px;font-size:13px">
        ${label}
        <span class="pill">${have}/${items.length}</span>
      </div>
      <div class="items">${items.map(it => {
        const has = !!owned[it.key];
        const stats = ['str', 'int', 'con', 'per'].filter(k => it[k]).map(k => ({ str: '力', int: '智', con: '体', per: '感' }[k] + '+' + it[k])).join(' ');
        return `<div class="item tip-host ${has ? '' : 'codex-locked'}">
          <div style="display:grid;place-items:center;height:56px">
            <img src="${A.esc(codexIcon(it.key))}" class="shop-img ${has ? '' : 'codex-grey'}" alt="" onerror="this.style.visibility='hidden'">
          </div>
          <div class="nm">${A.esc(A.gearCnName ? A.gearCnName(it.key) : A.safeText(it.text))}</div>
          <div class="price">${stats || '装饰（无属性）'}</div>
          <div class="small mut" style="font-size:10.5px;margin-top:2px">${has ? '已拥有' : '未拥有'}</div>
          ${codexRewardLine('_codex_gear_' + it.key, has)}
          <div class="tip-pop">${has ? '已拥有' : '未拥有 · 打开神秘宝箱有机会获得'}</div>
        </div>`;
      }).join('')}</div>`;
    }).filter(Boolean).join('');

    return `<div class="spread" style="margin-bottom:6px">
        <div><div class="section-title" style="margin:0">图鉴 · 神秘宝箱</div>
          <div class="small mut">宝箱里能开出的全部装备。彩色为已拥有，灰色为未拥有。已开出的不会再抽到。</div>
          <div class="small" style="color:var(--ok);font-weight:600;margin-top:2px">每点亮 1 件装备图鉴 +1 宝石 · 已领取 ${claimed} 件</div></div>
        <div class="small"><b>${got} / ${all.length}</b> <span class="mut">(${pct}%)</span></div>
      </div>
      <div class="bar" style="margin-bottom:4px"><i style="width:${pct}%;background:var(--accent)"></i></div>
      ${all.length ? blocks : '<div class="empty">宝箱装备清单为空</div>'}`;
  }

  /* ---------- 图鉴 · 宠物 / 坐骑 ---------- */

  function codexCard (imgHTML, name, has, tip, markKey) {
    return `<div class="item tip-host ${has ? '' : 'codex-locked'}">
      <div style="display:grid;place-items:center;height:56px">${imgHTML}</div>
      <div class="nm">${A.esc(name)}</div>
      <div class="small mut" style="font-size:10.5px;margin-top:2px">${has ? '已拥有' : '未拥有'}</div>
      ${codexRewardLine(markKey, has)}
      <div class="tip-pop">${A.esc(tip)}</div>
    </div>`;
  }

  function petImgHTML (key, has) {
    const src = A.imgSrc('Pet-' + key);
    if (!src) return '';
    return `<img src="${A.esc(src)}" loading="lazy" class="shop-img ${has ? '' : 'codex-grey'}" alt="">`;
  }

  /* 获取方式：优先副本来源，其次「蛋 + 药水」，特殊宠物改为神秘宝箱，其余才是活动限定 */
  function petSourceTip (key, info) {
    if (info && info.type === 'special') return '获取：开启神秘宝箱可获得';
    const q = A._questOfDrop ? A._questOfDrop(key) : null;
    if (q) return '获取：完成副本「' + A.questName(q) + '」';
    if (info && info.egg && info.potion) {
      return '获取：' + A.eggName(info.egg) + '蛋 + ' + A.potionName(info.potion) + '药水';
    }
    return '活动 / 订阅限定，本版本无法获得';
  }

  const PET_GROUPS = [['drop', '掉落蛋宠物'], ['quest', '副本蛋宠物'], ['special', '特殊宠物'], ['premium', '高级药水宠物'], ['wacky', '怪异药水宠物']];

  function petCodex () {
    const pets = A.state.user.items.pets || {};
    const mounts = A.state.user.items.mounts || {};
    const marks = A.state.user.achievements || {};
    // 进化后的宠物可能只保留在 mounts 中；图鉴按宠物/对应坐骑任一已拥有计入。
    const hasPet = key => (Object.prototype.hasOwnProperty.call(pets, key) && pets[key] !== null && pets[key] !== undefined) || mounts[key] === true;
    const all = Object.keys(C.petInfo || {});
    const got = all.filter(hasPet).length;
    const claimed = all.filter(k => hasPet(k) && marks['_codex_pet_' + k]).length;
    const pct = all.length ? Math.round(got / all.length * 100) : 0;
    const blocks = PET_GROUPS.map(([type, label]) => {
      const keys = all.filter(k => (C.petInfo[k] || {}).type === type);
      if (!keys.length) return '';
      const have = keys.filter(hasPet).length;
      return `<div class="section-title" style="margin-top:18px;font-size:13px">${label}
        <span class="pill">${have}/${keys.length}</span></div>
        <div class="items">${keys.map(k => {
          const has = hasPet(k);
          return codexCard(petImgHTML(k, has), A.petDisplayName(k), has, petSourceTip(k, C.petInfo[k]), '_codex_pet_' + k);
        }).join('')}</div>`;
    }).filter(Boolean).join('');

    return `<div class="spread" style="margin-bottom:6px">
        <div><div class="section-title" style="margin:0">图鉴 · 宠物</div>
          <div class="small mut">彩色为已拥有，灰色为未拥有。鼠标悬停可看获取方式：蛋 + 药水、副本掉落，特殊宠物来自神秘宝箱。</div>
          <div class="small" style="color:var(--ok);font-weight:600;margin-top:2px">每点亮 1 只宠物图鉴 +1 宝石 · 已领取 ${claimed} 只</div></div>
        <div class="small"><b>${got} / ${all.length}</b> <span class="mut">(${pct}%)</span></div>
      </div>
      <div class="bar" style="margin-bottom:4px"><i style="width:${pct}%;background:var(--accent)"></i></div>
      ${blocks || '<div class="empty">宠物图鉴为空</div>'}`;
  }

  // 图鉴图标：与商店一致，取官方 shop_<key> 素材（宝箱装备全部为 png，缺失的三件已在池里排除）
  function codexIcon (key) {
    return A.hasImg('shop_' + key) ? 'assets/images/shop_' + key + '.png' : '';
  }

  /* ---------- GM 测试商品共用图标与卡片 ----------
     全部条目统一 10 宝石；正常商店的金币定价规则不受影响。 */
  function mountImg (key) {
    return A.img('Pet-' + key, 'shop-img') || A.img('Mount_Body_' + key, 'shop-img') || A.icon('star-badge', 'shop-ico');
  }
  function questImg (key) {
    const d = C.quests[key] || {};
    return A.img((d.boss ? 'quest_' : 'inventory_quest_scroll_') + key, 'shop-img') || A.icon('quest', 'shop-ico');
  }
  /* 测试页签里的坐骑有 350 个，一次性铺开会让页面很卡，这里分批显示（每次 +60） */
  let testMountShown = 60;
  const TEST_MOUNT_STEP = 60;

  // 坐骑分两组：特殊与副本坐骑（种类少，全部显示，排在前面）；高级药水坐骑（数量多，分批显示）。
  // 分组依据是官方 mountInfo.type：special 为特殊坐骑，quest 为副本蛋孵化的坐骑，premium 为高级药水孵化的坐骑。
  function isQuestOrSpecialMount (k) { const t = ((C.mountInfo || {})[k] || {}).type; return t === 'special' || t === 'quest'; }
  function mountCard (k, owned) {
    return `<div class="item">
        <div class="ct">${owned[k] ? '已有' : ''}</div>
        <div style="display:grid;place-items:center;height:56px">${mountImg(k)}</div>
        <div class="nm">${A.esc(mountTitle(k, 'mount'))}</div>
        ${gmTestPriceTag()}
        ${owned[k] ? '<button class="btn ghost sm" disabled>已拥有</button>'
          : `<button class="btn sm" data-act="buyitem" data-type="mounts" data-key="${k}" data-test="1" ${gmTestCanAfford() ? '' : 'disabled'}>购买</button>`}
      </div>`;
  }

  /* GM「测试商品」：正常渠道拿不到的道具 + 图鉴里要靠神秘宝箱抽取的装备与特殊宠物。
     全部统一 10 宝石，且不影响正常商店的金币定价。 */
  A.shopTestTab = function () {
    testCache = null;
    const u = A.state.user;
    const g = testSet().groups;
    const ownedMounts = u.items.mounts || {};
    const ownedGear = (u.items.gear && u.items.gear.owned) || {};
    const ownedPets = u.items.pets || {};
    const specialMounts = g.mounts.filter(isQuestOrSpecialMount);
    const premiumMounts = g.mounts.filter(k => !isQuestOrSpecialMount(k));
    const shown = Math.min(premiumMounts.length, testMountShown);
    const specialRows = specialMounts.map(k => mountCard(k, ownedMounts));
    const premiumRows = premiumMounts.slice(0, shown).map(k => mountCard(k, ownedMounts));

    // 图鉴 · 宝箱装备：与 codex / 宝箱共用 A.armoirePool()，不会漏也不会多
    const gearRows = A.armoirePool().map(it => {
      const has = !!ownedGear[it.key];
      const stats = ['str', 'int', 'con', 'per'].filter(k => it[k]).map(k => ({ str: '力', int: '智', con: '体', per: '感' }[k] + '+' + it[k])).join(' ');
      return `<div class="item">
        <div style="display:grid;place-items:center;height:56px">${A.img('shop_' + it.key, 'shop-img') || gearGlyph()}</div>
        <div class="nm">${A.esc(A.gearCnName ? A.gearCnName(it.key) : A.safeText(it.text))}</div>
        <div class="price">${stats || '装饰（无属性）'}</div>
        ${gmTestPriceTag()}
        ${has ? '<button class="btn ghost sm" disabled>已拥有</button>'
          : `<button class="btn sm" data-act="buyitem" data-type="armoire" data-key="${it.key}" data-test="1" ${gmTestCanAfford() ? '' : 'disabled'}>购买</button>`}
      </div>`;
    });
    // 图鉴 · 特殊宠物：宝箱特殊档能开出的全部 26 只（含已拥有的，按钮置灰）
    const codexPetKeys = Object.keys(C.petInfo || {})
      .filter(k => (C.petInfo[k] || {}).type === 'special')
      .sort();
    const petRows = codexPetKeys.map(k => {
      const has = ownedPets[k] === 5 || ownedMounts[k] === true;
      return `<div class="item">
        <div style="display:grid;place-items:center;height:56px">${petImgHTML(k, has) || A.icon('star-badge', 'shop-ico')}</div>
        <div class="nm">${A.esc(A.petDisplayName(k))}</div>
        ${gmTestPriceTag()}
        ${has ? '<button class="btn ghost sm" disabled>已拥有</button>'
          : `<button class="btn sm" data-act="buyitem" data-type="codexpets" data-key="${k}" data-test="1" ${gmTestCanAfford() ? '' : 'disabled'}>购买</button>`}
      </div>`;
    });

    const questRows = g.quests.map(k => `<div class="item">
        <div class="ct">×${(u.items.quests || {})[k] || 0}</div>
        <div style="display:grid;place-items:center;height:56px">${questImg(k)}</div>
        <div class="nm">${A.esc(A.questName(k))}</div>
        ${gmTestPriceTag()}
        <button class="btn sm" data-act="buyitem" data-type="quests" data-key="${k}" data-test="1" ${gmTestCanAfford() ? '' : 'disabled'}>购买</button>
      </div>`);
    const potRows = g.hatchingPotions.map(k => `<div class="item">
        <div style="display:grid;place-items:center;height:42px">${A.img('Pet_HatchingPotion_' + k, 'shop-img') || A.icon('potion', 'shop-ico')}</div>
        <div class="nm">${A.esc(A.potionName(k))}</div>
        ${gmTestPriceTag()}
        <button class="btn sm" data-act="buyitem" data-type="hatchingPotions" data-key="${k}" data-test="1" ${gmTestCanAfford() ? '' : 'disabled'}>购买</button>
      </div>`);
    const foodRows = g.food.map(k => `<div class="item">
        <div style="display:grid;place-items:center;height:42px">${A.img('Pet_Food_' + k, 'shop-img') || A.icon('food', 'shop-ico')}</div>
        <div class="nm">${A.esc(A.foodName(k))}</div>
        ${gmTestPriceTag()}
        <button class="btn sm" data-act="buyitem" data-type="food" data-key="${k}" data-test="1" ${gmTestCanAfford() ? '' : 'disabled'}>购买</button>
      </div>`);
    const eggRows = g.eggs.map(k => `<div class="item">
        <div class="ct">×${(u.items.eggs || {})[k] || 0}</div>
        <div style="display:grid;place-items:center;height:42px">${A.img('Pet_Egg_' + k, 'shop-img') || A.icon('gift', 'shop-ico')}</div>
        <div class="nm">${A.esc(A.eggName(k) + '蛋')}</div>
        ${gmTestPriceTag()}
        <button class="btn sm" data-act="buyitem" data-type="eggs" data-key="${k}" data-test="1" ${gmTestCanAfford() ? '' : 'disabled'}>购买</button>
      </div>`);
    const total = gearRows.length + petRows.length + g.mounts.length + g.quests.length + g.hatchingPotions.length + g.food.length + g.eggs.length;
    if (!total) return '<div class="empty">当前没有可显示的测试商品。</div>';
    const more = premiumMounts.length > shown
      ? `<div class="row" style="justify-content:center;margin-top:12px">
          <button class="btn line sm" data-act="testmore">显示更多坐骑（还有 ${premiumMounts.length - shown} 个）</button></div>`
      : '';
    return `<div class="small mut" style="margin-bottom:8px">
        下面是 GM 测试商品：正常渠道拿不到的道具，以及图鉴里要靠神秘宝箱抽取的装备与特殊宠物。<br>
        <b>全部 ${TEST_PRICE_GEM} 宝石/个</b>；这里的价格只用于测试，不影响正常商店。
        宝箱装备购买后记入「已拥有」，特殊宠物记入宠物栏（标记 5），都不会再被宝箱重复抽到。</div>
      ${testBlock('宝箱装备（' + gearRows.length + '）', gearRows)}
      ${testBlock('宝箱特殊宠物（' + petRows.length + '）', petRows)}
      ${testBlock('特殊与副本坐骑（' + specialMounts.length + '）', specialRows)}
      ${testBlock('高级药水坐骑（' + premiumMounts.length + '）', premiumRows)}${more}
      ${testBlock('副本卷轴（' + g.quests.length + '）', questRows)}
      ${testBlock('蛋（' + g.eggs.length + '）', eggRows)}
      ${testBlock('孵化药水（' + g.hatchingPotions.length + '）', potRows)}
      ${testBlock('食物（' + g.food.length + '）', foodRows)}`;
  }

  /* 使用重生之球 */
  A.useRebirthOrb = function () {
    const u = A.state.user;
    if (gems() < REBIRTH_ORB_PRICE_GEM) { A.toast('宝石不够（需要 ' + REBIRTH_ORB_PRICE_GEM + ' 颗）', 'bad'); return; }
    const used = ['str', 'int', 'con', 'per'].reduce((s, k) => s + (Number(u.stats[k]) || 0), 0);
    A.openModal('使用重生之球', `
      <div class="small" style="line-height:1.95">
        <p>将消耗 <b>${REBIRTH_ORB_PRICE_GEM} 颗宝石</b>，并把已分配的全部 <b>${used} 点属性</b>退回为未分配点数。</p>
        <p class="mut">保留：等级、经验、金币、宝石、装备、宠物、坐骑、成就、任务进度。</p>
        <p class="mut">重置后可以重新分配这 ${used} 点属性。</p>
      </div>
      <div class="row" style="justify-content:flex-end;margin-top:14px">
        <button class="btn ghost" data-act="closemodal">取消</button>
        <button class="btn" data-act="do-rebirth">确认使用</button>
      </div>`);
  };

  A.doRebirthOrb = function () {
    const u = A.state.user;
    if (gems() < REBIRTH_ORB_PRICE_GEM) { A.toast('宝石不够', 'bad'); A.closeModal(); return; }
    // 扣宝石
    u.balance = Math.max(0, (u.balance || 0) - REBIRTH_ORB_PRICE_GEM / 4);
    // 退回属性点
    let refunded = 0;
    ['str', 'int', 'con', 'per'].forEach(k => {
      refunded += Number(u.stats[k]) || 0;
      u.stats[k] = 0;
    });
    u.stats.points = (Number(u.stats.points) || 0) + refunded;
    // 清掉临时增益，避免残留
    if (u.stats.buffs) {
      ['str', 'int', 'con', 'per'].forEach(k => { u.stats.buffs[k] = 0; });
    }
    // 记录重生次数与当时等级（点亮官方重生成就）
    u.achievements.rebirths = (Number(u.achievements.rebirths) || 0) + 1;
    if (!u.achievements.rebirthLevel || u.stats.lvl > u.achievements.rebirthLevel) {
      u.achievements.rebirthLevel = u.stats.lvl;
    }
    A.closeModal();
    A.save(); A.checkAchievements(); A.render();
    A.sound('level');
    A.toast('重生完成：退回 ' + refunded + ' 点属性，可重新分配', 'gold', 5000);
    if (A.log) A.log.info('角色', '使用重生之球', { refunded, rebirths: u.achievements.rebirths, lvl: u.stats.lvl });
  };


  /* ---------- 购买 ----------
     门槛与官方 BuyMarketGearOperation 一致：只能买当前职业（或 special、armoire）的装备；
     已拥有的不能重复买；第 2 档及以上必须先拥有上一档。
     穿戴：autoEquip 偏好（官方默认开）时直接穿上，双手武器的盾牌规则由官方 equip 处理。 */
  A.buyGear = function (key) {
    const u = A.state.user;
    const it = C.gear.flat[key];
    if (!it) return;
    const cls = u.stats.class;
    // 装饰类（背部/身体/头饰/眼镜）不区分职业，直接可买
    const isDecor = ['back', 'body', 'headAccessory', 'eyewear'].includes(it.type);
    if (!isDecor) {
      const klassOk = !it.klass || ['special', 'armoire', cls].includes(it.klass);
      const specialOk = it.klass !== 'special' || !it.specialClass || it.specialClass === cls;
      if (!klassOk || !specialOk) { A.toast('这件装备不属于你的职业，买不了', 'bad'); return; }
    }
    if (u.items.gear.owned && u.items.gear.owned[key]) { A.toast('已经拥有这件装备了', 'bad'); return; }
    const idx = Number(it.index);
    const classGear = ['warrior', 'rogue', 'wizard', 'healer'].includes(it.klass);
    if (!isDecor && Number.isInteger(idx) && classGear) {
      const prevKey = key.replace(/[0-9]/, String(idx - 1));
      const needPrev = idx > ((it.type === 'weapon' || (it.type === 'shield' && it.klass === 'rogue')) ? 0 : 1);
      // 0 档是职业的起始装备，转职时已授予（见 doChangeClass）；这里也视为已拥有，兼容转职前后的旧存档
      const prevOwned = idx - 1 === 0 || !!(u.items.gear.owned && u.items.gear.owned[prevKey]);
      if (needPrev && !prevOwned) { A.toast('需要先拥有上一档装备', 'bad'); return; }
    }
    const price = it.value || 20;
    if (A.gp() < price) { A.toast('金币不够', 'bad'); return; }
    u.stats.gp -= price;
    u.items.gear.owned = u.items.gear.owned || {};
    u.items.gear.owned[key] = true;
    // 新手引导成就「购入一件装备」：购买任意装备或装饰即可（官方判定读的是 user.achievements.purchasedEquipment）
    if (u.addAchievement) u.addAchievement('purchasedEquipment');
    else u.achievements.purchasedEquipment = true;
    let equipped = false;
    if (u.preferences && u.preferences.autoEquip) {
      try { HV.ops.equip(u, { params: { type: 'equipped', key } }); equipped = true; }
      catch (e) { if (A.log) A.log.warn('商店', '自动穿戴失败', { key, message: e && e.message }); }
    }
    if (A.log) A.log.info('商店', '购买装备「' + A.safeText(it.text) + '」', { key, price, autoEquip: !!(u.preferences && u.preferences.autoEquip), equipped });
    A.save(); A.checkAchievements(); A.render(); A.sound('buy');
    A.toast('已购买' + (equipped ? '并穿上' : '') + '：' + A.safeText(it.text), 'ok');
  };

  // 副本页的“可购买副本”卡片与商店共用同一套价格与扣款规则
  A.questPriceText = key => { const p = priceInfo('quests', key); return p.price + (p.cur === 'gold' ? ' 金币' : ' 宝石'); };
  A.canBuyQuest = key => canAfford('quests', key);

  A.buyItem = function (type, key, testBuy) {
    // GM 测试购买一律 10 宝石；正常商店仍走 priceInfo（蛋 100 / 药水 200 金币）
    const p = testBuy
      ? { cur: 'gem', price: TEST_PRICE_GEM, test: true }
      : priceInfo(type, key);
    if (!(p.price > 0)) { A.toast('这个不能用宝石购买', 'bad'); return; }
    const u = A.state.user;
    // 唯一性物品：坐骑 / 宝箱装备 / 特殊宠物，已拥有就不让重复买（避免白花宝石）
    if (type === 'mounts' && u.items.mounts && u.items.mounts[key]) {
      A.toast('已经拥有这只坐骑了', 'bad'); return;
    }
    if (type === 'armoire' && (u.items.gear || {}).owned && u.items.gear.owned[key]) {
      A.toast('已经拥有这件装备了', 'bad'); return;
    }
    if (type === 'codexpets' && ((u.items.pets || {})[key] === 5 || (u.items.mounts || {})[key] === true)) {
      A.toast('已经拥有这只宠物了', 'bad'); return;
    }
    if (p.cur === 'gold') {
      if (A.gp() < p.price) { A.toast('金币不够', 'bad'); return; }
      u.stats.gp -= p.price;
    } else {
      if (gems() < p.price) { A.toast('宝石不够', 'bad'); return; }
      if (!spendGems(p.price)) { A.toast('宝石不够', 'bad'); return; }
    }
    let name = '';
    if (type === 'eggs') u.items.eggs[key] = (u.items.eggs[key] || 0) + 1;
    else if (type === 'hatchingPotions') u.items.hatchingPotions[key] = (u.items.hatchingPotions[key] || 0) + 1;
    else if (type === 'food') u.items.food[key] = (u.items.food[key] || 0) + 1;
    else if (type === 'quests') u.items.quests[key] = (u.items.quests[key] || 0) + 1;
    else if (type === 'mounts') {
      u.items.mounts = u.items.mounts || {};
      u.items.mounts[key] = true;
      name = '坐骑「' + mountTitle(key, 'mount') + '」';
    } else if (type === 'armoire') {
      u.items.gear = u.items.gear || {};
      u.items.gear.owned = u.items.gear.owned || {};
      u.items.gear.owned[key] = true;
      u.flags = u.flags || {};
      u.flags.armoireOpened = true;
      const it = (C.gear.flat || {})[key] || {};
      name = '宝箱装备「' + (A.gearCnName ? A.gearCnName(key) : A.safeText(it.text)) + '」';
    } else if (type === 'codexpets') {
      u.items.pets = u.items.pets || {};
      u.items.pets[key] = 5;
      name = '特殊宠物「' + A.petDisplayName(key) + '」';
    }
    // 图鉴奖励（+1 宝石）挂在 checkAchievements 末尾，购买后要立刻检查并发奖，
    // 否则要等用户主动打开图鉴页才补发。与 buyGear 的调用顺序保持一致。
    A.save(); A.checkAchievements(); A.render(); A.sound('buy');
    A.toast('购买成功' + (name ? '：' + name : '') + '，花费 ' + p.price + (p.cur === 'gold' ? ' 金币' : ' 宝石'), 'ok');
    if (A.log) A.log.info('商店', '购买' + (testBuy ? '测试商品' : (type === 'mounts' ? '坐骑' : '物品')), { type, key, price: p.price, cur: p.cur, test: !!p.test });
  };

  /* ---------- 卖出（背包里的蛋、药水、食物、副本卷轴） ----------
     卖出价（金币）：商店当前在售的，按商店售价的一半（宝石按 1 宝石 = 100 金币折算）；
     商店没有的，一律 1000 金币。每次卖出一个。 */
  const SELL_FALLBACK_GOLD = 1000;
  A.sellPrice = function (type, key) {
    const it = type === 'quests' ? (C.quests || {})[key] : (C[type] || {})[key];
    if (!it || !safeCanBuy(it)) return SELL_FALLBACK_GOLD;
    const p = priceInfo(type, key);
    const gold = p.cur === 'gold' ? p.price : p.price * GEM_TO_GOLD;
    return Math.floor(gold / 2);
  };
  function sellLabel (type, key) {
    if (type === 'eggs') return A.eggName(key) + '蛋';
    if (type === 'hatchingPotions') return A.potionName(key) + '药水';
    if (type === 'food') return A.foodName(key);
    return A.questName(key);
  }
  A.sellItem = function (type, key) {
    const u = A.state.user;
    const bag = u.items[type] || {};
    const have = Number(bag[key] || 0);
    if (have <= 0) { A.toast('背包里没有这个物品', 'bad'); return; }
    const price = A.sellPrice(type, key);
    const name = sellLabel(type, key);
    if (!confirm('卖出 1 个「' + name + '」，获得 ' + price + ' 金币？')) return;
    bag[key] = have - 1;
    if (bag[key] <= 0) delete bag[key];
    u.stats.gp = (Number(u.stats.gp) || 0) + price;
    A.save(); A.render(); A.sound('buy');
    A.toast('已卖出「' + name + '」，获得 ' + price + ' 金币', 'ok');
    if (A.log) A.log.info('背包', '卖出物品', { type, key, price, left: bag[key] || 0 });
  };

  A.buyHealthPotion = function () {
    const u = A.state.user;
    if (A.gp() < 25) { A.toast('金币不够', 'bad'); return; }
    const max = A.HV.maxHealth;
    if (u.stats.hp >= max) { A.toast('生命已满', 'bad'); return; }
    u.stats.gp -= 25;
    u.stats.hp = Math.min(max, u.stats.hp + 15);
    A.save(); A.render(); A.sound('buy');
    A.toast('回复了 15 点生命');
  };

  /* ---------- 神秘宝箱（魔法宝箱）----------
     与官方 BuyArmoireOperation 同一套规则，另加「特殊药水」一档（原版没有）：
       · 装备池 = 宝箱装备（klass === 'armoire'）里「还没有的」；抽中即记入已拥有，因此不会重复
       · 首次开箱（flags.armoireOpened 未设置）且池非空 → 必出装备
       · 之后池非空：装备 50%、特殊药水 10%、食物 20%、经验 20%（特殊:食物:经验 = 1:2:2）
       · 装备抽满后：特殊药水 20%、食物 40%、经验 40%（仍保持 1:2:2）
       · 特殊药水来自 A.armoireSpecialPool()，可重复获得
     特殊档里还含「特殊宠物」（type === 'special'）与节日食物购买权，三者等概率。
     图鉴与这里用同一个池（A.armoirePool / A.armoireOwned），两边不会对不上。 */
  A.armoirePool = function () {
    // 宝箱装备清单：排除没有图标的三件胡子眼镜（商店与图鉴都不显示它们，避免出现空白格）
    return Object.values(C.gear.flat || {})
      .filter(it => it.klass === 'armoire' && !HIDDEN_DECOR.has(it.key))
      .sort((a, b) => String(a.key).localeCompare(String(b.key)));
  };
  A.armoireOwned = function () {
    const owned = (A.state.user.items && A.state.user.items.gear && A.state.user.items.gear.owned) || {};
    return A.armoirePool().filter(it => !!owned[it.key]);
  };

  /* 图鉴奖励：每点亮一个图鉴条目（装备首次拥有、宠物首次拥有或进化成坐骑）发 1 宝石。
     幂等键 _codex_gear_<key> / _codex_pet_<key> 存在 achievements 下，与成就奖励同一套思路：
     normalizeState 读档时已把旧档当前点亮的条目静默标记，所以升级后不会一次性补发，
     只有本次新点亮的才发奖。触发点：checkAchievements（任务/购买/孵化/开箱）与图鉴页渲染。 */
  A.CODEX_GEM_REWARD = 1;
  A.checkCodexRewards = function () {
    const u = A.state.user;
    const marks = u.achievements = u.achievements || {};
    const owned = ((u.items && u.items.gear) || {}).owned || {};
    const pets = (u.items && u.items.pets) || {};
    const mounts = (u.items && u.items.mounts) || {};
    const fresh = [];
    A.armoirePool().forEach(it => {
      const key = it.key;
      const mark = '_codex_gear_' + key;
      if (owned[key] && !marks[mark]) {
        marks[mark] = true;
        fresh.push(A.gearCnName ? A.gearCnName(key) : key);
      }
    });
    Object.keys(C.petInfo || {}).forEach(key => {
      const mark = '_codex_pet_' + key;
      const has = (Object.prototype.hasOwnProperty.call(pets, key) && pets[key] !== null && pets[key] !== undefined) || mounts[key] === true;
      if (has && !marks[mark]) {
        marks[mark] = true;
        fresh.push(A.petDisplayName(key));
      }
    });
    if (!fresh.length) return 0;
    const n = fresh.length;
    A.addGems(n * A.CODEX_GEM_REWARD);
    A.toast('图鉴点亮 ' + n + ' 项 · +' + n + ' 宝石' + (n <= 3 ? '：' + fresh.join('、') : ''), 'gold', 4200);
    A.sound('done');
    if (A.log) A.log.info('图鉴', '点亮奖励', { count: n, gems: n, names: fresh.slice(0, 12) });
    A.save();
    return n;
  };
  /* 宝箱「特殊」奖励池：测试页里那批「正常渠道拿不到」的孵化药水（当前 42 瓶）。
     判定与商店置灰、测试页同源（isTestItem），只认商店在售 / 可买副本掉落 / 随机掉落 /
     通关可买副本后解锁；「测试页买卷轴再通关」这条路不算可获得，所以发条、太阳系也在池里。 */
  A.armoireSpecialPool = function () {
    return Object.keys(C.hatchingPotions || {})
      .filter(k => isTestItem('hatchingPotions', k))
      .sort();
  };
  /* 宝箱「特殊」里的特殊宠物池：官方靠活动 / 订阅获得（type === 'special'），本版本改为宝箱可开出。
     抽中即写入 pets[key] = 5（官方「已拥有」的标记），不可喂食，也不会重复抽到。 */
  A.armoireSpecialPetPool = function () {
    const pets = (A.state.user.items && A.state.user.items.pets) || {};
    return Object.keys(C.petInfo || {})
      .filter(k => (C.petInfo[k] || {}).type === 'special')
      .filter(k => pets[k] !== 5)
      .sort();
  };

  /* 宝箱「特殊」里的食物购买权池：测试页那 30 种节日食物（Cake / Candy / Pie）。
     只从未解锁的里抽（去重），抽中即永久解锁商店购买资格。 */
  A.armoireSpecialFoodPool = function () {
    return inTestGroup('food').slice();
  };

  A.buyArmoire = function () {
    const u = A.state.user;
    if (A.gp() < 100) { A.toast('金币不够', 'bad'); return; }
    const owned = u.items.gear.owned = u.items.gear.owned || {};
    const eligible = A.armoirePool().filter(it => !owned[it.key]);   // 去重：只从未拥有的里抽
    const potions = A.armoireSpecialPool();                          // 42 瓶稀有药水（可重复）
    const foodLocks = A.armoireSpecialFoodPool().filter(k => !foodUnlocked(k));  // 节日食物购买权（去重）
    const specialPets = A.armoireSpecialPetPool();
    const specialPool = potions.map(k => ({ kind: 'potion', key: k }))
      .concat(foodLocks.map(k => ({ kind: 'food', key: k })))
      .concat(specialPets.map(k => ({ kind: 'pet', key: k })));
    const hasGear = eligible.length > 0;
    const hasSpecial = specialPool.length > 0;
    const r = Math.random();
    u.stats.gp -= 100;

    let msg = '';
    if (hasGear && (r < 0.5 || !u.flags.armoireOpened)) {
      // 装备：随机取一件未拥有的，写入已拥有；抽空时提示最后一件
      const drop = eligible[Math.floor(Math.random() * eligible.length)];
      const emptied = eligible.length === 1;
      owned[drop.key] = true;
      u.flags.armoireOpened = true;
      msg = A.safeText(drop.text) + (emptied ? '（宝箱里的装备已全部收集）' : '');
      if (A.log) A.log.info('商店', '宝箱开出装备', { key: drop.key, remaining: eligible.length - 1 });
    } else if (hasSpecial && r < (hasGear ? 0.6 : 0.2)) {
      // 特殊：军火池里等概率取一项 —— 未解锁的节日食物给「购买权限」，其余给药水
      const hit = specialPool[Math.floor(Math.random() * specialPool.length)];
      if (hit.kind === 'food') {
        A.unlockFood(hit.key);
        msg = A.foodName(hit.key) + ' · 购买权限（商店已上架）';
        if (A.log) A.log.info('商店', '宝箱开出食物购买权', { key: hit.key, left: foodLocks.length - 1 });
      } else if (hit.kind === 'pet') {
        u.items.pets = u.items.pets || {};
        u.items.pets[hit.key] = 5;
        msg = A.petDisplayName(hit.key) + ' · 特殊宠物';
        if (A.log) A.log.info('商店', '宝箱开出特殊宠物', { key: hit.key, left: specialPets.length - 1 });
      } else {
        u.items.hatchingPotions = u.items.hatchingPotions || {};
        u.items.hatchingPotions[hit.key] = (u.items.hatchingPotions[hit.key] || 0) + 1;
        msg = A.potionName(hit.key) + '药水 ×1';
        if (A.log) A.log.info('商店', '宝箱开出孵化药水', { key: hit.key, price: 100, pool: potions.length });
      }
    } else if (hasGear ? r < 0.8 : r < 0.6) {
      // 食物：官方从可掉落的食物里取一个，给 1 个
      const foods = Object.keys(C.food || {}).filter(k => C.food[k] && C.food[k].canDrop);
      const k = foods[Math.floor(Math.random() * foods.length)];
      u.items.food[k] = (u.items.food[k] || 0) + 1;
      msg = A.safeText(C.food[k].text) + ' ×1';
      if (A.log) A.log.info('商店', '宝箱开出食物', { key: k });
    } else {
      // 经验：官方为 10–49 点
      const exp = Math.floor(Math.random() * 40) + 10;
      u.stats.exp += exp;
      try { HV.fns.updateStats(u, { exp: u.stats.exp, gp: u.stats.gp, hp: u.stats.hp }); } catch (e) {}
      msg = exp + ' 点经验';
      if (A.log) A.log.info('商店', '宝箱开出经验', { exp, lvl: u.stats.lvl });
    }

    // 开出新装备/特殊宠物/药水后立即结算图鉴宝石，与其它获得途径保持一致
    const codexGained = A.checkCodexRewards ? A.checkCodexRewards() : 0;

    A.save(); A.render(); A.sound('drop');
    A.toast('宝箱开出：' + msg + (codexGained ? ' · 图鉴 +' + codexGained + ' 宝石' : ''), 'gold', 3600);
    // 图鉴奖励命中时会改变金币、宝石等数值，渲染一次保证界面同步
    if (codexGained) A.render();
    // 池子抽空后提示一次（开箱前就已抽空的情况也要提示），之后不再重复打扰
    const left = A.armoirePool().filter(it => !owned[it.key]).length;
    if (left === 0 && !u.flags.armoireAllCollectedNotice) {
      u.flags.armoireAllCollectedNotice = true;
      A.toast('宝箱装备已全部收集，之后不会再开出装备，仍可能开出稀有药水、特殊宠物与食物购买权', 'ok', 6000);
      A.save();
    }
  };

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'shoptab') { A.state.ui.shopTab = el.dataset.tab; A.save(); A.render(); }
    else if (act === 'codextab') { A.state.ui.codexTab = el.dataset.tab; A.save(); A.render(); }
    else if (act === 'shopall') { A.state.ui.shopAll = !A.state.ui.shopAll; A.save(); A.render(); }
    else if (act === 'buygear') A.buyGear(el.dataset.key);
    else if (act === 'buyitem') A.buyItem(el.dataset.type, el.dataset.key, el.dataset.test === '1');
    else if (act === 'sellitem') A.sellItem(el.dataset.type, el.dataset.key);
    else if (act === 'buypotion') A.buyHealthPotion();
    else if (act === 'buyarmoire') A.buyArmoire();
    else if (act === 'userebirth') A.useRebirthOrb();
    else if (act === 'do-rebirth') A.doRebirthOrb();
    else if (act === 'testmore') { testMountShown += TEST_MOUNT_STEP; A.render(); }
  });
})();
