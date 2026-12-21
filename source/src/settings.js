/* ================= 设置与个性化 ================= */
(function () {
  const A = window.App;

  /* 本地测试用：直接对当前首领副本造成伤害（首领血量减少）。
     伤害就是给 progress.up 增加相应的点数，与打分、施放技能造成的伤害记在同一处。 */
  const BOSS_HIT_STEPS = [5, 10, 50, 100, 500, 1000];

  function bossDebugCardHTML () {
    const q = A.state && A.state.user && A.state.user.party && A.state.user.party.quest;
    const d = q && q.key && A.C.quests[q.key];
    const hp = d && d.boss ? Math.round(d.boss.hp) : null;
    const cur = d && d.boss ? Math.round((q.progress && q.progress.up) || 0) : 0;
    const left = hp != null ? Math.max(0, hp - cur) : null;
    const status = d && d.boss
      ? `当前首领：${A.esc(A.safeText(d.text))}，剩余血量 ${left} / ${hp}`
      : '没有进行中的首领副本。开始一个首领副本后，这里的按钮才会生效。';
    return `<div class="card">
      <div class="section-title">对 BOSS 伤害（本地测试）</div>
      <div class="small mut" style="margin-bottom:10px;line-height:1.8">${status}</div>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        ${BOSS_HIT_STEPS.map(n => `<button class="btn line sm" data-act="bosshit" data-n="${n}" ${d && d.boss ? '' : 'disabled'}>扣除 ${n}</button>`).join('')}
      </div>
      <div class="small mut" style="margin-top:8px">按钮会直接减少首领的剩余血量；血量归零时副本立即完成。</div>
    </div>`;
  }

  A.renderSettings = function () {
    const s = A.state.settings;
    return `<div class="card">
      <div class="section-title">外观与体验</div>

      <div class="set-row">
        <div class="lab"><b>音效主题</b><span>完成任务、升级、掉落时的提示音，取自官方 15 套音效主题的 mp3 文件</span></div>
        <div class="seg">${A.soundThemes.map(t => `<button data-act="sound" data-id="${t.id}" class="${s.sound === t.id ? 'on' : ''}">${t.name}</button>`).join('')}</div>
      </div>

      <div class="set-row">
        <div class="lab"><b>试听</b><span>点击播放当前主题的提示音</span></div>
        <button class="btn line sm" data-act="testsound">播放</button>
      </div>

      <div class="set-row">
        <div class="lab"><b>界面密度</b><span>调整留白与字号，紧凑模式一屏能看更多任务</span></div>
        <div class="seg">
          ${[['compact', '紧凑'], ['normal', '标准'], ['relaxed', '宽松']].map(d => `<button data-act="density" data-id="${d[0]}" class="${s.density === d[0] ? 'on' : ''}">${d[1]}</button>`).join('')}
        </div>
      </div>

      <div class="set-row">
        <div class="lab"><b>粘性顶栏</b><span>滚动时顶部状态栏固定在窗口上方</span></div>
        <div class="switch ${s.sticky ? 'on' : ''}" data-act="sticky"><i></i></div>
      </div>
    </div>

    <div class="card">
      <div class="section-title">每日切换</div>
      <div class="set-row">
        <div class="lab"><b>一天从几点开始</b><span>日记重置与结算在这个时间点发生，适合熬夜的人</span></div>
        <div class="seg">${[0, 2, 4, 6, 9].map(h => `<button data-act="daystart" data-id="${h}" class="${Number(s.dayStart) === h ? 'on' : ''}">${h}:00</button>`).join('')}</div>
      </div>
      <div class="set-row">
        <div class="lab"><b>下次结算</b><span>${new Date(A.nextCronAt()).toLocaleString('zh-CN')}</span></div>
        <button class="btn line sm" data-act="forcecron">立即结算</button>
      </div>
    </div>

    <div class="card">
      <div class="section-title">本地补给</div>
      <div class="small mut" style="margin-bottom:10px">离线版没有付费渠道。这里的补给仅用于让你完整体验商店、副本与养成流程。</div>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button class="btn line sm" data-act="givegems">＋20 宝石</button>
        <button class="btn line sm" data-act="givegold">＋100 金币</button>
        <button class="btn line sm" data-act="heal">回满生命</button>
        <button class="btn line sm" data-act="refillmp">回满法力</button>
        <button class="btn line sm" data-act="giveitems">补给包（蛋/药水/食物）</button>
        <button class="btn line sm" data-act="givelevel">等级 +5</button>
      </div>
    </div>

    ${A.storageCardHTML()}

    ${bossDebugCardHTML()}

    <div class="card">
      <div class="section-title">关于</div>
      <div class="small mut" style="line-height:1.9">
        本页面是 Habitica 的单机离线改编版，保留任务、角色养成、商店货币、副本首领、成就与部分界面设置，
        移除了所有联网、组队、公会、聊天与支付功能。游戏数值与内容数据来自 Habitica 开源项目；
        <b>代码与规则库按 GPL-3.0</b>，Habitica 图片/图标/音频按 <b>CC BY-NC-SA 3.0</b>，
        题库来自 K12 题库工厂（CC BY 4.0）、CSQ 中文小学科学（CC BY 4.0）与小马错题本/taxonomy（CC BY-NC 4.0）。
        游戏厅中的 90 坦克基于 feichao93/battle-city（MIT，内置 React/PixiJS/zustand 亦为 MIT），
        拼音祖玛 SVG 与翻翻乐配图的许可状态尚未确认；《Battle City》原作权利属 NAMCO / 万代南梦宫，本项目为非官方同人复刻。
        逐项署名、来源、修改说明与许可全文见仓库的 <b>ATTRIBUTION.md</b>、<b>LICENSES/</b>、
        <b>assets/*/CREDITS.txt</b> 与 <b>免责声明与使用条款.md</b>。
        <br>
        本项目为非官方、个人非商业项目，按“现状”提供，不保证题库/答案/存档完全正确或可恢复；
        由于含 CC BY-NC 内容，<b>整包不得用于商业目的</b>。
        所有数据保存在游戏文件夹的 data 目录下，只在本机读写，不会上传到互联网。
      </div>
    </div>`;
  };

  A.givePack = function () {
    const u = A.state.user;
    ['Base', 'White', 'Desert', 'Red'].forEach(k => { u.items.hatchingPotions[k] = (u.items.hatchingPotions[k] || 0) + 2; });
    ['Wolf', 'Tiger', 'Panda', 'Fox'].forEach(k => { if (A.C.eggs[k]) u.items.eggs[k] = (u.items.eggs[k] || 0) + 2; });
    ['Meat', 'Milk', 'Potatoe', 'Strawberry'].forEach(k => { if (A.C.food[k]) u.items.food[k] = (u.items.food[k] || 0) + 5; });
    A.save(); A.render();
    A.toast('补给包已发放', 'ok');
  };

  A.exportSave = function () { A.exportXmlFile(); };

  A.importSave = function () {
    const input = document.getElementById('import-file');
    if (!input) return;
    input.value = '';
    input.accept = '.xml,.json,application/xml,application/json';
    input.onchange = function () {
      const f = input.files && input.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = async function () {
        if (!confirm('导入会替换当前存档（替换前会自动备份）。继续吗？')) return;
        try {
          await A.importText(String(reader.result));
          A.toast('存档已导入。导入前的存档已自动备份，可在「数据与备份」里恢复。', 'ok', 7000);
          A.render();
        } catch (e) { A.toast('导入失败：' + e.message, 'bad', 7000); }
      };
      reader.readAsText(f, 'utf-8');
    };
    input.click();
  };

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'sound') { A.state.settings.sound = el.dataset.id; A.save(); A.sound('up'); A.render(); }
    else if (act === 'testsound') { A.sound('level'); }
    else if (act === 'density') { A.state.settings.density = el.dataset.id; A.save(); A.applyDensity(); A.render(); }
    else if (act === 'sticky') { A.state.settings.sticky = !A.state.settings.sticky; A.save(); A.applyDensity(); A.render(); }
    else if (act === 'daystart') {
      A.state.settings.dayStart = Number(el.dataset.id);
      // 官方的掉落上限（daysSince）读的是 preferences.dayStart，这里同步过去，使「今天」与游戏的日切一致
      if (A.state.user && A.state.user.preferences) A.state.user.preferences.dayStart = A.state.settings.dayStart;
      A.save(); A.render(); A.toast('每日结算时间已设为 ' + el.dataset.id + ':00');
    }
    else if (act === 'forcecron') {
      if (!confirm('立即结算？会推进到下一天并执行一次每日结算：未完成的日记按规则判定，习惯的今日次数清零，已删除的习惯与日记清除。')) return;
      // 与 GM「跳到下一天」相同：真正推进到下一个日切时刻再结算，习惯次数和已删除项目都会随之处理
      const r = A.gmNextDay ? A.gmNextDay() : null;
      if (!r) { A.toast('结算失败：请稍后重试', 'bad'); return; }
      A.render();
      A.toast(r.ran ? '已结算，进入新的一天' : '已进入新的一天', 'ok');
    } else if (act === 'givegems') { A.addGems(20); A.save(); A.render(); A.toast('获得 20 宝石', 'gold'); }
    else if (act === 'givegold') { A.state.user.stats.gp += 100; A.save(); A.render(); A.toast('获得 100 金币', 'gold'); }
    else if (act === 'heal') { A.state.user.stats.hp = A.HV.maxHealth; A.save(); A.render(); A.toast('生命已回满', 'ok'); }
    else if (act === 'refillmp') {
      // 法力上限按当前属性计算，直接取 statsComputed 的 maxMP
      let max = 0;
      try { max = A.HV.statsComputed(A.state.user).maxMP || 0; } catch (e) { max = 0; }
      if (!max) max = 100;
      A.state.user.stats.mp = max;
      A.save(); A.render();
      A.toast('法力已回满（' + Math.round(max) + ' MP）', 'ok');
    }
    else if (act === 'giveitems') A.givePack();
    else if (act === 'givelevel') {
      A.state.user.stats.lvl += 5;
      A.state.user.stats.points = (A.state.user.stats.points || 0) + 5;
      A.state.user.stats.exp = 0;
      A.state.user.stats.hp = A.HV.maxHealth;
      A.save(); A.render(); A.toast('等级提升 5 级，获得 5 点属性点', 'gold');
    }
    else if (act === 'bosshit') {
      const n = Number(el.dataset.n) || 0;
      const q = A.state.user.party.quest;
      const d = q && q.key && A.C.quests[q.key];
      if (!d || !d.boss) { A.toast('没有进行中的首领副本', 'bad'); return; }
      if (!q.progress) q.progress = { up: 0, down: 0, collectedItems: 0 };
      q.progress.up = (Number(q.progress.up) || 0) + n;
      A.log && A.log.info('副本', '本地测试：对首领造成伤害', { key: q.key, damage: n, total: q.progress.up, hp: d.boss.hp });
      // 与野蛮碾压一致：血量达到上限立即完成副本
      const msg = A.questAfterSpell();
      if (!msg) { A.save(); A.render(); A.toast('对首领造成 ' + n + ' 点伤害', 'ok'); }
      else A.render();
    }
    else if (act === 'export') A.exportSave();
    else if (act === 'import') A.importSave();
    else if (act === 'reset') {
      if (confirm('清空当前存档并重新开始？清空前会自动保留一份备份，可在「数据与备份」中恢复。')) {
        A.resetSave().catch(e => A.toast('清空失败：' + e.message, 'bad', 7000));
      }
    }
  });
})();
