/* ================= 副本与首领 ================= */
(function () {
  const A = window.App;
  const C = A.C;
  const HV = A.HV;

  function quest () {
    const q = A.state.user.party.quest || {};
    return q.key ? { key: q.key, data: C.quests[q.key], prog: q.progress || { up: 0, down: 0, collectedItems: 0 } } : null;
  }

  A.currentQuest = quest;
  // 可购买副本有 100 多个，一次全部铺开会很卡，分批显示（每次 +30）
  let questShown = 30;
  const QUEST_STEP = 30;

  A.renderQuests = function () {
    const q = quest();
    const owned = Object.entries(A.state.user.items.quests || {}).filter(([, n]) => n > 0);
    const done = A.state.user.achievements.quests || {};

    const active = q ? bossPanel(q) : `<div class="card"><div class="section-title">当前没有进行中的副本</div>
      <div class="small mut">副本是全队共享的挑战。单人模式下，你完成的每个任务都会对首领造成伤害；漏做日记会让首领反击。从下方选择一个卷轴开始。</div></div>`;

    const scrollCards = owned.length ? `<div class="items">${owned.map(([key, n]) => {
      const d = C.quests[key] || {};
      return `<div class="item">
        <div class="ct">×${n}</div>
        <div style="display:grid;place-items:center;height:44px">${A.img(d.boss ? 'quest_' + d.key : 'inventory_quest_scroll_' + d.key, 'shop-img') || A.icon('quest', 'shop-ico')}</div>
        <div class="nm">${A.esc(A.safeText(d.text) || key)}</div>
        <div class="price">${d.boss ? '首领 ' + d.boss.hp + ' HP' : '收集任务'}</div>
        <button class="btn sm" data-act="startquest" data-key="${key}" ${q ? 'disabled' : ''}>开始</button>
      </div>`;
    }).join('')}</div>` : '<div class="empty">还没有副本卷轴。可以去商店用宝石购买。</div>';

    const catalog = Object.values(C.quests).filter(x => { try { return typeof x.canBuy === 'function' ? x.canBuy() : x.canBuy !== false; } catch (e) { return true; } });
    const doneCount = Object.keys(done).length;

    return `${active}
    <div class="card">
      <div class="spread"><div class="section-title" style="margin:0">我的卷轴 ${owned.length}</div>
        <span class="small mut">已完成副本 ${doneCount}</span></div>
      ${scrollCards}
    </div>
    <div class="card">
      <div class="section-title">可购买副本</div>
      <div class="small mut" style="margin-bottom:8px">宝石卷轴与金币卷轴都在这里或商店的「副本卷轴」页签购买，价格以卡片上显示的为准。</div>
      <div class="items">${catalog.slice(0, questShown).map(d => `<div class="item">
        <div style="display:grid;place-items:center;height:44px">${A.img(d.boss ? 'quest_' + d.key : 'inventory_quest_scroll_' + d.key, 'shop-img') || A.icon('quest', 'shop-ico')}</div>
        <div class="nm">${A.esc(A.safeText(d.text))}</div>
        <div class="price">${d.boss ? '首领 ' + d.boss.hp + ' HP' : '收集任务'}</div>
        <button class="btn line sm" data-act="buyquest" data-key="${d.key}" ${A.canBuyQuest(d.key) ? '' : 'disabled'}>${A.questPriceText(d.key)}</button>
      </div>`).join('')}</div>
      ${catalog.length > questShown ? `<div class="row" style="justify-content:center;margin-top:12px">
        <button class="btn line sm" data-act="questmore">显示更多副本（还有 ${catalog.length - questShown} 个）</button></div>` : ''}
    </div>`;
  };

  function bossPanel (q) {
    const d = q.data || {};
    const isBoss = !!d.boss;
    const maxHp = isBoss ? d.boss.hp : collectionTotal(d);
    const cur = isBoss ? Math.max(0, maxHp - (q.prog.up || 0)) : Math.min(maxHp, q.prog.collectedItems || 0);
    const pct = Math.max(0, Math.round((cur / maxHp) * 100));
    const name = isBoss ? A.safeText(d.boss.name) : A.safeText(d.text);
    return `<div class="boss-panel">
      <div class="spread">
        <div>
          <div style="font-size:11.5px;opacity:.75;letter-spacing:.5px">进行中的副本</div>
          <h3 style="font-size:19px;margin-top:2px">${A.esc(name)}</h3>
          <div style="font-size:12px;opacity:.8;margin-top:2px">${isBoss ? '首领战' : '收集任务'}</div>
        </div>
        <div style="text-align:right">
          <div style="font-size:24px;font-weight:600">${Math.round(isBoss ? cur : cur)}<span style="font-size:13px;opacity:.7">/${maxHp}</span></div>
          <div style="font-size:11.5px;opacity:.75">${isBoss ? '首领生命' : '收集进度'}</div>
        </div>
      </div>
      <div class="boss-hp"><i style="width:${pct}%"></i></div>
      ${questNotes(d)}
      <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.18)">
        <div style="font-size:11.5px;opacity:.8;margin-bottom:5px">完成奖励</div>
        <div>${A.questRewardHTML(q.key)}</div>
      </div>
      <div class="row" style="margin-top:10px;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <div style="font-size:11.5px;opacity:.8;line-height:1.7">累计伤害 ${Math.round(q.prog.up || 0)} · 今日待结算反击 ${Math.round(q.prog.down || 0)}<br>${lastSettleText(q.prog, isBoss)}</div>
        <div class="row" style="gap:6px">
          <button class="btn ghost sm" data-act="abortquest">放弃副本</button>
          <button class="btn sm" data-act="questhelp">怎么打</button>
        </div>
      </div>
    </div>`;
  }

  /* 上一次每日结算造成的生命损失：漏做日记的惩罚 + 首领反击（收集任务没有首领，只显示日记惩罚） */
  function lastSettleText (p, isBoss) {
    if (p.lastMissCount === undefined && p.lastHurtDmg === undefined) return '上次结算：尚未发生每日结算';
    const cnt = p.lastMissCount || 0;
    const miss = Math.round(p.lastMissHp || 0);
    const boss = isBoss ? Math.round(p.lastHurtDmg || 0) : 0;
    if (!cnt && !boss) return '上次结算：没有漏做的日记，生命未受损';
    if (!isBoss) return '上次结算：生命 −' + miss + '（漏做 ' + cnt + ' 个日记扣血；收集任务没有首领反击）';
    let s = '上次结算：生命 −' + (miss + boss) + '（漏做 ' + cnt + ' 个日记扣 ' + miss + ' 点，首领反击 ' + boss + ' 点）';
    if (cnt && !boss) s += '。反击与日记清单完成度有关，清单完成得越多反击越小';
    return s;
  }

  /* 副本故事文案：官方文案里有 <br>、<strong> 等排版标签，用受限富文本渲染 */
  function questNotes (d) {
    const raw = A.safeText(d.notes) || '';
    if (!raw) return '';
    return `<div style="font-size:12px;opacity:.85;line-height:1.75;margin-top:8px;max-height:120px;overflow:auto">${A.rich(raw)}</div>`;
  }

  function collectionTotal (d) {
    if (!d.collect) return 1;
    return Object.values(d.collect).reduce((s, v) => s + (v.count || 0), 0);
  }

  A.startQuest = function (key) {
    const u = A.state.user;
    const q = u.party.quest;
    if (q && q.key) { A.toast('已有进行中的副本', 'bad'); return; }
    const have = (u.items.quests || {})[key] || 0;
    if (have <= 0) { A.toast('没有这个卷轴', 'bad'); return; }
    if (!confirm('开启副本「' + A.safeText((C.quests[key] || {}).text) + '」？卷轴会被消耗。')) return;
    u.items.quests[key] = have - 1;
    if (u.items.quests[key] <= 0) delete u.items.quests[key];
    u.party.quest = { key, progress: { up: 0, down: 0, collectedItems: 0 } };
    A.save(); A.render(); A.sound('done');
    A.toast('副本开始！完成任务即可推进进度', 'gold', 3800);
  };

  A.abortQuest = function () {
    const u = A.state.user;
    const key = u.party.quest && u.party.quest.key;
    if (!key) return;
    if (!confirm('放弃当前副本？卷轴会退回背包。')) return;
    u.items.quests[key] = (u.items.quests[key] || 0) + 1;
    u.party.quest = { key: null, progress: { up: 0, down: 0, collectedItems: 0 } };
    A.save(); A.render();
    A.toast('已放弃副本，卷轴已退回');
  };

  /* 每日结算时调用：首领反击 + 完成判定 */
  A.settleQuest = function () {
    const u = A.state.user;
    const q = u.party.quest;
    if (!q || !q.key) { if (A.log) A.log.debug('副本', '结算时无进行中的副本'); return null; }
    const d = C.quests[q.key] || {};
    let msg = null;
    if (A.log) A.log.info('副本', '结算副本', { key: q.key, boss: !!d.boss, bossHp: d.boss ? d.boss.hp : null, bossStr: d.boss ? d.boss.str : null, up: Math.round(q.progress.up || 0), down: Math.round(q.progress.down || 0), hp: Math.round(u.stats.hp) });

    // 本次结算的反击：扣血后清空待结算值，但保留到 lastHurt，面板才能显示
    q.progress.lastHurt = 0;
    q.progress.lastHurtDmg = 0;
    if (d.boss && q.progress.down > 0) {
      // 官方 _processBossQuest：反击 = 累计反击 × 首领力量，不取整（hp 用小数记账）
      const dmg = d.boss.str * q.progress.down;
      q.progress.lastHurt = Math.round(q.progress.down * 10) / 10;
      q.progress.lastHurtDmg = Math.round(dmg * 10) / 10;
      if (dmg > 0) {
        u.stats.hp -= dmg;
        msg = '首领反击，你受到 ' + dmg + ' 点伤害';
        if (A.log) A.log.info('副本', '首领反击', { down: Math.round(q.progress.down), str: d.boss.str, dmg, hp: Math.round(u.stats.hp) });
      }
      q.progress.down = 0;
    } else if (d.boss && A.log) {
      A.log.debug('副本', '本日没有反击伤害', { down: q.progress.down });
    }

    if (A.questComplete()) {
      if (A.log) A.log.info('副本', '达成完成条件', { key: q.key, up: Math.round(q.progress.up || 0), collected: q.progress.collectedItems || 0 });
      msg = A.finishQuest();
    }
    return msg;
  };

  A.questComplete = function () {
    const q = A.state.user.party.quest;
    if (!q || !q.key) return false;
    const d = C.quests[q.key] || {};
    if (d.boss) return (q.progress.up || 0) >= d.boss.hp;
    return (q.progress.collectedItems || 0) >= collectionTotal(d);
  };

  A.finishQuest = function () {
    const u = A.state.user;
    const q = u.party.quest;
    const key = q.key;
    const d = C.quests[key] || {};
    const rewards = [];

    (d.drop && d.drop.items ? d.drop.items : []).forEach(it => {
      const kind = String(it.type || '').toLowerCase();
      if (kind === 'gear') {
        u.items.gear.owned[it.key] = true;
        rewards.push(gearCnName(it.key));
      } else if (kind === 'egg' || kind === 'eggs') {
        u.items.eggs[it.key] = (u.items.eggs[it.key] || 0) + 1;
        rewards.push(A.eggName(it.key));
      } else if (kind === 'hatchingpotion' || kind === 'hatchingpotions') {
        u.items.hatchingPotions[it.key] = (u.items.hatchingPotions[it.key] || 0) + 1;
        rewards.push(A.potionName(it.key));
      } else if (kind === 'food') {
        u.items.food[it.key] = (u.items.food[it.key] || 0) + 1;
        rewards.push(A.foodName(it.key));
      } else if (kind === 'mount' || kind === 'mounts') {
        // 坐骑奖励：直接记为已拥有（值 1 表示可骑乘）
        u.items.mounts[it.key] = true;
        rewards.push(questMountName(it.key));
      } else if (kind === 'pet' || kind === 'pets') {
        u.items.pets[it.key] = 5;
        rewards.push(questPetName(it.key));
      } else if (kind === 'quest' || kind === 'quests') {
        u.items.quests[it.key] = (u.items.quests[it.key] || 0) + 1;
        rewards.push(A.questName(it.key));
      }
    });
    if (d.drop && d.drop.gp) { u.stats.gp += d.drop.gp; rewards.push(d.drop.gp + ' 金币'); }
    if (d.drop && d.drop.exp) { u.stats.exp += d.drop.exp; rewards.push(d.drop.exp + ' 经验'); }

    u.achievements.quests = u.achievements.quests || {};
    u.achievements.quests[key] = (u.achievements.quests[key] || 0) + 1;
    u.achievements.questsCompleted = (u.achievements.questsCompleted || 0) + 1;
    // 基础成就「冒险者」（questCount）读的是 achievements.questCount：完成副本的总次数，技能与任务完成都走这里
    u.achievements.questCount = (Number(u.achievements.questCount) || 0) + 1;

    u.party.quest = { key: null, progress: { up: 0, down: 0, collectedItems: 0 } };
    A.afterScore({ value: 0, priority: 1, checklist: [] }, 'none', { cron: true });
    A.save();
    A.sound('level');
    A.toast('副本完成！获得：' + (rewards.join('、') || '奖励'), 'gold', 5000);
    return '副本「' + A.safeText(d.text) + '」完成';
  };

  /* 坐骑/宠物奖励的中文名：统一走 App.petLabel（副本文案 → 蛋名 → 补充表），带上「（坐骑）」「（宠物）」 */
  function questMountName (key) { return A.petLabel(key, 'mount'); }
  function questPetName (key) { return A.petLabel(key, 'pet'); }

  /* 装备中文名：gear 的 text 是本地化 getter，直接读容易拿到错误文案，
     这里按官方 key 规则（armor_special_xxx -> armorSpecialXxxText）查中文表。 */
  function gearCnName (key) {
    const zh = (window.ZH_STRINGS || {});
    const camel = String(key).split('_').map((w, i) =>
      i === 0 ? w : w.charAt(0).toUpperCase() + w.slice(1)).join('');
    const byKey = zh[camel + 'Text'];
    if (byKey) return byKey;
    const it = (C.gear.flat || {})[key];
    if (it) { const t = A.safeText(it.text); if (t) return t; }
    return key;
  }
  A.gearCnName = gearCnName;

  /* 副本奖励预览：商店与卷轴卡片共用。
     返回 [{ icon, label, qty }]，供 UI 渲染成小标签。 */
  A.questRewards = function (key) {
    const d = C.quests[key] || {};
    const out = [];
    const zh = (window.ZH_STRINGS || {});
    const drop = d.drop || {};
    if (drop.gp) out.push({ icon: 'gold', label: drop.gp + ' 金币' });
    if (drop.exp) out.push({ icon: 'experience', label: drop.exp + ' 经验' });
    (drop.items || []).forEach(it => {
      const kind = String(it.type || '').toLowerCase();
      if (kind === 'gear') {
        out.push({ icon: 'equip', label: gearCnName(it.key) + '（装备）' });
      } else if (kind === 'egg' || kind === 'eggs') {
        out.push({ icon: 'gift', label: A.eggName(it.key) + '蛋' });
      } else if (kind === 'hatchingpotion' || kind === 'hatchingpotions') {
        out.push({ icon: 'potion', label: A.potionName(it.key) + '药水' });
      } else if (kind === 'food') {
        out.push({ icon: 'gift', label: A.foodName(it.key) });
      } else if (kind === 'mount' || kind === 'mounts') {
        out.push({ icon: 'gift', label: questMountName(it.key) });
      } else if (kind === 'pet' || kind === 'pets') {
        out.push({ icon: 'gift', label: questPetName(it.key) });
      } else if (kind === 'quest' || kind === 'quests') {
        out.push({ icon: 'quest', label: A.questName(it.key) + '（卷轴）' });
      }
    });
    // 同类合并计数
    const merged = [];
    out.forEach(r => {
      const hit = merged.find(x => x.icon === r.icon && x.label === r.label);
      if (hit) hit.qty = (hit.qty || 1) + 1;
      else merged.push({ icon: r.icon, label: r.label, qty: 1 });
    });
    return merged;
  };

  /* 奖励渲染成一行小标签 */
  A.questRewardHTML = function (key, compact) {
    const list = A.questRewards(key);
    if (!list.length) return '<span class="mut">无额外奖励</span>';
    return list.map(r => {
      const ico = A.icon(r.icon, 'mini-ico') || '';
      const qty = r.qty > 1 ? ' ×' + r.qty : '';
      return `<span class="pill" style="margin:2px 4px 2px 0;display:inline-flex;align-items:center;gap:3px">${ico}${A.esc(r.label)}${qty}</span>`;
    }).join('');
  };

  /* 打分后推进收集进度与完成判定 */
  A.questAfterScore = function (task, direction) {
    const u = A.state.user;
    const q = u.party.quest;
    if (!q || !q.key || direction !== 'up') return;
    const d = C.quests[q.key] || {};
    if (d.boss) {
      if (A.questComplete()) A.finishQuest();
      return;
    }
    // 规则库 randomDrop 已把本次掉落的收集物计入 collectedItems，
    // 这里只负责提示与完成判定，不能再自增一次，否则一次掉落前进 2 点。
    if (u._tmp && u._tmp.quest && u._tmp.quest.collection) {
      u._tmp.quest.collection = 0;
      if (A.questComplete()) A.finishQuest();
      else { A.toast('收集进度 ' + (q.progress.collectedItems || 0) + '/' + collectionTotal(d)); A.save(); }
    }
  };

  /* 技能造成的首领伤害（如野蛮碾压）：血量达到上限就立即完成副本，与打分后的判定一致 */
  A.questAfterSpell = function () {
    const q = A.state.user.party.quest;
    if (!q || !q.key) return null;
    if (!A.questComplete()) return null;
    const msg = A.finishQuest();
    A.render();
    return msg;
  };

  A.buyQuestDirect = function (key) {
    // 与商店一致：宝石卷轴按 value 扣宝石，金币卷轴按 goldValue 扣金币
    A.buyItem('quests', key);
  };

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'startquest') A.startQuest(el.dataset.key);
    else if (act === 'abortquest') A.abortQuest();
    else if (act === 'buyquest') A.buyQuestDirect(el.dataset.key);
    else if (act === 'questmore') { questShown += QUEST_STEP; A.render(); }
    else if (act === 'questhelp') A.openModal('副本怎么打', `
      <div class="small" style="line-height:1.9">
        <p><b>首领战</b>：你每完成一个习惯、日记或待办，都会对首领造成伤害，伤害与任务难度、属性、暴击有关。</p>
        <p><b>反击</b>：每天结算时，没做完的日记会让首领反击，并扣你的生命。漏做一个日记至少扣 1 点生命；日记清单完成得越多，反击越小。生命归零会掉金币并降级。</p>
        <p><b>收集任务</b>：完成任务时随机掉落的物品会计入收集进度，集满即可完成。</p>
        <p><b>奖励</b>：完成后获得限定装备、宠物、金币与经验，并计入成就。</p>
      </div>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-act="closemodal">明白了</button></div>`);
  });
})();
