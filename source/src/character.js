/* ================= 角色、装备、背包、马厩 ================= */
(function () {
  const A = window.App;
  const HV = A.HV; const C = A.C;

  const CLASSES = [
    { key: 'warrior', name: '战士', desc: '高生命与力量，擅长正面推进', color: '#c0392b' },
    { key: 'rogue', name: '盗贼', desc: '高感知，金币与掉落更多', color: '#2e7d5b' },
    { key: 'healer', name: '治疗师', desc: '高智力，经验成长更快', color: '#c98a12' },
    { key: 'wizard', name: '法师', desc: '高智力与法力，技能威力强', color: '#6b46d6' },
  ];
  A.CLASSES = CLASSES;
  const SLOTS = [
    ['weapon', '武器'], ['armor', '护甲'], ['head', '头部'], ['shield', '副手'],
    ['back', '背部'], ['body', '身体'], ['headAccessory', '头饰'], ['eyewear', '眼镜'],
  ];
  A.SLOTS = SLOTS;

  const POTION_COLORS = {
    Base: '#d9c3a5', White: '#f4f2ef', Desert: '#efdca8', Red: '#d9534f', Shade: '#4c4a5a',
    Skeleton: '#e8e5dc', Zombie: '#83a86b', CottonCandyPink: '#f18fb2', CottonCandyBlue: '#8fb6f0',
    Golden: '#e0b422', Pumpkin: '#ef8a3a', Ghost: '#d8dae6', Holly: '#3f8f4f', Pepper: '#b83b2f',
    StarryNight: '#3b3a6b', Arctic: '#b3e0f0', Aurora: '#79d6c1', RoyalPurple: '#7a4fb5',
    Bronze: '#ab8855', Silver: '#bcc1c9', Gold: '#d0aa32', Turquoise: '#39bdb3',
    Celestial: '#6558c8', Violet: '#8d5cd4', Glow: '#aee356', Ivory: '#f2ecda', Polished: '#b5c0c8',
  };
  function potionColor (key) {
    if (POTION_COLORS[key]) return POTION_COLORS[key];
    let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 360;
    return 'hsl(' + h + ',45%,62%)';
  }

  /* ---------- 立绘 ---------- */
  A.avatarSVG = function () {
    return A.avatarHTML();
  };

  /* 宠物图：官方 Pet-<蛋>-<药水>.png；参数为完整宠物键或只有药水名 */
  A.petSVG = function (key, size) {
    const k = String(key || '');
    const full = k.indexOf('-') !== -1 ? k : (A.state.user.items.pets && Object.keys(A.state.user.items.pets).find(x => x.endsWith('-' + k))) || k;
    return A.petArtByKey(full, size);
  };

  /* 直接按完整宠物键取图，不依赖「已拥有」反查；孵化预览这类尚未拥有的宠物必须用它 */
  A.petArtByKey = function (fullKey, size) {
    const full = String(fullKey || '');
    const img = full ? A.img('Pet-' + full, 'pet-img') : '';
    const sz = size || 46;
    return img ? `<span class="pet-slot" style="width:${sz}px;height:${sz}px">${img}</span>` : `<span class="pet-slot" style="width:${sz}px;height:${sz}px">${A.icon('gold', 'mini-ico')}</span>`;
  };

  /* ---------- 属性详情与战斗收益 ----------
     数值全部取自官方 statsComputed 的分项（基础 + 装备 + 职业 + 等级 + Buff = 合计），
     暴击、倍率、减伤、掉落与结算用的是同一套公式。这里只做展示。 */
  const STAT_NAMES = [['str', '力量'], ['con', '体质'], ['int', '智力'], ['per', '感知']];
  const fmtInt = n => String(Math.round(Number(n) || 0));
  const fmtBonus = n => (Number(n) > 0 ? '+' + fmtInt(n) : fmtInt(n));

  A.statDetail = function (u) {
    const sc = HV.statsComputed(u);
    return STAT_NAMES.map(([key, name]) => ({
      key, name,
      base: sc.baseStat[key], gear: sc.gearBonus[key], klass: sc.classBonus[key],
      level: sc.levelBonus[key], buff: sc.buff[key], total: sc[key],
    }));
  };

  // 悬停提示：列出已穿戴的装备里，对这项属性有加成的装备（幻化不计入）
  function gearSourceText (u, stat) {
    const eq = u.items.gear.equipped || {};
    const parts = [];
    Object.keys(eq).forEach(slot => {
      const key = eq[slot];
      const g = key && C.gear.flat[key];
      if (g && g[stat]) parts.push(safeText((A.gearItem(key) || {}).text) + ' ' + fmtBonus(g[stat]));
    });
    return parts.length ? parts.join('，') : '没有装备提供这项属性';
  }

  function statDetailHTML (u) {
    const st = u.stats;
    const rows = A.statDetail(u).map(r => `<tr>
        <td>${r.name}</td>
        <td>${fmtInt(r.base)}</td>
        <td title="${A.esc(gearSourceText(u, r.key))}">${fmtBonus(r.gear)}</td>
        <td>${fmtBonus(r.klass)}</td>
        <td>${fmtBonus(r.level)}</td>
        <td>${fmtBonus(r.buff)}</td>
        <td class="tot">${fmtInt(r.total)}</td>
      </tr>`).join('');
    return `<div class="sd-wrap">
      <div class="small mut" style="margin-bottom:6px">属性详情：总数值 = 基础 + 装备 + 职业 + 等级 + 技能Buff</div>
      <div class="sd-scroll"><table class="sd-table">
        <thead><tr><th>属性</th><th>基础</th><th>装备加成</th><th>职业加成</th><th>等级加成</th><th>技能Buff</th><th class="tot-h">总数值</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <div class="small mut" style="margin-top:6px;line-height:1.7">
        等级加成 = 等级 ÷ 2（向下取整，100 级封顶），四项属性都会加。职业加成 = 与当前职业相同的装备，属性再计一次。<br>
        技能Buff 来自技能施放；完美日（当天到期日记全部完成）结算后四项各 +向上取整(等级 ÷ 2)，到下次结算为止。
        潜行 ${fmtInt(st.buffs && st.buffs.stealth)} 层（可抵消一次漏做日记）。
      </div>
    </div>`;
  }

  // 掉落概率：官方 randomDrop 的公式，按任务难度 priority 计算。按新任务计：价值 0、无连击、无清单
  A.dropChance = function (u, priority) {
    const per = HV.statsComputed(u).per;
    let c = Math.min(21.27, 37.5) / 150 + 0.02;   // |价值 0 - 21.27| = 21.27
    c *= priority * (1 + Math.max(0, 80 - 5 * u.stats.lvl) / 100) * (1 + per / 100)
      * (1 + ((u.contributor && u.contributor.level) || 0) / 40)
      * (1 + ((u.achievements && u.achievements.rebirths) || 0) / 20)
      * (1 + ((u.achievements && u.achievements.streak) || 0) / 200);
    return 0.75 * (c / (c + 0.375));              // 官方 diminishingReturns(c, 0.75)
  };

  // 战斗与收益：暴击按力量、经验按智力、金币按感知、减伤按体质，掉落上限按感知与贡献等级
  A.derivedStats = function (u) {
    const sc = HV.statsComputed(u);
    const str = sc.str, int = sc.int, per = sc.per, con = sc.con;
    const mul = (u.purchased && u.purchased.plan && u.purchased.plan.customerId) ? 2 : 1;
    const cap = mul * (5 + Math.floor(per / 25) + ((u.contributor && u.contributor.level) || 0));
    const ld = u.items.lastDrop || {};
    // 与官方 randomDrop 同样的判断：上次掉落是否在「今天」（按设置里的一天起始时间）
    const today = (ld.date && HV.daysSince(ld.date, u.preferences) === 0) ? (ld.count || 0) : 0;
    return {
      critChance: 0.03 * (1 + str / 100),       // 官方 crit(user)：几率 3% × (1 + 力量 ÷ 100)
      critMult: 1.5 + 4 * str / (str + 200),    // 暴击时的倍率（官方 crit 的返回值）
      xpMult: 1 + int * 0.025,                  // 官方 _addPoints：经验 × (1 + 智力 × 2.5%)
      goldMult: 1 + per * 0.02,                 // 官方 _addPoints：金币 × (1 + 感知 × 2%)
      dmgReduce: Math.min(0.9, con / 250),      // 官方 _subtractPoints：体质 ÷ 250，最少承受 10%
      dropEasy: A.dropChance(u, 1),
      dropTrivial: A.dropChance(u, 0.1),
      dropMedium: A.dropChance(u, 1.5),
      dropHard: A.dropChance(u, 2),
      dropToday: today,
      dropCap: cap,
    };
  };

  function derivedRowsHTML (d) {
    const pct = x => (x * 100).toFixed(2) + '%';
    const mul = x => x.toFixed(2) + '×';
    const rows = [
      ['暴击率', pct(d.critChance), '3% × (1 + 力量合计 ÷ 100)，完成任务时判定'],
      ['暴击倍率', mul(d.critMult), '暴击时收益乘以它：1.5 + 4 × 力量 ÷ (力量 + 200)'],
      ['经验倍率', mul(d.xpMult), '1 + 智力合计 × 2.5%（暴击时再乘暴击倍率）'],
      ['金币倍率', mul(d.goldMult), '1 + 感知合计 × 2%（连击另外加成）'],
      ['减伤', pct(d.dmgReduce), '体质合计 ÷ 250，最多 90%；减少漏做日记的扣血'],
      ['掉落概率', pct(d.dropEasy), '简单任务；琐碎 ' + pct(d.dropTrivial) + ' · 中等 ' + pct(d.dropMedium) + ' · 困难 ' + pct(d.dropHard)],
      ['每日掉落上限', d.dropToday + ' / ' + d.dropCap, '今天已掉落 / 上限 = 5 + 感知合计 ÷ 25（取整）+ 贡献等级'],
    ];
    return rows.map(([name, val, desc]) => `<div class="attr">
        <div><b>${name}</b><div class="small mut" style="font-size:11px">${desc}</div></div>
        <b>${val}</b>
      </div>`).join('');
  }

  /* ---------- 属性与技能 ---------- */
  A.renderCharacter = function () {
    const u = A.state.user, st = u.stats;
    const sc = HV.statsComputed(u);
    const tnl = HV.tnl(u.stats.lvl);
    const cls = CLASSES.find(c => c.key === st.class) || CLASSES[0];
    const expPct = Math.min(100, Math.round((st.exp / tnl) * 100));
    const hpPct = Math.min(100, Math.round((st.hp / A.HV.maxHealth) * 100));
    const mpPct = Math.min(100, Math.round((st.mp / sc.maxMP) * 100));

    const attrRows = [
      ['str', '力量', '力量会增加“暴击”的几率，并提高金币、经验值和物品掉落几率。它还有助于对BOSS怪物造成伤害。'],
      ['con', '体质', '体质可降低消极习惯和未完成的日常任务对你造成的伤害。'],
      ['int', '智力', '智力会增加你获得的经验值，在你解锁职业后，智力会决定你可用于职业技能的最大法力上限。每点智力使任务经验 +2.5%。'],
      ['per', '感知', '感知会增加你获得的金币数量，在你解锁市场后，还会增加完成任务时的物品掉落几率。每点感知使任务金币 +2%。'],
    ].map(([k, name, desc]) => `<div class="attr" style="align-items:flex-start">
        <div style="flex:1;min-width:0;padding-right:10px"><b>${name}</b><div class="small mut" style="font-size:11px;line-height:1.5">${desc}</div></div>
        <div class="row" style="flex:0 0 auto"><b>${st[k]}</b>
        ${st.points > 0 && st.lvl >= 10 ? `<button class="btn sm" data-act="alloc" data-stat="${k}">＋</button>` : ''}
        </div>
      </div>`).join('');

    const spells = Object.keys(C.spells[st.class] || {}).map(key => {
      const sp = C.spells[st.class][key];
      const locked = st.lvl < sp.lvl;
      const noMp = st.mp < sp.mana;
      return `<div class="spell ${locked ? 'locked' : ''}">
        <div style="flex:1">
          <div class="row" style="justify-content:space-between"><div class="s-name">${A.esc(safeText(sp.text))}</div><div class="mana">${sp.mana} MP</div></div>
          <div class="s-desc">${A.esc(safeText(sp.notes))}</div>
          <div class="row" style="margin-top:6px;gap:6px">
            <span class="pill">${locked ? sp.lvl + ' 级解锁' : '可施放'}</span>
            <span class="pill">${({ task: '对任务', tasks: '全体任务', party: '队伍', self: '自身', user: '自身' })[sp.target] || '自身'}</span>
            <button class="btn sm" style="margin-left:auto" data-act="cast" data-spell="${key}" ${locked || noMp ? 'disabled' : ''}>施放</button>
          </div>
        </div>
      </div>`;
    }).join('');

    const classCards = CLASSES.map(c => `<button class="btn ${c.key === st.class ? '' : 'line'} sm" data-act="class" data-cls="${c.key}" title="${c.desc}">${c.name}</button>`).join('');

    const eq = u.items.gear.equipped || {};
    const eqRows = SLOTS.map(([k, name]) => {
      const item = eq[k] && A.gearItem(eq[k]);
      return `<div class="slot">
        <div class="slot-ico">${slotIcon(k)}</div>
        <div><div class="small" style="font-weight:600">${name}</div><div class="small mut" style="font-size:11px">${item ? A.esc(safeText(item.text)) : '未装备'}</div></div>
        <button class="btn line sm" data-act="eqslot" data-slot="${k}">更换</button>
      </div>`;
    }).join('');

    return `<div class="card">
      <div class="hero">
        <div class="avatar-box">${A.avatarHTML()}
          <div class="small mut" style="margin-top:6px">${cls.name} · ${st.lvl} 级</div>
        </div>
        <div>
          <div class="spread" style="margin-bottom:10px">
            <div><h3 style="font-size:16px">${A.esc(u.profile.name)}</h3><div class="small mut">${cls.desc}</div></div>
            <div class="row" style="gap:6px">${classCards}</div>
          </div>
          <div class="stat-line"><span class="mut">生命</span><div class="bar"><i style="width:${hpPct}%;background:var(--hp)"></i></div><span>${Math.round(st.hp)}/${A.HV.maxHealth}</span></div>
          <div class="stat-line"><span class="mut">经验</span><div class="bar"><i style="width:${expPct}%;background:var(--exp)"></i></div><span>${Math.round(st.exp)}/${tnl}</span></div>
          <div class="stat-line"><span class="mut">法力</span><div class="bar"><i style="width:${mpPct}%;background:var(--mp)"></i></div><span>${Math.round(st.mp)}/${sc.maxMP}</span></div>
          <div class="grid3" style="margin-top:10px">
            <div class="attr"><div><b>金币</b></div><b style="color:var(--gp)">${A.gp()}</b></div>
            <div class="attr"><div><b>宝石</b></div><b style="color:var(--gem)">${A.gems()}</b></div>
            <div class="attr"><div><b>属性点</b></div><b>${st.points || 0}</b></div>
          </div>
          ${statDetailHTML(u)}
        </div>
      </div>
    </div>
    <div class="grid2">
      <div class="card"><div class="section-title">属性</div>${attrRows}
        <div class="small mut" style="margin-top:8px">每升 1 级获得 1 点属性点。${st.lvl < 10 ? '10 级解锁职业系统后即可分配。' : (st.points > 0 ? '有 ' + st.points + ' 点待分配。' : '')}</div>
      </div>
      <div class="card"><div class="section-title">职业技能</div>${spells || '<div class="empty">该职业暂无技能</div>'}</div>
    </div>
    <div class="card"><div class="section-title">战斗与收益</div>
      <div class="small mut" style="margin-bottom:8px">以下数值按当前属性实时计算，与结算用的是同一套公式。</div>
      ${derivedRowsHTML(A.derivedStats(u))}
    </div>
    <div class="card"><div class="section-title">当前装备</div>${eqRows}</div>
    ${A.appearancePanel()}`;
  };

  function safeText (v) {
    try { return typeof v === 'function' ? v() : String(v == null ? '' : v); } catch (e) { return ''; }
  }
  A.safeText = safeText;

  function slotIcon (k) {
    const eq = A.state.user.items.gear.equipped || {};
    const key = eq[k];
    const img = key && A.img('shop_' + key, 'slot-img');
    return img || `<span class="slot-empty"></span>`;
  }

  A.allocateStat = function (stat) {
    const u = A.state.user;
    try { HV.ops.allocate(u, { query: { stat } }); } catch (e) { A.toast(e.message, 'bad'); return; }
    A.save(); A.render(); A.sound('buy');
  };

  /* 转职：官方规则是「清空法力 + 卸下不符合新职业的装备」，本版本加一点金币惩罚。
     惩罚内容会写在确认框里，玩家点确认前就能看到。 */
  const CLASS_CHANGE_GP_PENALTY = 0.1;   // 扣当前金币的 10%
  A.changeClass = function (cls) {
    const u = A.state.user;
    const target = CLASSES.find(c => c.key === cls) || {};
    if (u.stats.class === cls) { A.toast('你现在就是' + (target.name || '这个职业') + '，无需转职'); return; }

    // 计算惩罚明细，让玩家在确认前看到
    const gpLoss = Math.floor(A.gp() * CLASS_CHANGE_GP_PENALTY);
    const mpLoss = Math.round(u.stats.mp);
    const unequip = [];   // 转职后会被卸下的装备
    const eq = u.items.gear.equipped || {};
    Object.keys(eq).forEach(slot => {
      const key = eq[slot];
      const it = A.gearItem(key);
      if (!it) return;
      const klass = it.klass;
      const isClassGear = ['warrior', 'rogue', 'healer', 'wizard'].includes(klass);
      if (isClassGear && klass !== cls) unequip.push(key);
    });

    A.openModal('转职为「' + A.esc(target.name || cls) + '」', `
      <div class="small" style="line-height:1.9">
        <p>转职会带来以下代价，请确认后继续：</p>
        <ul style="margin:6px 0 6px 18px;padding:0">
          <li>法力清空：<b style="color:var(--bad)">−${mpLoss} MP</b>（转职后无法力）</li>
          <li>金币损失：<b style="color:var(--bad)">−${gpLoss} 金币</b>（当前金币的 10%）</li>
          <li>卸下不符合新职业的装备：<b>${unequip.length ? unequip.length + ' 件' : '无'}</b>${unequip.length ? '（' + unequip.map(k => A.esc(gearName(k))).join('、') + '）' : ''}</li>
          <li class="mut">保留：等级、经验、已分配的属性点、所有宠物与坐骑、成就、背包中的装备（只是不能穿戴其他职业的）</li>
        </ul>
      </div>
      <div class="row" style="justify-content:flex-end;margin-top:14px">
        <button class="btn ghost" data-act="closemodal">取消</button>
        <button class="btn" data-act="do-class" data-cls="${cls}">确认转职</button>
      </div>`);
  };

  A.doChangeClass = function (cls) {
    const u = A.state.user;
    if (!['warrior', 'rogue', 'healer', 'wizard'].includes(cls)) return;

    // 1) 清空法力
    u.stats.mp = 0;
    // 2) 金币惩罚
    const gpLoss = Math.floor(A.gp() * CLASS_CHANGE_GP_PENALTY);
    u.stats.gp = Math.max(0, u.stats.gp - gpLoss);
    // 3) 卸下不符合新职业的装备（背包里的装备保留，只是脱下）
    const eq = u.items.gear.equipped || {};
    let unequipped = 0;
    Object.keys(eq).forEach(slot => {
      const key = eq[slot];
      const it = A.gearItem(key);
      if (!it) return;
      const klass = it.klass;
      const isClassGear = ['warrior', 'rogue', 'healer', 'wizard'].includes(klass);
      if (isClassGear && klass !== cls) {
        eq[slot] = slot + '_base_0';   // 回到该槽位的基础外观
        unequipped++;
      }
    });
    // 4) 清掉增益（官方转职会重置临时增益）
    if (u.stats.buffs) {
      ['str', 'int', 'con', 'per'].forEach(k => { u.stats.buffs[k] = 0; });
      u.stats.buffs.stealth = 0;
      u.stats.buffs.streaks = false;
    }

    u.stats.class = cls;
    u.flags.classSelected = true;
    // 官方转职会授予该职业的起始武器（盗贼还有起始副手），之后 1 级武器才能买：没有这一步，1 级武器会提示「需要先拥有上一档装备」
    u.items.gear.owned = u.items.gear.owned || {};
    u.items.gear.owned[`weapon_${cls}_0`] = true;
    if (cls === 'rogue') u.items.gear.owned.shield_rogue_0 = true;
    A.closeModal();
    A.save(); A.render(); A.checkAchievements();
    A.toast('已转职为「' + ((CLASSES.find(c => c.key === cls) || {}).name || cls) + '」' +
      (unequipped ? '，卸下 ' + unequipped + ' 件装备' : '') + '，法力已清空', 'ok', 5000);
    if (A.log) A.log.info('角色', '转职', { to: cls, gpLoss, unequipped, mp: 0 });
  };

  /* 施法升级提示：官方 sp.cast 内部已调 updateStats 完成升级，但不经过 afterScore 的自定义提示，
     所以按施法前后的等级差补上同样的 toast/音效/日志/成就标记。放在模块内部，不进埋点。 */
  function spellLevelUpNotice (beforeLvl) {
    const u = A.state.user;
    if (!u.stats || u.stats.lvl <= beforeLvl) return;
    A.sound('level');
    if (A.log) A.log.info('角色', '升级', {
      from: beforeLvl, to: u.stats.lvl, points: u.stats.points,
      exp: Math.round(u.stats.exp), via: '技能',
    });
    A.toast('升级！现在是 ' + u.stats.lvl + ' 级，获得 1 点属性点', 'gold', 4000);
    u.achievements.level = u.stats.lvl;
  }

  /* ---------- 技能施放参数适配 ----------
     官方 cast 的第二参数形状随 target 而变，且一部分技能由 Habitica 服务端做批量数据库更新。
     离线版没有服务端也没有队友，这里把参数适配成官方期望的形状，再把结果落到自己身上：
       · task           → 任务对象（A.castOnTask 传入）
       · tasks          → A.state.tasks（灼热光芒给所有非奖励任务加价值）
       · party + bulk   → { query, update }；施放后把 update.$inc 累加到自己的字段
       · party 非 bulk  → [u]（单人队，祝福只作用于自己）
       · self           → u
     mpheal 原本给队伍里「非 wizard」成员回蓝（query 过滤），单人版没有队友，
     统一把回蓝落到自己身上，否则只会白扣法力。 */
  const SPELL_REQ = { language: 'zh' };
  function spellCastArg (sp, u) {
    if (sp.target === 'tasks') return A.state.tasks;
    if (sp.target === 'party') return sp.bulk ? { query: {}, update: null } : [u];
    return u;
  }
  function applyBulkUpdate (u, update) {
    const inc = update && update.$inc;
    if (!inc) return;
    Object.keys(inc).forEach(path => {
      const parts = String(path).split('.');
      let o = u;
      for (let i = 0; i < parts.length - 1; i++) {
        if (!o[parts[i]] || typeof o[parts[i]] !== 'object') o[parts[i]] = {};
        o = o[parts[i]];
      }
      const k = parts[parts.length - 1];
      o[k] = (Number(o[k]) || 0) + Number(inc[path]);
    });
  }
  function runCast (sp, u, arg) {
    // 官方 stealthBuffsToAdd 读 user.tasksOrder.dailys；离线版没有该字段，
    // 施放期间临时挂上、结束后删除，避免把假结构写进存档。
    const needsOrder = sp === C.spells.rogue.stealth;
    const hadOrder = Object.prototype.hasOwnProperty.call(u, 'tasksOrder');
    if (needsOrder && !hadOrder) u.tasksOrder = { dailys: A.state.tasks.filter(t => t.type === 'daily') };
    try { sp.cast(u, arg, SPELL_REQ); }
    finally { if (needsOrder && !hadOrder) delete u.tasksOrder; }
    if (sp.bulk) applyBulkUpdate(u, arg && arg.update);
  }

  A.castSpell = function (key) {
    const u = A.state.user;
    const sp = C.spells[u.stats.class][key];
    if (!sp) return;
    if (u.stats.lvl < sp.lvl) { A.toast('等级不足', 'bad'); return; }
    if (u.stats.mp < sp.mana) { A.toast('法力不足', 'bad'); return; }

    const doCast = () => {
      const mpBefore = u.stats.mp;
      const lvlBefore = u.stats.lvl;
      try { runCast(sp, u, spellCastArg(sp, u)); } catch (e) { A.toast(e.message || '施放失败', 'bad'); return; }
      // 扣法力（官方是在 cast 内部扣，这里兜底确保不会白嫖）
      if (u.stats.mp === mpBefore && sp.mana > 0) u.stats.mp = Math.max(0, u.stats.mp - sp.mana);
      // 注意：不要用任务对象去调 afterScore，那会让掉落/连击逻辑吃到假数据。
      // 技能只需要结算升级与成就。
      try {
        HV.fns.updateStats(u, { hp: u.stats.hp, gp: u.stats.gp, exp: u.stats.exp });
      } catch (e) { if (A.log) A.log.warn('技能', '更新属性失败', { message: e && e.message }); }
      spellLevelUpNotice(lvlBefore);
      A.save(); A.checkAchievements(); A.render();
      A.sound('up');
      A.toast('施放「' + safeText(sp.text) + '」，法力 −' + sp.mana);
      A.questAfterSpell();
    };

    if (sp.target === 'task') {
      const list = A.state.tasks.filter(t => t.type !== 'reward');
      if (!list.length) { A.toast('还没有可以对它施放的任务', 'bad'); return; }
      A.openModal('选择目标任务', `<div style="max-height:50vh;overflow:auto">
        ${list.map(t => `<div class="row" style="justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line)">
          <span>${A.esc(t.text)}</span>
          <button class="btn sm" data-act="casttarget" data-spell="${key}" data-id="${t.id}">选择</button></div>`).join('')}
      </div>`);
      return;
    }
    doCast();
  };

  A.castOnTask = function (key, taskId) {
    const u = A.state.user;
    const sp = C.spells[u.stats.class][key];
    const t = A.state.tasks.find(x => x.id === taskId);
    if (!sp || !t) return;
    if (u.stats.mp < sp.mana) { A.toast('法力不足', 'bad'); return; }
    const mpBefore = u.stats.mp;
    const lvlBefore = u.stats.lvl;
    try { runCast(sp, u, t); } catch (e) { A.toast(e.message || '施放失败', 'bad'); return; }
    if (u.stats.mp === mpBefore && sp.mana > 0) u.stats.mp = Math.max(0, u.stats.mp - sp.mana);
    // 火球/背刺的 cast 内部已升级，这里补上与打分一致的升级提示；不升级时 helper 直接返回
    spellLevelUpNotice(lvlBefore);
    A.closeModal(); A.save(); A.render(); A.sound('up');
    A.toast('对「' + A.esc(t.text) + '」施放「' + safeText(sp.text) + '」，法力 −' + sp.mana);
    // 野蛮碾压等技能会直接给副本首领加伤害：血量归零时立即通关，不必再去打分
    A.questAfterSpell();
  };

  /* ---------- 装备 ---------- */
  // 幻化的 *_base_0 表示“没有幻化”，应回退显示装备；装备同理
  function isBaseKey (k) { return !k || /_base_0$/.test(String(k)); }
  function validCostume (slot) {
    const c = (A.state.user.items.gear.costume || {})[slot];
    return isBaseKey(c) ? null : c;
  }
  function gearName (k) { const it = k && !isBaseKey(k) && A.gearItem(k); return it ? safeText(it.text) : ''; }

  A.renderEquipmentPicker = function (slot) {
    const u = A.state.user;
    const cls = u.stats.class;
    // 只能装备：本职业装备、无职业装备、special 类。其他职业的装备不再出现在列表里。
    const usable = k => {
      const it = A.gearItem(k);
      if (!it || it.type !== slot) return false;
      const klass = it.klass;
      if (!klass) return true;
      if (klass === 'special' || klass === 'armoire') return true;
      return klass === cls;
    };
    const owned = Object.keys(u.items.gear.owned || {}).filter(usable);
    const blocked = Object.keys(u.items.gear.owned || {}).filter(k => {
      const it = A.gearItem(k);
      return it && it.type === slot && !usable(k);
    });
    const eq = isBaseKey(u.items.gear.equipped[slot]) ? null : u.items.gear.equipped[slot];
    const cos = validCostume(slot);
    const status = cos
      ? '幻化中：<b>' + A.esc(gearName(cos)) + '</b>（头像显示幻化外观，属性仍来自装备）'
      : '未幻化：头像显示你的装备' + (eq ? '「' + A.esc(gearName(eq)) + '」' : '（这一格还没有装备）') + '。';
    A.openModal('选择' + (SLOTS.find(s => s[0] === slot) || [, '装备'])[1], `<div style="max-height:56vh;overflow:auto">
      <div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)">
        <span class="mut small">当前装备</span>
        <span>${eq ? A.esc(gearName(eq)) : '空'}</span>
      </div>
      <div class="small" style="padding:8px 0;border-bottom:1px solid var(--line);line-height:1.7">
        ${status}
        <div class="mut" style="font-size:11.5px">幻化只改变外观，不影响属性。再点同一件「取消幻化」即可恢复显示装备。</div>
      </div>
      ${owned.length ? owned.map(k => {
        const it = A.gearItem(k);
        const stats = ['str', 'int', 'con', 'per'].filter(s => it[s]).map(s => ({ str: '力', int: '智', con: '体', per: '感' }[s] + '+' + it[s])).join(' ');
        const tag = k === eq ? '· 已装备' : (k === cos ? '· 幻化中' : '');
        const costumeBtn = k === cos
          ? `<button class="btn sm" data-act="equip" data-key="${k}" data-type="costume">取消幻化</button>`
          : `<button class="btn line sm" data-act="equip" data-key="${k}" data-type="costume">幻化</button>`;
        return `<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)">
          <div><div style="font-size:13px">${A.esc(safeText(it.text))}</div><div class="small mut">${stats || '无属性'} ${tag}</div></div>
          <div class="row" style="gap:5px">
            <button class="btn sm ${k === eq ? 'ghost' : ''}" data-act="equip" data-key="${k}" data-type="equipped">${k === eq ? '已装备' : '装备'}</button>
            ${costumeBtn}
          </div></div>`;
      }).join('') : '<div class="empty">这一格还没有任何装备，去商店看看。</div>'}
      ${blocked.length ? `<div class="small mut" style="margin-top:10px;padding-top:8px;border-top:1px solid var(--line)">
        另有 ${blocked.length} 件是其他职业的装备，当前不能穿戴：${blocked.slice(0, 6).map(k => A.esc(gearName(k))).join('、')}${blocked.length > 6 ? ' 等' : ''}
      </div>` : ''}
    </div>`);
  };

  A.equipItem = function (key, type) {
    const u = A.state.user;
    if (type === 'costume') { A.costumeItem(key); return; }
    const it = A.gearItem(key) || {};
    const klass = it.klass;
    const isClassGear = ['warrior', 'rogue', 'healer', 'wizard'].includes(klass);
    // 兜底：任何入口都不能穿上其他职业的装备（幻化除外，幻化只是外观）
    if (isClassGear && klass !== u.stats.class) {
      A.toast('这是「' + (CLASSES.find(c => c.key === klass) || {}).name + '」的装备，你的职业用不了', 'bad');
      return;
    }
    const slot = it.type;
    const before = slot ? u.items.gear.equipped[slot] : null;
    try { HV.ops.equip(u, { params: { type: type || 'equipped', key } }); } catch (e) { A.toast(e.message, 'bad'); return; }
    const after = slot ? u.items.gear.equipped[slot] : null;
    if (slot) {
      // 原版语义：再点已装备的那件是卸下，所以要按结果判断“穿上”还是“卸下”
      const on = after === key;
      const name = gearName(key);
      if (A.log) A.log.info('装备', (on ? '穿上「' : '卸下「') + name + '」', { key, slot, before: isBaseKey(before) ? null : before, after: isBaseKey(after) ? null : after });
      if (!on) A.toast('已卸下「' + name + '」，这一格恢复为空', 'ok');
    }
    A.closeModal(); A.save(); A.render(); A.sound('buy');
  };

  /* 幻化：只改变头像外观；同一件再点一次即取消（恢复显示装备）；与当前装备相同时不改变任何东西，并说明原因 */
  A.costumeItem = function (key) {
    const u = A.state.user;
    const gear = u.items.gear;
    const it = A.gearItem(key);
    if (!it || !gear.owned[key]) {
      A.toast('还没有这件装备', 'bad');
      if (A.log) A.log.warn('装备', '幻化失败：没有这件装备', { key });
      return;
    }
    const slot = it.type;
    const eq = isBaseKey(gear.equipped[slot]) ? null : gear.equipped[slot];
    const costumeBefore = gear.costume[slot] || null;
    const name = gearName(key);
    const cur = validCostume(slot);
    let msg, kind = 'ok';
    if (cur === key) {
      // 再点同一件：取消幻化，头像恢复显示装备
      delete gear.costume[slot];
      msg = '已取消幻化「' + name + '」，头像恢复显示' + (eq ? '装备「' + gearName(eq) + '」' : '（这一格没有装备）');
    } else if (eq === key) {
      // 幻化成“当前装备”本身：外观就是它。若之前幻化的是别的件，清掉幻化即可让头像显示装备
      if (cur) {
        delete gear.costume[slot];
        msg = '已取消幻化「' + gearName(cur) + '」，头像恢复显示装备「' + name + '」';
      } else {
        msg = '「' + name + '」就是你当前的装备，头像本来就显示它，无需幻化。';
        kind = 'gold';
      }
    } else {
      if (isBaseKey(gear.costume[slot])) delete gear.costume[slot];
      gear.costume[slot] = key;
      msg = '已幻化：头像上这一格改为显示「' + name + '」（只改外观，属性不变）';
    }
    if (A.log) A.log.info('装备', msg, { key, slot, equipped: eq, costumeBefore, costumeAfter: validCostume(slot) });
    A.save(); A.render();
    A.renderEquipmentPicker(slot);
    A.toast(msg, kind, 4200);
  };

  /* ---------- 背包 ---------- */
  A.renderInventory = function () {
    const tab = A.state.ui.invTab;
    const tabs = [['items', '物品'], ['equipment', '装备'], ['stable', '马厩']];
    let body = '';
    if (tab === 'items') body = itemsTab();
    else if (tab === 'equipment') body = equipmentTab();
    else body = stableTab();
    return `<div class="card">
      <div class="tabs">${tabs.map(t => `<button data-act="invtab" data-tab="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div>
      ${body}
      ${tab === 'items' && A.renderRedeemedGoods ? A.renderRedeemedGoods() : ''}
    </div>`;
  };

  function itemsTab () {
    const u = A.state.user;
    // 最后一项是卖出时用的背包键（与商店的键一致）
    const groups = [
      ['蛋', Object.entries(u.items.eggs), k => C.eggs[k] && safeText(C.eggs[k].text), 'egg', 'eggs'],
      ['孵化药水', Object.entries(u.items.hatchingPotions), k => C.hatchingPotions[k] && safeText(C.hatchingPotions[k].text), 'potion', 'hatchingPotions'],
      ['食物', Object.entries(u.items.food), k => C.food[k] && safeText(C.food[k].text), 'food', 'food'],
      ['副本卷轴', Object.entries(u.items.quests), k => C.quests[k] && safeText(C.quests[k].text), 'quest', 'quests'],
    ];
    const blocks = groups.map(([title, list, namer, kind, sellType]) => {
      const items = list.filter(([, n]) => n > 0);
      if (!items.length) return '';
      return `<div class="section-title" style="margin-top:14px">${title}</div>
        <div class="items">${items.map(([k, n]) => `<div class="item">
          <div class="ct">×${n}</div>
          <div style="display:grid;place-items:center;height:44px">${itemArt(kind, k)}</div>
          <div class="nm">${A.esc(namer(k) || k)}</div>
          <button class="btn line sm" data-act="sellitem" data-type="${sellType}" data-key="${k}" title="卖出一个，换取金币">卖出 ${A.sellPrice(sellType, k)} 金币</button>
        </div>`).join('')}</div>`;
    }).filter(Boolean).join('');
    return blocks || '<div class="empty">背包是空的。完成任务会有掉落，也可以去商店购买。</div>';
  }

  function equipmentTab () {
    const u = A.state.user;
    const eq = u.items.gear.equipped || {};
    const cos = u.items.gear.costume || {};
    return `<div class="small mut" style="margin-bottom:6px">装备影响属性；幻化只改变外观，不影响数值。</div>
      ${SLOTS.map(([k, name]) => {
        const it = eq[k] && A.gearItem(eq[k]);
        const ci = !isBaseKey(cos[k]) && A.gearItem(cos[k]);
        return `<div class="slot">
          <div class="slot-ico">${slotIcon(k)}</div>
          <div><div style="font-size:12.5px;font-weight:600">${it ? A.esc(safeText(it.text)) : '未装备'}</div>
            <div class="small mut" style="font-size:11px">${name}${ci ? ' · 幻化中：' + A.esc(safeText(ci.text)) : ''}</div></div>
          <button class="btn line sm" data-act="eqslot" data-slot="${k}">更换</button>
        </div>`;
      }).join('')}`;
  }

  /* 坐骑图：优先用宠物立绘（与原版一致），缺图时回退到坐骑本体图，两者都没有才用占位图标 */
  function mountSVG (key, size) {
    const sz = size || 46;
    const img = A.img('Pet-' + key, 'pet-img') || A.img('Mount_Body_' + key, 'pet-img');
    return `<span class="pet-slot" style="width:${sz}px;height:${sz}px">${img || A.icon('star-badge', 'mini-ico')}</span>`;
  }

  /* 宠物偏好（坐骑卡片的悬浮提示）。规则与官方 feed 一致：
     食物的 target 等于宠物药水 → 每次 +5 成长，否则 +2；高级宠物任何食物都是 +5；特殊、怪异宠物不能喂食。 */
  function preferenceHTML (key) {
    const info = (C.petInfo || {})[key] || {};
    if (info.type === 'special' || info.type === 'wacky') {
      return '<b>偏好</b><br>这只宠物不能喂食，没有偏好。';
    }
    if (info.type === 'premium') {
      return '<b>偏好</b><br>高级宠物：喂任何食物都是 +5 成长。';
    }
    const potion = String(key).slice(String(key).lastIndexOf('-') + 1);
    const foods = Object.keys(C.food || {}).filter(k => ((C.food[k] || {}).target) === potion);
    const names = foods.map(k => A.esc(A.foodName(k))).join('、') || '（没有）';
    return `<b>偏好食物</b><br>${names}<br><span style="opacity:.85">喂偏好食物 +5 成长，其他食物 +2</span>`;
  }

  /* 特殊（活动 / 订阅）与怪异宠物不能喂食、也不能进化为坐骑，官方同样如此。
     这类宠物只用 pets[key] = 5 表示「已拥有」，喂食必然失败，因此不提供入口。 */
  A.isUnfeedablePet = function (key) {
    const info = (C.petInfo || {})[key] || {};
    return info.type === 'special' || info.type === 'wacky';
  };

  function stableTab () {
    const u = A.state.user;
    const pets = Object.entries(u.items.pets || {}).filter(([, v]) => v > 0);
    const mounts = Object.entries(u.items.mounts || {}).filter(([, v]) => v);
    const eggCount = Object.values(u.items.eggs || {}).reduce((a, b) => a + b, 0);
    const potCount = Object.values(u.items.hatchingPotions || {}).reduce((a, b) => a + b, 0);

    const petCards = pets.map(([key, v]) => {
      // 名字统一走 App.petDisplayName（副本宠物用官方文案，其余按蛋名+药水色，缺词条时用补充表）
      const name = A.petLabel(key, 'pet');
      const fixed = A.isUnfeedablePet(key);
      // 特殊/怪异宠物成长恒为 5（已拥有标记），不显示成长值、喂食与骑乘入口
      return `<div class="item" title="${fixed ? '特殊宠物：不可喂食' : '喂食可以让宠物成长为坐骑'}">
        <div style="display:grid;place-items:center;height:46px">${A.petSVG(key, 44)}</div>
        <div class="nm">${A.esc(name)}</div>
        <div class="price">${fixed ? '特殊宠物' : (v >= 50 ? '可进化' : '成长 ' + v + '/50')}</div>
        ${fixed ? '' : `<button class="btn sm" data-act="feedpet" data-pet="${key}">喂食</button>`}
        <button class="btn line sm" style="margin-top:4px" data-act="setpet" data-pet="${key}">${u.items.currentPet === key ? '收回' : '出战'}</button>
        ${fixed ? '' : `<button class="btn ghost sm" style="margin-top:4px" data-act="mountpet" data-pet="${key}" ${v < 50 ? 'disabled' : ''}>${v >= 50 ? '骑乘' : '未成长'}</button>`}
      </div>`;
    }).join('');

    const mountCards = mounts.map(([key]) => {
      const name = A.petLabel(key, 'mount');
      return `<div class="item tip-host"><div style="display:grid;place-items:center;height:56px">${mountSVG(key, 52)}</div>
        <div class="nm">${A.esc(name)}</div><div class="price">坐骑</div>
        <div class="tip-pop">${preferenceHTML(key)}</div>
        <button class="btn line sm" style="margin-top:4px" data-act="setmount" data-pet="${key}">${u.items.currentMount === key ? '下坐骑' : '骑乘'}</button></div>`;
    }).join('');

    return `<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">
        <button class="btn" data-act="hatchmodal" ${eggCount && potCount ? '' : 'disabled'}>孵化宠物（蛋 ${eggCount} / 药水 ${potCount}）</button>
        <span class="small mut">宠物喂满 50 点食物后可以进化为坐骑</span>
      </div>
      <div class="section-title">宠物 ${pets.length}</div>
      ${petCards ? `<div class="items">${petCards}</div>` : '<div class="empty">还没有宠物。用蛋加孵化药水可以孵出一只。</div>'}
      <div class="section-title" style="margin-top:16px">坐骑 ${mounts.length}</div>
      ${mountCards ? `<div class="items">${mountCards}</div>` : '<div class="empty">还没有坐骑。</div>'}`;
  }

  /* 物品图：全部取自原版官方素材 */
  function itemArt (kind, key) {
    const map = {
      egg: 'Pet_Egg_' + key,
      potion: 'Pet_HatchingPotion_' + key,
      food: 'Pet_Food_' + key,
      quest: 'inventory_quest_scroll_' + key,
    };
    return A.img(map[kind], 'item-art') || A.icon('gold', 'mini-ico');
  }

  A.openHatchModal = function () {
    const u = A.state.user;
    const eggs = Object.entries(u.items.eggs || {}).filter(([, n]) => n > 0);
    const pots = Object.entries(u.items.hatchingPotions || {}).filter(([, n]) => n > 0);
    A.openModal('孵化宠物', `
      <div class="field"><label>选择蛋</label><div class="seg" id="h-eggs">
        ${eggs.map(([k, n]) => `<button data-egg="${k}">${A.esc(C.eggs[k] ? safeText(C.eggs[k].text) : k)} (${n})</button>`).join('')}
      </div></div>
      <div class="field"><label>选择孵化药水</label><div class="seg" id="h-pots">
        ${pots.map(([k, n]) => `<button data-pot="${k}">${A.esc(C.hatchingPotions[k] ? safeText(C.hatchingPotions[k].text) : k)} (${n})</button>`).join('')}
      </div></div>
      <div id="h-preview" class="small mut" style="margin:6px 0 12px">选好蛋和药水后点开始孵化</div>
      <div class="row" style="justify-content:flex-end;gap:8px">
        <button class="btn ghost" data-act="closemodal">取消</button>
        <button class="btn" data-act="dohatch">开始孵化</button>
      </div>`);
    const m = document.querySelector('.modal');
    let egg = null, pot = null;
    m.querySelectorAll('[data-egg]').forEach(b => b.onclick = () => {
      egg = b.dataset.egg; m.querySelectorAll('[data-egg]').forEach(x => x.classList.remove('on')); b.classList.add('on'); preview();
    });
    m.querySelectorAll('[data-pot]').forEach(b => b.onclick = () => {
      pot = b.dataset.pot; m.querySelectorAll('[data-pot]').forEach(x => x.classList.remove('on')); b.classList.add('on'); preview();
    });
    function preview () {
      if (egg && pot) m.querySelector('#h-preview').innerHTML = `<div class="row">${A.petArtByKey(egg + '-' + pot, 40)}<span>将孵出：${A.esc(safeText(C.eggs[egg].text))}（${A.esc(safeText(C.hatchingPotions[pot].text))}）</span></div>`;
    }
    A._hatchSel = () => ({ egg, pot });
  };

  A.doHatch = function () {
    const sel = A._hatchSel && A._hatchSel();
    if (!sel || !sel.egg || !sel.pot) { A.toast('请选择蛋和药水', 'bad'); return; }
    try { HV.ops.hatch(A.state.user, { params: { egg: sel.egg, hatchingPotion: sel.pot } }); } catch (e) { A.toast(e.message, 'bad'); return; }
    // 图鉴点亮奖励挂在 checkAchievements() 末尾，孵化出新宠物必须走一次，否则要等打开图鉴页才补发 +1 宝石
    A.closeModal(); A.save(); A.checkAchievements(); A.render(); A.sound('drop');
    A.toast('孵化成功！', 'ok');
  };

  /* 喂食实际增量：原版规则是「食物 target 与宠物药水一致 → +5，否则 +2」，
     马鞍（Saddle）直接进化。这里集中算一次，界面文案与实际加值保持一致。 */
  function feedGain (petKey, foodKey) {
    const pet = (C.petInfo || {})[petKey] || {};
    const food = (C.food || {})[foodKey] || {};
    if (foodKey === 'Saddle') return { gain: 0, evolve: true };
    const isFav = food.target && pet.potion && food.target === pet.potion;
    const isPremiumPet = pet.type === 'premium';
    return { gain: (isFav || isPremiumPet) ? 5 : 2, evolve: false };
  }
  A.feedGain = feedGain;

  A.openFeedModal = function (pet) {
    const u = A.state.user;
    if (A.isUnfeedablePet(pet)) { A.toast('特殊宠物不能喂食', 'bad'); return; }
    const foods = Object.entries(u.items.food || {}).filter(([, n]) => n > 0);
    if (!foods.length) { A.toast('没有食物，去商店买一些', 'bad'); return; }
    // 逐项标注实际加值，不再统一写 5
    const rows = foods.map(([k, n]) => {
      const g = feedGain(pet, k);
      const tag = g.evolve ? '直接进化' : ('+' + g.gain);
      return `<button data-food="${k}">${A.esc(C.food[k] ? safeText(C.food[k].text) : k)} (${n}) · ${tag}</button>`;
    }).join('');
    A.openModal('喂食', `<div class="small mut" style="margin-bottom:8px">
        宠物偏好的食物 <b>+5</b> 成长，普通食物 <b>+2</b>，马鞍直接进化为坐骑。满 50 点可骑乘。
      </div>
      <div class="seg">${rows}</div>
      <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-act="closemodal">取消</button></div>`);
    const m = document.querySelector('.modal');
    m.querySelectorAll('[data-food]').forEach(b => b.onclick = () => {
      const foodKey = b.dataset.food;
      const g = feedGain(pet, foodKey);
      const before = u.items.pets[pet] || 0;
      try { HV.ops.feed(u, { params: { pet, food: foodKey }, query: {} }); } catch (e) { A.toast(e.message, 'bad'); return; }
      const after = u.items.pets[pet] || 0;
      // 喂食可能用马鞍直接进化出坐骑，同样要当场结算图鉴点亮奖励（幂等，重复点不会多发）
      A.closeModal(); A.save(); A.checkAchievements(); A.render(); A.sound('buy');
      const evolved = !!u.items.mounts[pet];
      if (evolved) {
        // 进化后宠物成长值会写成 -1（已转为坐骑），不能直接展示「10 → -1」
        A.toast('喂食成功：' + A.petDisplayName(pet) + ' 已进化为坐骑，可以骑乘了！', 'gold', 4200);
      } else if (after >= 50) {
        A.toast('喂食成功：' + before + ' → ' + after + '，已可进化！', 'gold', 4200);
      } else {
        A.toast('喂食成功：' + before + ' → ' + after + '（+' + Math.max(0, after - before) + '）', 'ok');
      }
    });
  };

  A.mountPet = function (pet) {
    const u = A.state.user;
    if ((u.items.pets[pet] || 0) < 50) { A.toast('还没长大，先喂食到 50', 'bad'); return; }
    u.items.mounts = u.items.mounts || {};
    u.items.mounts[pet] = true;
    u.items.pets[pet] = -1;
    // 进化后宠物形象已不存在，出战位置必须清空，否则头像会继续渲染 Pet-<key> 且无法收回
    if (u.items.currentPet === pet) u.items.currentPet = '';
    // 宠物进化为坐骑后图鉴条目仍算点亮（pets[key] !== null），这里补一次奖励结算，避免延迟到打开图鉴页
    A.save(); A.checkAchievements(); A.render(); A.sound('done');
    A.toast('获得坐骑！', 'gold');
  };

  /* ---------- 事件 ---------- */
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'alloc') A.allocateStat(el.dataset.stat);
    else if (act === 'class') A.changeClass(el.dataset.cls);
    else if (act === 'do-class') A.doChangeClass(el.dataset.cls);
    else if (act === 'cast') A.castSpell(el.dataset.spell);
    else if (act === 'casttarget') A.castOnTask(el.dataset.spell, el.dataset.id);
    else if (act === 'eqslot') A.renderEquipmentPicker(el.dataset.slot);
    else if (act === 'equip') A.equipItem(el.dataset.key, el.dataset.type);
    else if (act === 'invtab') { A.state.ui.invTab = el.dataset.tab; A.save(); A.render(); }
    else if (act === 'hatchmodal') A.openHatchModal();
    else if (act === 'dohatch') A.doHatch();
    else if (act === 'feedpet') A.openFeedModal(el.dataset.pet);
    else if (act === 'mountpet') A.mountPet(el.dataset.pet);
  });
})();
