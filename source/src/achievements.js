/* ================= 成就系统 ================= */
(function () {
  const A = window.App;
  const C = A.C || (window.HV && window.HV.default && window.HV.default.content) || {};

  const ICONS = {
    basic: 'achievement-thermometer', onboarding: 'achievement-alpha', seasonal: 'achievement-birthday', special: 'achievement-costumeContest',
  };

  /* 成就说明里列出具体需要的宠物/坐骑，集合直接取官方 content，避免写死清单：
     颜色成就 = 普通蛋 × 颜色；骷髅完整套装 = 普通蛋 + 副本蛋 × Skeleton；
     动物套装成就 = 该套装物种 × 普通药水色。 */
  function achievementRequirement (key) {
    const dropEggs = Object.keys(C.dropEggs || {});
    const questEggs = Object.keys(C.questEggs || {});
    const colors = Object.keys(C.dropHatchingPotions || {});
    let keys = null;
    let kind = 'pet';
    (C.animalColorAchievements || []).forEach(r => {
      if (r.petAchievement === key) { keys = dropEggs.map(e => e + '-' + r.color); kind = 'pet'; }
      else if (r.mountAchievement === key) { keys = dropEggs.map(e => e + '-' + r.color); kind = 'mount'; }
    });
    (C.petSetCompleteAchievs || []).forEach(r => {
      if (r.petAchievement === key) {
        // Robot 蛋在本版本没有正常渠道：拾骨魔咒的清单与判定都剔除它（与 core.js localAchievementDerive 一致）
        keys = dropEggs.concat(questEggs).filter(e => e !== 'Robot').map(e => e + '-' + r.color);
        kind = 'pet';
      }
    });
    const set = (C.animalSetAchievements || {})[key];
    if (set && set.species) {
      keys = set.species.reduce((arr, sp) => arr.concat(colors.map(c => sp + '-' + c)), []);
      // 狂野骑士改为「点亮图鉴即可」：曾经拥有过就算，不必让宠物栏与坐骑栏同时存在（不用二次孵化）
      kind = 'pet';
    }
    // 副本系列成就（只需加水 / 昆虫繁盛 / 职业大师副本线等）：
    // 用官方 questSeriesAchievements 取副本清单，完成状态读 achievements.quests[副本键]。
    const questList = (C.questSeriesAchievements || {})[key];
    if (questList && questList.length) {
      const done = ((A.state.user || {}).achievements || {}).quests || {};
      const items = questList.map(k => {
        const d = (C.quests || {})[k] || {};
        const src = A.imgSrc((d.boss ? 'quest_' : 'inventory_quest_scroll_') + k) || A.imgSrc('inventory_quest_scroll_' + k);
        // 成就文案用的是宠物名（章鱼/海马/乌贼…），清单也显示宠物名；悬停再给完整副本名
        const dropKeys = (((d.drop || {}).items) || []).map(i => i.key).filter(Boolean);
        let petName = '';
        for (const dk of dropKeys) {
          const pk = String(dk).indexOf('-') >= 0 ? dk : dk + '-Base';
          if ((C.petInfo || {})[pk]) { petName = A.petDisplayName(pk); break; }
        }
        const questTitle = A.questName(k);
        return { key: k, name: petName || questTitle, questTitle, has: Number(done[k]) > 0, src };
      });
      return { kind: 'quest', items };
    }
    if (!keys || !keys.length) return null;

    const u = A.state.user || {};
    const pets = (u.items && u.items.pets) || {};
    const mounts = (u.items && u.items.mounts) || {};
    const items = Array.from(new Set(keys)).map(k => {
      const hasPet = Number(pets[k]) > 0 || pets[k] === -1 || mounts[k] === true;
      const hasMount = mounts[k] === true;
      const src = kind === 'mount' ? (A.imgSrc('Mount_Body_' + k) || A.imgSrc('Pet-' + k)) : A.imgSrc('Pet-' + k);
      const has = kind === 'mount' ? hasMount : (kind === 'both' ? (hasPet && hasMount) : hasPet);
      return { key: k, name: A.petDisplayName(k), has, hasPet, hasMount, src };
    });
    items.sort((a, b) => a.name.localeCompare(b.name, 'zh'));
    return { kind, items };
  }

  A.achievementRequirement = achievementRequirement;   // 纯查询，供图鉴/成就 UI 与自检复用

  function requirementHTML (key) {
    const req = achievementRequirement(key);
    if (!req || !req.items.length) return '';
    const got = req.items.filter(x => x.has).length;
    const total = req.items.length;
    const expanded = !!A.state.ui['achreq_' + key];
    const LIMIT = 12;
    const shown = expanded ? req.items : req.items.slice(0, LIMIT);
    const codexReq = key === 'roughRider' || key === 'boneToPick';
    const label = codexReq ? '需要点亮图鉴'
      : (req.kind === 'quest' ? '需要完成副本' : (req.kind === 'mount' ? '需要坐骑' : (req.kind === 'both' ? '需要宠物与坐骑' : '需要宠物')));
    return `<div class="ach-req">
      <div class="ach-req-h">${label}（${got}/${total}）</div>
      <div class="ach-req-list">${shown.map(x => {
        const status = codexReq ? (x.has ? '已点亮' : '未点亮')
          : (req.kind === 'quest' ? (x.has ? '已完成' : '未完成')
            : req.kind === 'both'
              ? ('宠物' + (x.hasPet ? '已拥有' : '未拥有') + ' / 坐骑' + (x.hasMount ? '已拥有' : '未拥有'))
              : (x.has ? '已拥有' : '未拥有'));
        const cls = 'ach-chip ' + (x.has ? 'done' : 'miss') + (req.kind === 'quest' ? ' quest' : '');
        const fallback = req.kind === 'quest' ? A.icon('quest') : A.icon('star-badge');
        const tip = req.kind === 'quest' ? (x.questTitle + ' · ' + status) : (x.name + ' · ' + status);
        return `<span class="${cls}" title="${A.esc(tip)}">${x.src ? `<img src="${A.esc(x.src)}" alt="" loading="lazy">` : fallback}${A.esc(x.name)}</span>`;
      }).join('')}</div>
      ${total > LIMIT ? `<button class="btn line sm" data-act="achreq" data-k="${A.esc(key)}" style="margin-top:5px">${expanded ? '收起' : '展开全部 ' + total + ' 个'}</button>` : ''}
    </div>`;
  }

  A.renderAchievements = function () {
    const groups = A.achievementGroups();
    const order = ['basic', 'onboarding', 'seasonal', 'special'];
    const REWARD = A.ACH_GEM_REWARD || 100;
    const achFlags = A.state.user.achievements || {};
    let total = 0, earned = 0, claimed = 0;
    order.forEach(k => { if (groups[k]) {
      const arr = Object.entries(groups[k].achievements || {});
      total += arr.length;
      earned += arr.filter(([, a]) => a.earned).length;
      claimed += arr.filter(([key, a]) => a.earned && achFlags['_seen_' + key]).length;
    } });
    const rewardTag = (key, a) => {
      if (!a.earned) return `<span class="ach-rw">解锁 +${REWARD} 宝石</span>`;
      return achFlags['_seen_' + key]
        ? `<span class="ach-rw got">已领取 +${REWARD} 宝石</span>`
        : `<span class="ach-rw">待领取 +${REWARD} 宝石</span>`;
    };

    const body = order.filter(k => groups[k]).map(k => {
      const g = groups[k];
      const list = Object.entries(g.achievements || {}).sort((a, b) => (a[1].index || 0) - (b[1].index || 0));
      const got = list.filter(([, a]) => a.earned).length;
      const expanded = !!A.state.ui['ach_' + k];
      // 默认视图里让「集齐宠物/坐骑」类成就优先露出，否则前 6 个全是进度类，看不到具体清单
      const locked = list.filter(([, a]) => !a.earned);
      const withReq = locked.filter(([key]) => !!achievementRequirement(key));
      const withoutReq = locked.filter(([key]) => !achievementRequirement(key));
      const shownDefault = withReq.slice(0, 3).concat(withoutReq.slice(0, 6 - Math.min(3, withReq.length)));
      const shown = expanded ? list : list.filter(([, a]) => a.earned).concat(shownDefault);
      return `<div class="card">
        <div class="spread" style="margin-bottom:10px">
          <div class="section-title" style="margin:0">${A.img(ICONS[k], 'ach-group-img')} ${A.esc(groupName(k))}</div>
          <span class="small mut">${got}/${list.length}</span>
        </div>
        ${shown.map(([key, a]) => `<div class="ach ${a.earned ? '' : 'locked'}">
          <div class="a-ico">${a.earned ? (A.img(a.icon, 'ach-img') || A.icon('star-badge', 'ach-ico')) : A.icon('lock', 'ach-ico')}</div>
          <div>
            <div class="a-t">${A.esc(a.title)} ${rewardTag(key, a)}</div>
            <div class="a-d">${A.esc(a.text)}</div>
            ${a.value != null && a.value !== '' ? `<div class="small mut" style="font-size:11px;margin-top:2px">进度 ${a.value}${a.optionalCount ? ' / ' + a.optionalCount : ''}</div>` : ''}
            ${requirementHTML(key)}
          </div>
        </div>`).join('')}
        ${list.length > shown.length ? `<div class="row" style="justify-content:center;margin-top:8px">
          <button class="btn line sm" data-act="achmore" data-k="${k}">查看全部 ${list.length} 个</button></div>` : (list.length > 6 && expanded ? `<div class="row" style="justify-content:center;margin-top:8px"><button class="btn line sm" data-act="achmore" data-k="${k}">收起</button></div>` : '')}
      </div>`;
    }).join('');

    return `<div class="card">
      <div class="spread">
        <div><div class="section-title" style="margin:0">成就</div><div class="small mut">已完成 ${earned} / ${total}</div></div>
        <div style="font-size:26px;font-weight:600">${total ? Math.round((earned / total) * 100) : 0}%</div>
      </div>
      <div class="bar" style="margin-top:10px;height:10px"><i style="width:${total ? (earned / total) * 100 : 0}%;background:var(--accent)"></i></div>
      <div class="small mut" style="margin-top:9px">每解锁 1 个成就，自动获得 <b style="color:var(--gem)">+${REWARD} 宝石</b>；已领取 ${claimed} 个，累计 ${claimed * REWARD} 宝石。</div>
    </div>
    ${body || '<div class="card"><div class="empty">暂无成就数据</div></div>'}`;
  };

  document.addEventListener('click', function (e) {
    const reqEl = e.target.closest('[data-act="achreq"]');
    if (reqEl) {
      const k = reqEl.dataset.k;
      A.state.ui['achreq_' + k] = !A.state.ui['achreq_' + k];
      A.render();
      return;
    }
    const el = e.target.closest('[data-act="achmore"]');
    if (!el) return;
    const k = el.dataset.k;
    A.state.ui['ach_' + k] = !A.state.ui['ach_' + k];
    A.save(); A.render();
  });

  function groupName (k) {
    return { basic: '基础成就', onboarding: '新手引导', seasonal: '节日活动', special: '特殊成就' }[k] || k;
  }
})();
