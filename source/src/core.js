/* ================= 核心：状态、存档、结算、音效 ================= */
(function () {
  const HV = window.HV.default;
  const C = HV.content;
  const DAY = 86400000;
  /* 统一时间入口：所有业务时间都走这里，GM 可通过 gmTimeOffset 整体前移或后移 */
  function clock () {
    const off = (App.state && Number(App.state.gmTimeOffset)) || 0;
    return Date.now() + off;
  }
  const SAVE_KEY = 'habitica-local-save-v1';

  // 让规则库内的提示文案使用中文词条
  try { HV.i18n.strings = window.ZH_STRINGS || {}; } catch (e) {}
  try { HV.i18n.translations.zh = window.ZH_STRINGS || {}; } catch (e) {}

  const App = window.App = {};
  App.now = clock;
  App.HV = HV; App.C = C;

  /* ---------- 宠物 / 坐骑 / 副本道具的中文名（全局共用） ----------
     官方中文表对部分蛋、药水没有词条（如 Turkey、Veteran、Hopeful），
     这里依次查：副本掉落文案 → 蛋/药水官方词条 → 离线补充表 → 键名去掉 -Base 后的英文兜底。
     只影响显示，不改动任何键名与数据。 */
  const EGG_ZH_EXTRA = {
    MagicalBee: '魔法蜜蜂', Turkey: '火鸡', Orca: '虎鲸', JackOLantern: '南瓜灯', Jackalope: '鹿角兔',
    Mammoth: '猛犸象', Tiger: '老虎', Phoenix: '凤凰', MantisShrimp: '螳螂虾', Lion: '狮子', Bear: '熊',
    Hippogriff: '希望天马', Gryphatrice: '狮鹫蛇', Dragon: '龙', Fox: '狐狸', Cactus: '仙人掌',
    Wolf: '狼', BearCub: '小熊', LionCub: '幼狮', TigerCub: '虎崽', PandaCub: '熊猫崽', FlyingPig: '飞猪',
    Gryphon: '狮鹫', Aether: '以太',
  };
  const POT_ZH_EXTRA = {
    Veteran: '老兵', Cerberus: '地狱三头犬', Hydra: '九头蛇', Polar: '极地', Gilded: '镀金',
    Hopeful: '希望', Gryphatrice: '狮鹫蛇', Jubilant: '欢沁', Base: '普通',
  };
  /* 返回不带括号类型后缀的名字；需要后缀时由调用方用 App.petLabel(key, kind) 决定。 */
  App.petDisplayName = function (key) {
    const zh = window.ZH_STRINGS || {};
    const pick = k => (typeof zh[k] === 'string' && zh[k] ? zh[k] : '');
    const k = String(key || '');
    const i = k.lastIndexOf('-');
    const egg = i > 0 ? k.slice(0, i) : k;
    const pot = i > 0 ? k.slice(i + 1) : '';
    // 1) 副本给出的宠物/坐骑：以副本为准，取官方文案并去掉文案自带的「（宠物）」「（坐骑）」
    const qk = App._questOfDrop(k);
    if (qk) {
      const byQ = findQuestDropName(qk, egg, pick);
      // 去掉文案自带的类型词：「（宠物）」「（坐骑）」或末尾的「坐骑」「宠物」，类型后缀统一由 petLabel 加
      if (byQ) return byQ.replace(/（(宠物|坐骑)）$/, '').replace(/(宠物|坐骑)$/, '');
    }
    // 2) 官方的蛋名（宠物栏就是这个名字）
    const eggZh = pick('dropEgg' + egg + 'Text') || pick('questEgg' + egg + 'Text') || pick('eggs' + egg)
      || pick('dropEgg' + egg + 'MountText') || pick('questEgg' + egg + 'MountText');
    const label = eggZh || EGG_ZH_EXTRA[egg] || egg.replace(/([a-z])([A-Z])/g, '$1 $2');
    // 3) 药水：Base 不标注颜色
    const potZh = pot && pot !== 'Base' ? (pick('hatchingPotion' + pot) || POT_ZH_EXTRA[pot] || '') : '';
    return potZh ? potZh + '·' + label : label;
  };
  // 统一的显示名：kind 为 'pet' 或 'mount'，后缀只由这里加一次，不会重复
  App.petLabel = function (key, kind) {
    const base = App.petDisplayName(key);
    const tag = kind === 'mount' ? '（坐骑）' : '（宠物）';
    return base + tag;
  };
  // 食物名：官方键带下划线（Cake_Golden）时词条是去掉下划线的（foodCakeGolden），
  // 有的食物词条还带 Text 后缀（foodSaddleText），这里两种都查。
  App.foodName = function (key) {
    const zh = window.ZH_STRINGS || {};
    const k = String(key || '');
    const hit = [ 'food' + k, 'food' + k.replace(/_/g, ''), 'food' + k + 'Text', 'food' + k.replace(/_/g, '') + 'Text' ]
      .find(x => typeof zh[x] === 'string' && zh[x]);
    return hit ? zh[hit] : k;
  };
  // 副本名：官方键是驼峰（questSolarSystemText、questEvilSantaText），副本键是小写（solarSystem、evilsanta），
  // 直接拼接或首字母大写会对不上。这里把两边都归一化（只留字母数字、转小写）再比较。
  // 注意：这里不能引用后面才定义的 norm（const 有暂时性死区），所以内联一份。
  // 官方中文表里没有词条的副本（只有这两个，已逐个核对），按掉落内容起描述性名字，不冒充官方译名
  const QUEST_ZH_EXTRA = { dilatory_derby: '海马蛋卷轴（拖延城）', egg: '基础蛋卷轴' };
  let questNameIndex = null;
  App.questName = function (key) {
    const zh = window.ZH_STRINGS || {};
    const low = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!questNameIndex) {
      questNameIndex = {};
      Object.keys(zh).forEach(k => {
        if (/^quest.+Text$/.test(k)) {
          const n = low(k);
          if (!(n in questNameIndex)) questNameIndex[n] = zh[k];
        }
      });
    }
    const k = String(key || '');
    return questNameIndex[low('quest' + k + 'text')] || QUEST_ZH_EXTRA[k] || k;
  };

  // 蛋名与药水名：与宠物栏用同一套官方词条，缺词条时走补充表，永远不回退成英文键
  App.eggName = function (key) {
    const zh = window.ZH_STRINGS || {};
    const k = String(key || '');
    const t = zh['dropEgg' + k + 'Text'] || zh['questEgg' + k + 'Text'] || zh['eggs' + k];
    return (typeof t === 'string' && t) ? t : (EGG_ZH_EXTRA[k] || k.replace(/([a-z])([A-Z])/g, '$1 $2'));
  };
  App.potionName = function (key) {
    const zh = window.ZH_STRINGS || {};
    const k = String(key || '');
    const t = zh['hatchingPotion' + k];
    return (typeof t === 'string' && t) ? t : (POT_ZH_EXTRA[k] || k);
  };



  // 某只宠物/坐骑是否由副本掉落给出（返回副本键，没有则 null）。结果缓存一次。
  let dropIndex = null;
  App._questOfDrop = function (key) {
    if (!dropIndex) {
      dropIndex = {};
      const quests = C.quests || {};
      Object.keys(quests).forEach(qk => {
        ((quests[qk].drop || {}).items || []).forEach(it => {
          if (/^(pets?|mounts?)$/i.test(String(it.type))) {
            if (!dropIndex[it.key]) dropIndex[it.key] = qk;
          }
        });
      });
    }
    return dropIndex[key] || null;
  };
  // 官方文案键的大小写与拼法不统一（EvilSanta / evilsanta2、Bumblebee / MagicalBee），
  // 所以归一化后再比较：只保留字母数字并转小写。
  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  let zhKeysNorm = null;
  function findQuestDropName (qk, egg, pick) {
    const zh = window.ZH_STRINGS || {};
    if (!zhKeysNorm) {
      zhKeysNorm = Object.keys(zh).filter(k => /^quest.+drop/i.test(k))
        .map(k => ({ k, n: norm(k) }));
    }
    const nq = norm(qk), ne = norm(egg);
    for (const suffix of ['pet', 'mount']) {
      const inQuest = zhKeysNorm.filter(x => x.n.startsWith('quest' + nq) && x.n.endsWith(suffix));
      // 先按蛋名精确对应（同一副本里可能同时有多只）
      const byEgg = inQuest.find(x => x.n.indexOf(ne) >= 0 && pick(x.k));
      if (byEgg) return pick(byEgg.k);
      // 蛋名对不上（如文案里写的是 Bumblebee 而键是 MagicalBee）：该副本只有一只时直接取它
      if (inQuest.length === 1 && pick(inQuest[0].k)) return pick(inQuest[0].k);
    }
    return '';
  }



  /* ---------- 默认存档 ---------- */
  function defaultUser () {
    return {
      _id: 'local-user',
      guilds: [],
      profile: { name: '冒险者' },
      stats: {
        hp: 50, mp: 32, exp: 0, gp: 40, lvl: 1, class: 'warrior', points: 0,
        str: 0, int: 0, con: 0, per: 0,
        buffs: { str: 0, int: 0, con: 0, per: 0, stealth: 0, streaks: false },
        training: { str: 0, int: 0, con: 0, per: 0 },
      },
      balance: 0.5,
      preferences: {
        dayStart: 0, timezoneOffset: 0, sleep: false,
        automaticAllocation: false, allocationMode: 'flat',
        autoEquip: true,   // 官方默认：购买装备后直接穿上（双手武器规则由官方 equip 处理）
        // 原版默认外观（官方 prefill 值，均有对应素材）
        skin: 'ddc994', shirt: 'blue', size: 'slim', chair: 'none',
        hair: { color: 'black', base: 1, bangs: 1, beard: 0, mustache: 0, flower: 0 },
      },
      items: {
        eggs: {}, hatchingPotions: {}, food: {}, quests: {},
        gear: { equipped: {}, costume: {}, owned: {} },
        pets: {}, mounts: {}, currentPet: '', currentMount: '',
        lastDrop: { date: 0, count: 0 },
        special: {},
      },
      achievements: {
        partyUp: 0, partyOn: 0, rebirths: 0, streak: 0, perfect: 0,
        quests: {}, challenges: [], ultimateGearSets: {},
      },
      party: { _id: 'solo', quest: { key: null, progress: { up: 0, down: 0, collectedItems: 0 } }, quests: [] },
      flags: { classSelected: true, levelDrops: {} }, _tmp: {}, notifications: [],
      contributor: { level: 0 },
    };
  }

  function defaultState () {
    return {
      version: 1,
      user: defaultUser(),
      tasks: [],
      tags: [],
      lastCron: clock(),
      lastLogin: 0,
      loginIncentives: 0,
      settings: { sound: 'soft', volume: 0.5, density: 'normal', sticky: true, dayStart: 0 },
      ui: { tab: 'tasks', shopTab: 'gear', invTab: 'items', questTab: 'active' },
      createdAt: clock(),
      saveId: newSaveId(),
      rev: 0,
    };
  }

  /* ---------- 本地存档：data/habitica-save.xml ----------
     - XML 文件是唯一的权威存档。浏览器本地存储不保存任何游戏数据。
     - 文件由 start-game.bat 启动的本机服务读写（只监听 127.0.0.1）。
     - 每次操作后立即保存；短时间内的多次操作合并为一次写入。
     - 写入带版本号：版本不一致时拒绝覆盖，改为同步服务端最新内容。
     - 服务未连接时界面暂停并自动重连；未写入的操作保留在内存中直到写入成功。 */
  const SAVE_FILE = 'habitica-save.xml';
  const POLL_MS = 1500;
  const XML_BAD = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  App.state = null;
  App.storage = {
    online: true, dirty: false, inFlight: false, rev: 0, mtime: 0, savedAt: 0,
    error: null, corrupt: false, dataDir: '', file: SAVE_FILE,
  };
  App.backupCache = [];
  App.fileProtocol = location.protocol === 'file:';

  function newSaveId () { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  /* 任务字段补齐：手动编辑或旧版本的 XML 可能缺字段 */
  function normalizeTask (t) {
    const out = Object.assign({
      id: newSaveId(), type: 'todo', text: '', notes: '', value: 0, priority: 1,
      checklist: [], tags: [], streak: 0, completed: false, frequency: 'daily', everyX: 1,
      repeat: {}, dueDate: null, dateCreated: Date.now(), history: [], counterUp: 0, counterDown: 0, group: {},
    }, t);
    out.checklist = Array.isArray(out.checklist) ? out.checklist : [];
    out.tags = Array.isArray(out.tags) ? out.tags : [];
    out.history = Array.isArray(out.history) ? out.history : [];
    out.repeat = out.repeat && typeof out.repeat === 'object' ? out.repeat : {};
    out.group = out.group && typeof out.group === 'object' ? out.group : {};
    out.gainLog = typeof out.gainLog === 'string' ? out.gainLog : '';
    return out;
  }

  /* 补齐存档结构：旧存档、导入文件、备份都经过这里 */
  function normalizeState (s) {
    const d = defaultState();
    // 导入的 JSON 可能把 user / settings 等写成 null，改用 Object.assign 会静默丢弃后续字段，先兜底
    if (!s.user || typeof s.user !== 'object' || Array.isArray(s.user)) s.user = {};
    s.saveId = s.saveId || newSaveId();
    s.rev = Number(s.rev) || 0;
    s.tasks = Array.isArray(s.tasks) ? s.tasks.filter(t => t && typeof t === 'object').map(normalizeTask) : [];
    s.tags = Array.isArray(s.tags) ? s.tags : [];
    s.settings = Object.assign({}, d.settings, s.settings || {});
    s.ui = Object.assign({}, d.ui, s.ui || {});
    if (typeof App.arcadeNormalize === 'function') App.arcadeNormalize(s);
    s.user = Object.assign(defaultUser(), s.user || {});
    s.user.stats = Object.assign(defaultUser().stats, s.user.stats || {});
    s.user.items = Object.assign(defaultUser().items, s.user.items || {});
    s.user.items.gear = Object.assign({ equipped: {}, costume: {}, owned: {} }, s.user.items.gear || {});
    // 导入的存档里这些容器可能是 null / 数组，统一成对象，避免后续 Object.keys 或属性读写抛异常
    ['pets', 'mounts', 'eggs', 'hatchingPotions', 'food', 'quests', 'special'].forEach(k => {
      const v = s.user.items[k];
      if (!v || typeof v !== 'object' || Array.isArray(v)) s.user.items[k] = {};
    });
    s.user.party = s.user.party || defaultUser().party;
    // 官方 updateStats 读取 flags.levelDrops[k]（等级奖励，15/30/40/60 级）。旧存档缺这个字段时，
    // 15 级以后每次打分都会报错，所以装载时必须补齐。
    s.user.flags = Object.assign({}, s.user.flags || {});
    if (!s.user.flags.levelDrops || typeof s.user.flags.levelDrops !== 'object' || Array.isArray(s.user.flags.levelDrops)) {
      s.user.flags.levelDrops = {};
    }
    const dp = defaultUser().preferences;
    s.user.preferences = Object.assign({}, dp, s.user.preferences || {});
    s.user.preferences.hair = Object.assign({}, dp.hair, s.user.preferences.hair || {});
    // 「一天从几点开始」以 settings.dayStart 为准，同步到官方读取的 preferences.dayStart（掉落上限等用它判断「今天」）
    s.user.preferences.dayStart = Number(s.settings && s.settings.dayStart) || 0;
    s.user.party.quest = s.user.party.quest || { key: null, progress: { up: 0, down: 0, collectedItems: 0 } };
    // 基础成就「冒险者」读的是 achievements.questCount。旧存档只记过 questsCompleted 或各副本计数，这里一次性补齐。
    // 导入的存档可能带 achievements: null（或非对象），必须先归一化，否则后面读 ach.quests 会直接抛异常。
    const ach = (s.user.achievements = (s.user.achievements && typeof s.user.achievements === 'object' && !Array.isArray(s.user.achievements))
      ? s.user.achievements : {});
    if (!ach.quests || typeof ach.quests !== 'object' || Array.isArray(ach.quests)) ach.quests = {};
    const byQuestMap = Object.keys(ach.quests || {}).reduce((n, k) => n + (Number(ach.quests[k]) || 0), 0);
    const fromCompleted = Number(ach.questsCompleted) || 0;
    ach.questCount = Math.max(Number(ach.questCount) || 0, fromCompleted, byQuestMap);
    // 实物奖励：旧版只记兑换次数（realGoods[].count），现在改为逐条记录（redeemedGoods）。
    // 迁移：每个奖励的旧次数 N 变成 N 条未核销记录；兑换时间未知，留空。
    if (!Array.isArray(s.user.items.redeemedGoods)) {
      s.user.items.redeemedGoods = [];
      (s.user.items.realGoods || []).forEach(g => {
        const n = Math.max(0, Math.floor(Number(g && g.count) || 0));
        for (let i = 0; i < n; i++) {
          s.user.items.redeemedGoods.push({
            rid: 'm' + String(g.id || 'x') + i + Math.random().toString(36).slice(2, 6),
            gid: g.id, name: g.name || '实物', icon: g.icon || '', cost: Number(g.cost) || 0,
            costCur: g.costCur === 'gem' ? 'gem' : 'gold', at: 0, usedAt: null,
          });
        }
      });
    }
    // 解锁提示的「已提示」标记（_seen_<成就键>）：读档时把已经获得的成就静默标记为已提示，
    // 避免升级后把所有旧成就一次性重新弹出。之后新获得的成就才会正常弹提示。
    try {
      const probe = Object.assign({}, s.user, { achievements: Object.assign({ ultimateGearSets: {}, quests: {} }, s.user.achievements) });
      const groups = HV.achievements.getAchievementsForProfile(probe, 'zh');
      Object.keys(groups).forEach(g => Object.keys(groups[g].achievements || {}).forEach(k => {
        const a = groups[g].achievements[k];
        if (a && a.earned && !s.user.achievements['_seen_' + k]) s.user.achievements['_seen_' + k] = true;
      }));
      // 离线版自定义成就「涅槃重生」：已经用过重生之球的，同样静默标记
      if (Number(s.user.achievements.rebirths) >= 1 && !s.user.achievements._seen_rebirthOrb) s.user.achievements._seen_rebirthOrb = true;
    } catch (e) { /* 取不到时不影响读档 */ }
    // 图鉴奖励：老存档里已经点亮的装备/宠物图鉴条目静默标记为已发奖，
    // 升级后不会把历史收藏一次性换算成宝石；之后新点亮的条目才由 shop.js 的 A.checkCodexRewards() 逐条发奖。
    {
      const gearOwned = s.user.items.gear.owned || {};
      const pets = s.user.items.pets || {};
      const mounts = s.user.items.mounts || {};
      Object.keys(gearOwned).forEach(k => {
        if (gearOwned[k] && !ach['_codex_gear_' + k]) ach['_codex_gear_' + k] = true;
      });
      Object.keys(pets).forEach(k => {
        if (pets[k] !== null && pets[k] !== undefined && !ach['_codex_pet_' + k]) ach['_codex_pet_' + k] = true;
      });
      Object.keys(mounts).forEach(k => {
        if (mounts[k] === true && !ach['_codex_pet_' + k]) ach['_codex_pet_' + k] = true;
      });
    }
    // 官方 ops（完成任务、购买装备、孵化、喂食）会以 user.addAchievement 判断是否记录成就。
    // 方法不会被存档保存，因此每次装载存档时都经 attachUserMethods 重新挂载。
    attachUserMethods(s);
    return s;
  }

  /* 成就发奖：解锁提示、宝石奖励与「已领取」幂等标记统一在这里处理。
     addAchievement（新手引导/官方 ops 写入）和 checkAchievements（进度类成就发现）共用同一条路径，
     避免过去 addAchievement 提前写 _seen_、导致 checkAchievements 跳过发奖的问题。 */
  function awardAchievement (s, key, title, skipSave) {
    const ach = (s.user.achievements = s.user.achievements || {});
    if (ach['_seen_' + key]) return false;
    ach['_seen_' + key] = true;
    const reward = App.ACH_GEM_REWARD || 100;
    s.user.balance = (s.user.balance || 0) + reward / 4;
    const name = title || achievementTitle(key);
    if (App.toast) App.toast('解锁成就：' + name + ' · +' + reward + ' 宝石', 'gold', 4200);
    if (App.sound) App.sound('done');
    if (App.log) App.log.info('成就', '成就解锁奖励', { key, title: name, gems: reward });
    if (!skipSave && App.save) App.save();
    return true;
  }

  /* 给用户对象挂上运行时方法（只挂方法，不补齐数据；补齐在 normalizeState 里做） */
  function attachUserMethods (s) {
    if (!s || !s.user) return;
    s.user.addAchievement = function (key) {
      s.user.achievements = s.user.achievements || {};
      if (!s.user.achievements[key]) s.user.achievements[key] = true;
      // 解锁即发奖；_seen_ 由 awardAchievement 统一置位，checkAchievements 不会重复发
      awardAchievement(s, key);
    };
  }

  /* 成就中文名。官方成就对象没有 key 字段，所以按「分组 → 成就键」查找（键名与 achievements 的字段名一致）。
     找不到时才退回键名本身。 */
  function achievementTitle (key) {
    try {
      const groups = App.achievementGroups ? App.achievementGroups() : HV.achievements.getAchievementsForProfile(App.state.user, 'zh');
      for (const g of Object.keys(groups)) {
        const a = (groups[g].achievements || {})[key];
        if (a && a.title) return String(a.title);
      }
    } catch (e) { /* 取不到时用键名兜底，不影响记录 */ }
    return key;
  }

  /* ---------- XML 编码 / 解码 ----------
     每个值是一个 <v> 元素：k 为字段名（对象成员），t 为类型。
     字符串原样保存（含换行、回车、尖括号）；无法放进 XML 的控制字符改用 JSON 文本（enc="json"）。 */
  function xmlText (s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r/g, '&#13;'); }
  function xmlAttr (s) { return xmlText(s).replace(/"/g, '&quot;').replace(/\n/g, '&#10;').replace(/\t/g, '&#9;'); }
  function needsJson (s) {
    if (XML_BAD.test(s)) return true;
    try { encodeURIComponent(s); return false; } catch (e) { return true; }
  }
  function encValue (v, key, depth) {
    const pad = '  '.repeat(depth);
    const ka = key === undefined ? '' : ' k="' + xmlAttr(String(key)) + '"';
    if (v === null || v === undefined) return pad + '<v' + ka + ' t="null"/>';
    if (typeof v === 'boolean') return pad + '<v' + ka + ' t="boolean">' + (v ? 'true' : 'false') + '</v>';
    if (typeof v === 'number') {
      // NaN / Infinity 写进存档会损坏文件，这里直接拦下并指出字段，便于定位
      if (!isFinite(v)) throw new Error('存档里有无效的数字（' + String(key || '') + ' = ' + String(v) + '）');
      return pad + '<v' + ka + ' t="number">' + (Object.is(v, -0) ? '0' : String(v)) + '</v>';
    }
    if (typeof v === 'string') {
      if (needsJson(v)) return pad + '<v' + ka + ' t="string" enc="json">' + xmlText(JSON.stringify(v)) + '</v>';
      return pad + '<v' + ka + ' t="string">' + xmlText(v) + '</v>';
    }
    if (typeof v !== 'object') return pad + '<v' + ka + ' t="null"/>';
    if (Array.isArray(v)) {
      if (!v.length) return pad + '<v' + ka + ' t="array"/>';
      return pad + '<v' + ka + ' t="array">\n' + v.map(x => encValue(x, undefined, depth + 1)).join('\n') + '\n' + pad + '</v>';
    }
    const keys = Object.keys(v).filter(k => v[k] !== undefined && typeof v[k] !== 'function');
    if (!keys.length) return pad + '<v' + ka + ' t="object"/>';
    return pad + '<v' + ka + ' t="object">\n' + keys.map(k => encValue(v[k], k, depth + 1)).join('\n') + '\n' + pad + '</v>';
  }
  /* 净化：把 NaN / ±Infinity 归零，返回被修正的字段路径。
     存档里只要有一个坏数字，整个文件就写不进去（等于丢进度），
     所以宁可把异常值归零，也不能让保存失败。 */
  function sanitizeNumbers (v, path, out, depth) {
    if (depth > 12) return v;
    if (typeof v === 'number') {
      if (isFinite(v)) return v;
      out.push(path + '=' + String(v));
      return 0;
    }
    if (Array.isArray(v)) {
      for (let i = 0; i < v.length; i++) v[i] = sanitizeNumbers(v[i], path + '[' + i + ']', out, depth + 1);
      return v;
    }
    if (v && typeof v === 'object') {
      Object.keys(v).forEach(k => {
        if (typeof v[k] === 'function') return;
        v[k] = sanitizeNumbers(v[k], path ? path + '.' + k : k, out, depth + 1);
      });
      return v;
    }
    return v;
  }
  App.sanitizeNumbers = function (st) {
    const fixed = [];
    sanitizeNumbers(st, '', fixed, 0);
    return fixed;
  };

  function encodeSave (st) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<!-- 习惯冒险本地存档（自动生成）。修改前请先备份。 -->\n' +
      '<habitica-save format="1" rev="' + Number(st.rev) + '" saveId="' + xmlAttr(String(st.saveId)) +
      '" savedAt="' + Number(st.savedAt || 0) + '">\n' +
      encValue(st, undefined, 1) + '\n' +
      '</habitica-save>\n';
  }
  function decValue (el) {
    const t = el.getAttribute('t');
    if (t === 'null') return null;
    if (t === 'boolean') return el.textContent.trim() === 'true';
    if (t === 'number') {
      const n = Number(el.textContent);
      if (!isFinite(n)) throw new Error('存档里有无效的数字');
      return n;
    }
    if (t === 'string') return el.getAttribute('enc') === 'json' ? JSON.parse(el.textContent) : el.textContent;
    if (t === 'array') return Array.from(el.children).map(decValue);
    if (t === 'object') {
      const o = {};
      Array.from(el.children).forEach(c => {
        const k = c.getAttribute('k');
        if (k === null) throw new Error('存档的对象缺少字段名');
        if (k === '__proto__') return;
        o[k] = decValue(c);
      });
      return o;
    }
    throw new Error('存档里有未知的数据类型：' + t);
  }
  function parseSave (text) {
    if (typeof text !== 'string' || !text.trim()) throw new Error('存档文件为空');
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('XML 格式错误（文件可能被截断或改坏）');
    const root = doc.documentElement;
    if (!root || root.tagName !== 'habitica-save') throw new Error('这不是习惯冒险的存档文件');
    const rev = root.getAttribute('rev');
    if (rev === null || !/^\d+$/.test(rev)) throw new Error('存档缺少版本号');
    const body = Array.from(root.children).find(c => c.tagName === 'v');
    if (!body) throw new Error('存档内容为空');
    const st = decValue(body);
    if (!st || typeof st !== 'object' || Array.isArray(st) || !st.user) throw new Error('存档缺少角色数据');
    st.rev = Number(rev);
    st.saveId = root.getAttribute('saveId') || st.saveId || newSaveId();
    st.savedAt = Number(root.getAttribute('savedAt')) || st.savedAt || 0;
    return normalizeState(st);
  }

  /* ---------- 与本机存档服务通信 ---------- */
  function apiFetch (path, opts) {
    const o = Object.assign({ cache: 'no-store' }, opts || {});
    o.method = String(o.method || 'GET').toUpperCase();
    o.headers = Object.assign({}, o.headers || {});
    if (o.method !== 'GET') o.headers['X-Habitica-Client'] = '1';
    const ms = o.timeout || 8000;
    delete o.timeout;
    if (typeof AbortController !== 'undefined') {
      const ac = new AbortController();
      o.signal = ac.signal;
      setTimeout(() => ac.abort(), ms);
    }
    return fetch(path, o);
  }

  App.fetchMeta = async function () {
    const r = await apiFetch('/api/meta');
    if (!r.ok) throw new Error('存档服务返回 ' + r.status);
    return r.json();
  };

  /* 读取服务端最新存档；损坏时抛出 corrupt 错误（不会覆盖文件） */
  async function pullLatest () {
    const r = await apiFetch('/api/state');
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('读取存档失败（' + r.status + '）');
    const text = await r.text();
    const mtime = Number(r.headers.get('X-Mtime')) || 0;
    let st;
    try { st = parseSave(text); } catch (e) {
      const err = new Error(e.message);
      err.corrupt = true;
      throw err;
    }
    return { state: st, mtime: mtime };
  }

  function adopt (st, mtime) {
    const S = App.storage;
    App.state = st;
    attachUserMethods(st);
    S.rev = st.rev;
    S.mtime = mtime;
    S.savedAt = st.savedAt || 0;
    S.dirty = false;
    S.error = null;
    S.corrupt = false;
  }

  /* 启动时调用：读取存档；文件不存在则创建新角色 */
  App.connect = async function () {
    const meta = await App.fetchMeta();
    App.storage.dataDir = meta.dataDir || '';
    App.storage.file = meta.file || SAVE_FILE;
    if (meta.corrupt) {
      const e = new Error('存档文件结构已损坏');
      e.corrupt = true;
      throw e;
    }
    if (!meta.exists) {
      const st = App.newState();
      st.savedAt = Date.now();
      adopt(st, 0);
      App.storage.rev = 0;
      App.storage.dirty = true;
      App.storage.created = true;
      if (!(await App.flush())) throw new Error(App.storage.error || '无法创建存档文件');
      return 'created';
    }
    const p = await pullLatest();
    if (!p) throw new Error('存档文件在读取时消失，请重试');
    adopt(p.state, p.mtime);
    App.storage.created = false;
    return 'loaded';
  };

  /* ---------- 保存（合并写入、版本校验） ---------- */
  let flushTimer = null, retryTimer = null, pollTimer = null, pollBusy = false;

  App.save = function () {
    if (!App.state) return false;
    App.storage.dirty = true;
    scheduleFlush(120);
    return true;
  };

  function scheduleFlush (ms) {
    if (flushTimer) return;
    flushTimer = setTimeout(() => { flushTimer = null; flushNow(); }, ms);
  }

  function scheduleRetry () {
    if (retryTimer) return;
    retryTimer = setTimeout(() => { retryTimer = null; if (App.storage.dirty) flushNow(); }, 1500);
  }

  async function flushNow () {
    const S = App.storage;
    if (!App.state || S.inFlight || !S.dirty || S.corrupt) return;
    S.inFlight = true;
    S.dirty = false;
    const base = S.rev;
    const st = App.state;
    st.rev = base + 1;
    st.savedAt = Date.now();
    let text;
    try {
      // 先把坏数字归零，避免整个存档写不进去
      const fixed = App.sanitizeNumbers(st);
      if (fixed.length && App.log) {
        App.log.warn('存档', '发现无效数字已归零', { fields: fixed.slice(0, 8), count: fixed.length });
      }
      text = encodeSave(st);
    } catch (e) {
      S.inFlight = false;
      S.error = e.message;
      App.toast('存档编码失败：' + e.message, 'bad', 7000);
      renderStatus();
      return;
    }
    try {
      const r = await apiFetch('/api/state?base=' + base + '&mtime=' + S.mtime, {
        method: 'PUT', body: text, timeout: 10000,
        headers: { 'Content-Type': 'application/xml; charset=utf-8' },
      });
      const j = await r.json().catch(() => ({}));
      S.inFlight = false;
      if (r.ok) {
        S.rev = j.rev;
        S.mtime = j.mtime;
        S.savedAt = st.savedAt;
        S.error = null;
        setOnline(true);
        renderStatus();
        if (S.dirty) scheduleFlush(0);
        return;
      }
      if (r.status === 409) {
        if (App.log) App.log.warn('存档', '写入被拒绝（版本不一致），已改为同步服务端最新存档', { reason: j.reason, base: base, serverRev: j.rev });
        S.dirty = false;
        if (j.reason === 'corrupt') { App.showCorrupt('服务端存档无法读取'); return; }
        await adoptLatest('存档已在其他窗口或外部程序中更新');
        return;
      }
      throw new Error(j.error || ('写入失败（' + r.status + '）'));
    } catch (e) {
      S.inFlight = false;
      S.dirty = true;
      S.error = e.message;
      setOnline(false);
      renderStatus();
      if (App.log) App.log.error('存档', '写入失败，将自动重试', { message: e.message });
      scheduleRetry();
    }
  }

  /* 放弃本窗口的未保存内容，改用服务端最新存档 */
  async function adoptLatest (why, quiet) {
    try {
      const p = await pullLatest();
      if (!p) { App.toast('存档文件已被删除。可在「设置 → 数据与备份」里恢复备份。', 'bad', 8000); return; }
      adopt(p.state, p.mtime);
      App.render();
      renderStatus();
      if (!quiet) App.toast(why + '，已同步为最新存档。刚才未保存的操作请重新做一次。', 'bad', 7000);
    } catch (e) {
      if (e.corrupt) App.showCorrupt(e.message);
      else App.toast('同步存档失败：' + e.message, 'bad', 6000);
    }
  }

  /* 定时检查：连接状态、其他窗口或外部修改 */
  async function pollTick () {
    if (pollBusy || !App.state || App.storage.corrupt) return;
    pollBusy = true;
    try {
      const S = App.storage;
      let meta;
      try { meta = await App.fetchMeta(); }
      catch (e) { S.error = e.message; setOnline(false); return; }
      setOnline(true);
      if (S.inFlight) return;
      if (S.dirty) { flushNow(); return; }
      if (meta.corrupt) { App.showCorrupt('存档文件在运行中被改坏'); return; }
      if (!meta.exists) return;
      if (meta.rev !== S.rev || meta.mtime !== S.mtime) {
        if (App.log) App.log.info('存档', '检测到存档已更新，正在同步', { serverRev: meta.rev, localRev: S.rev });
        await adoptLatest('存档已在其他窗口或外部程序中更新', true);
      }
    } finally {
      pollBusy = false;
    }
  }
  App.syncNow = pollTick;
  App.startSync = function () {
    if (!pollTimer) pollTimer = setInterval(pollTick, POLL_MS);
    window.addEventListener('focus', pollTick);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) pollTick(); });
  };

  App.flush = async function () {
    for (let i = 0; i < 400 && App.storage.inFlight; i++) await sleep(25);
    if (App.storage.dirty && !App.storage.corrupt) await flushNow();
    for (let i = 0; i < 400 && App.storage.inFlight; i++) await sleep(25);
    return !App.storage.dirty && !App.storage.error;
  };

  /* ---------- 连接状态与界面提示 ---------- */
  function setOnline (ok) {
    const S = App.storage;
    if (S.online === ok) { if (!ok) renderOverlay(); return; }
    S.online = ok;
    if (App.log) {
      if (ok) App.log.info('存档', '存档服务已连接');
      else App.log.warn('存档', '存档服务未连接，游戏已暂停，等待自动重连');
    }
    renderOverlay();
    renderStatus();
    if (ok && S.dirty) scheduleFlush(0);
  }

  function renderOverlay () {
    let box = document.getElementById('offline-overlay');
    if (App.storage.online) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'offline-overlay';
      document.body.appendChild(box);
    }
    box.innerHTML = '<div class="offline-card"><h3>存档服务未连接</h3>' +
      '<p>为防止数据丢失，游戏已暂停。请确认 <b>start-game.bat</b> 打开的窗口仍在运行；连接恢复后会自动继续，无需刷新页面。</p>' +
      '<p class="small mut">' + App.esc(App.storage.error || '正在重试…') + '</p></div>';
  }

  function hms (ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
  }

  function renderStatus () {
    const el = document.getElementById('save-status');
    if (!el) return;
    const S = App.storage;
    let text;
    if (!S.online) text = '存档服务未连接（已暂停）';
    else if (S.corrupt) text = '存档文件异常（已暂停写入）';
    else if (S.inFlight || S.dirty) text = '保存中…';
    else text = '已保存 ' + hms(S.savedAt);
    el.textContent = text;
  }
  App.renderStatus = renderStatus;

  /* 存档文件无法读取：暂停写入，让用户选择处理方式 */
  App.showCorrupt = function (why) {
    const S = App.storage;
    S.corrupt = true;
    S.dirty = false;
    renderStatus();
    if (App.log) App.log.error('存档', '存档文件无法读取，已暂停写入', { reason: why || '' });
    App.openModal('存档文件无法读取', '<div class="small" style="line-height:1.9">' +
      '<p>数据文件 <b>' + App.esc(S.file) + '</b> 无法解析（可能被外部程序改坏，或写入时断电）。</p>' +
      '<p>为避免覆盖，游戏已暂停写入。请选择处理方式：</p>' +
      '<div class="col-stack">' +
      '<button class="btn" data-act="corrupt-restore">从备份恢复</button>' +
      '<button class="btn line" data-act="corrupt-new">保留损坏文件，新建角色</button>' +
      '</div>' + (why ? '<p class="small mut">' + App.esc(why) + '</p>' : '') + '</div>');
  };

  /* ---------- 备份、导入、导出、恢复、清空 ---------- */
  async function serverBackup (kind, moveCurrent) {
    const r = await apiFetch('/api/backup?kind=' + encodeURIComponent(kind) + (moveCurrent ? '&move=1' : ''), { method: 'POST' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('创建备份失败（' + r.status + '）');
    const j = await r.json();
    return j.name;
  }

  App.refreshBackups = async function () {
    const r = await apiFetch('/api/backups');
    if (!r.ok) throw new Error('读取备份列表失败（' + r.status + '）');
    const j = await r.json();
    App.backupCache = j.items || [];
    return App.backupCache;
  };

  App.readBackup = async function (name) {
    const r = await apiFetch('/api/backup?name=' + encodeURIComponent(name));
    if (!r.ok) throw new Error('读取备份失败（' + r.status + '）');
    return parseSave(await r.text());
  };

  App.manualBackup = async function () {
    const name = await serverBackup('manual', false);
    if (!name) throw new Error('还没有存档文件可以备份');
    await App.refreshBackups();
    return name;
  };

  /* 用一份存档替换当前存档（导入、恢复、清空共用）。kind 为备份类型；moveCurrent 表示先把当前文件移出 */
  App.applyState = async function (st, kind, opts) {
    const S = App.storage;
    const moveCurrent = !!(opts && opts.moveCurrent);
    if (kind) await serverBackup(kind, moveCurrent);
    const m = await App.fetchMeta();
    S.rev = m.exists && !moveCurrent ? m.rev : 0;
    S.mtime = m.exists && !moveCurrent ? m.mtime : 0;
    st.saveId = (App.state && App.state.saveId) || st.saveId || newSaveId();
    attachUserMethods(st);
    App.state = st;
    S.corrupt = false;
    S.dirty = true;
    S.error = null;
    if (!(await App.flush())) throw new Error(S.error || '写入存档失败');
    App.refreshBackups().catch(function () {});
    return true;
  };

  App.restoreFromBackup = async function (name, fromCorrupt) {
    const st = await App.readBackup(name);
    await App.applyState(st, fromCorrupt ? 'corrupt' : 'restore', { moveCurrent: !!fromCorrupt });
    if (App.arcadeResetRuntime) App.arcadeResetRuntime();
    if (App.log) App.log.info('存档', '已从备份恢复', { name: name });
    if (fromCorrupt) { location.reload(); return st; }
    App.render();
    App.toast('已恢复备份。当前存档已先做备份。', 'ok', 5000);
    return st;
  };

  App.keepCorruptAndNew = async function () {
    const st = App.newState();
    st.savedAt = Date.now();
    await App.applyState(st, 'corrupt', { moveCurrent: true });
    location.reload();
  };

  App.importText = async function (text) {
    let st;
    if (/^\s*</.test(text)) st = parseSave(text);
    else {
      let o;
      try { o = JSON.parse(text); } catch (e) { throw new Error('无法识别的文件（既不是 XML 也不是 JSON）'); }
      if (!o || typeof o !== 'object' || !o.user || !o.user.stats) throw new Error('这不是习惯冒险的存档');
      st = normalizeState(o);
    }
    await App.applyState(st, 'import');
    if (App.arcadeResetRuntime) App.arcadeResetRuntime();
    App.runCron(false);
    App.render();
    return st;
  };

  App.resetSave = async function () {
    if (!App.storage.online) throw new Error('存档服务未连接，无法清空');
    // 实物奖励属于现实世界的自定义清单，不随游戏进度清空：
    // 奖励定义（realGoods）与兑换记录（redeemedGoods）都原样带进新存档。
    const items = (App.state.user && App.state.user.items) || {};
    const keepRealGoods = JSON.parse(JSON.stringify(items.realGoods || []));
    const keepRedeemed = JSON.parse(JSON.stringify(items.redeemedGoods || []));
    const st = App.newState();
    st.user.items.realGoods = keepRealGoods;
    st.user.items.redeemedGoods = keepRedeemed;
    st.savedAt = Date.now();
    await App.applyState(st, 'reset');
    location.reload();
  };

  App.exportXmlFile = function () {
    const text = encodeSave(App.state);
    const blob = new Blob([text], { type: 'application/xml;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'habitica-save-' + new Date().toISOString().slice(0, 10) + '.xml';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    App.state.lastExportAt = Date.now();
    App.save();
    App.toast('已导出 XML 存档文件');
  };

  App.storageInfo = function () {
    const S = App.storage;
    return { online: S.online, rev: S.rev, savedAt: S.savedAt, file: S.file, dataDir: S.dataDir, error: S.error, corrupt: S.corrupt };
  };

  /* 旧版（浏览器存档）转换为 XML 文本，用于迁移页 */
  App.legacyXmlFromBrowser = function () {
    let raw = null;
    try { raw = localStorage.getItem('habitica-local-save-v1'); } catch (e) { return null; }
    if (!raw) return null;
    const st = normalizeState(JSON.parse(raw));
    st.rev = 1;
    st.savedAt = Date.now();
    return encodeSave(st);
  };

  App.normalizeSave = normalizeState;
  App.newState = defaultState;
  App.encodeSave = encodeSave;
  App.parseSave = parseSave;

  /* 页面关闭前：尽量把未写入的内容交给服务端 */
  window.addEventListener('pagehide', function () {
    // 教学进度存在独立文件里，不进主存档；这里单独 flush 一次（带 keepalive）。
    if (typeof App.teachSaveProgress === 'function') {
      try { App.teachSaveProgress(true, { keepalive: true }); } catch (e) { /* 页面正在关闭，忽略 */ }
    }
    const S = App.storage;
    if (!App.state || !S.dirty || S.corrupt || !S.online) return;
    try {
      const st = App.state;
      st.rev = S.rev + 1;
      st.savedAt = Date.now();
      fetch('/api/state?base=' + S.rev + '&mtime=' + S.mtime, {
        method: 'PUT', keepalive: true, body: encodeSave(st),
        headers: { 'Content-Type': 'application/xml; charset=utf-8', 'X-Habitica-Client': '1' },
      }).catch(function () {});
    } catch (e) { /* 页面正在关闭，忽略 */ }
  });

  /* ---------- 工具 ---------- */
  App.uid = () => 't' + Math.random().toString(36).slice(2, 10);
  App.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* 受限富文本：先把所有内容转义（防注入），再放行少量安全标签。
     官方副本文案里带 <br>、<strong> 等排版标签，直接 esc 会显示成字面量。
     只放行白名单内的标签与 <br>，其余一律保持转义。 */
  const RICH_ALLOW = /^(br|\/br|strong|\/strong|em|\/em|b|\/b|i|\/i|p|\/p|u|\/u)$/i;
  App.rich = function (s) {
    return App.esc(s).replace(/&lt;(\/?[a-z][a-z0-9]*)\s*&gt;/gi, function (m, tag) {
      return RICH_ALLOW.test(tag) ? '<' + tag + '>' : m;
    });
  };
  /* 纯文本化：把富文本标签压成空格，用于 title/tooltip 这类不能带标签的地方 */
  App.plain = function (s) {
    return String(s == null ? '' : s)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/?(strong|em|b|i|p|u)\s*>/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  };
  App.gems = () => Math.max(0, Math.floor((App.state.user.balance || 0) * 4));
  App.addGems = n => { App.state.user.balance = (App.state.user.balance || 0) + n / 4; };  App.gp = () => Math.floor(App.state.user.stats.gp);
  App.num = n => Math.round(n || 0).toLocaleString('zh-CN');

  /* 音效与主题列表由 assets.js 提供（原版 15 套官方 mp3） */

  App.toast = function (msg, type, ms) {
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; setTimeout(() => el.remove(), 260); }, ms || 2600);
  };

  App.float = function (text, color, x, y) {
    const el = document.createElement('div');
    el.className = 'floater'; el.textContent = text;
    el.style.color = color || 'var(--ok)';
    el.style.left = (x || window.innerWidth / 2) + 'px';
    el.style.top = (y || 120) + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  };

  /* ---------- 日期与每日结算 ---------- */
  App.dayStartHour = () => Number(App.state.settings.dayStart || 0);
  function startOfDay (ts) {
    const d = new Date(ts); const h = App.dayStartHour();
    const s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, 0, 0, 0);
    if (d.getTime() < s.getTime()) s.setDate(s.getDate() - 1);
    return s.getTime();
  }
  App.nextCronAt = () => startOfDay(clock()) + DAY;
  /* 今天的开始时刻（跟随「一天从几点开始」设置） */
  App.startOfToday = () => startOfDay(clock());
  /* 习惯今天点了几次「+」（减去「−」撤销的）。只认今天的计数，跨过本日开始时间就自动归零。 */
  App.habitTodayCount = t => (Number(t.todayCountAt || 0) >= startOfDay(clock()) ? Math.max(0, Number(t.todayCount || 0)) : 0);
  /* 今日进度 = 今天「已做」占「应做」的比例。
     统计口径：
       · 日记（daily）当天要做的，算一项应做；已完成则算已做
       · 待办（todo）未完成的算应做；今天完成（completedAt 是今天）的算已做
       · 习惯（habit）没有"应做"概念，只按今天点击次数计入已做，不抬高分母
     原实现算的是"今天过了多少时间"，所以看起来一直是固定值。 */
  App.dayProgress = () => {
    const st = App.state;
    if (!st || !Array.isArray(st.tasks)) return 0;
    const now = clock();
    const dayStart = startOfDay(now);
    let should = 0;
    let done = 0;
    st.tasks.forEach(t => {
      if (!t || t.type === 'reward') return;
      if (t.type === 'daily') {
        if (t.deleted) return;               // 已删除：不再计入应做
        if (!App.isDue(t, now)) return;      // 今天不用做
        should++;
        if (t.completed) done++;
      } else if (t.type === 'todo') {
        if (t.completed) {
          // 只算今天完成的待办
          const at = Number(t.completedAt || 0);
          if (at >= dayStart) { should++; done++; }
        } else {
          should++;
        }
      } else if (t.type === 'habit') {
        // 习惯：按今天的点击次数计入已做，不增加分母
        const n = App.habitTodayCount(t);
        if (n > 0) done += Math.min(n, 1);
      }
    });
    if (should <= 0) return done > 0 ? 1 : 0;
    return Math.min(1, Math.max(0, done / should));
  };

  /* 供界面显示的具体数字：已做 / 应做 */
  App.dayProgressDetail = () => {
    const st = App.state;
    if (!st || !Array.isArray(st.tasks)) return { done: 0, should: 0 };
    const now = clock();
    const dayStart = startOfDay(now);
    let should = 0, done = 0;
    st.tasks.forEach(t => {
      if (!t || t.type === 'reward') return;
      if (t.type === 'daily') {
        if (t.deleted) return;
        if (!App.isDue(t, now)) return;
        should++;
        if (t.completed) done++;
      } else if (t.type === 'todo') {
        if (t.completed) {
          const at = Number(t.completedAt || 0);
          if (at >= dayStart) { should++; done++; }
        } else should++;
      }
    });
    return { done, should };
  };

  const DOW = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'];
  App.isDue = function (task, ts) {
    if (task.type !== 'daily') return false;
    const d = new Date(ts);
    if (task.frequency === 'weekly') {
      const rep = task.repeat || {};
      const anyDay = DOW.some(k => rep[k]);
      if (!anyDay) return true;
      return !!rep[DOW[d.getDay()]];
    }
    if (task.frequency === 'monthly') {
      const dom = (task.repeat && task.repeat.dayOfMonth) || [];
      if (!dom.length) return true;
      return dom.indexOf(d.getDate()) >= 0;
    }
    return true;
  };

  /* ISO 周编号（与官方 moment.isoWeek 一致）：用于判断周习惯是否跨周 */
  function isoWeekKey (d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = t.getUTCDay() || 7;          // 周一=1 … 周日=7
    t.setUTCDate(t.getUTCDate() + 4 - dayNum);  // 本周四所在的年份决定 ISO 周
    const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((t - yearStart) / DAY + 1) / 7);
    return t.getUTCFullYear() * 100 + week;
  }

  App.missedDays = function () {
    const last = App.state.lastCron || clock();
    const from = startOfDay(last);
    const to = startOfDay(clock());
    return Math.max(0, Math.round((to - from) / DAY));
  };

  App.runCron = function (silent) {
    const s = App.state, u = s.user;
    const missed = App.missedDays();
    if (App.log) App.log.info('结算', '开始每日结算', { missedDays: missed, silent: !!silent, dayStart: App.dayStartHour(), lastCron: s.lastCron, now: clock() });
    if (missed <= 0) { if (App.log) App.log.debug('结算', '未跨天，跳过结算', { lastCron: s.lastCron, now: clock() }); return false; }
    const msgs = [];
    // 与官方一致：增益字段缺失时补齐；休息（sleep）时不扣血、不回复法力
    u.stats.buffs = Object.assign({ str: 0, int: 0, con: 0, per: 0, stealth: 0, streaks: false }, u.stats.buffs || {});
    const sleeping = !!(u.preferences && u.preferences.sleep);
    let perfect = true, atLeastOne = false;
    let dailyChecked = 0, dailyDueUnchecked = 0;   // 完成比例：决定夜间法力回复
    const dueYesterday = new Set();                // 昨天到期的日记：清单重置时使用

    // 已删除的日记：不参与本次判定（不扣血、不断连击、不计入完美日），结算后清除
    const dailies = s.tasks.filter(t => t.type === 'daily' && !t.group.id && !t.deleted);

    // 副本面板：本次结算的生命损失（漏做日记的惩罚）从零开始统计
    const qStart = u.party.quest;
    if (qStart && qStart.key && qStart.progress) { qStart.progress.lastMissHp = 0; qStart.progress.lastMissCount = 0; }

    // 1) 每日（官方 cron）：昨天到期的日记。完成的计入完成比例；未完成的扣血，潜行可抵消一次
    dailies.forEach(t => {
      const wasDue = App.isDue(t, clock() - DAY);
      if (wasDue) { atLeastOne = true; dueYesterday.add(t); }
      if (t.completed) { dailyChecked += 1; return; }
      if (!wasDue) return;
      // 潜行：抵消这一次漏做（不扣血，也不影响完美日）
      if (u.stats.buffs.stealth > 0) {
        u.stats.buffs.stealth -= 1;
        if (App.log) App.log.info('结算', '潜行抵消一次漏做日记', { task: t.text, stealthLeft: u.stats.buffs.stealth });
        return;
      }
      perfect = false;
      t.streak = 0;   // 漏做会断连击（与官方一致）
      const q = u.party.quest;
      // 清单部分完成：按完成比例计入法力回复（官方 cron 的做法）
      if (t.checklist && t.checklist.length > 0) {
        const frac = t.checklist.filter(i => i.completed).length / t.checklist.length;
        dailyDueUnchecked += 1 - frac;
        dailyChecked += frac;
      } else {
        dailyDueUnchecked += 1;
      }
      const hpBefore = u.stats.hp;
      let delta = 0;
      if (!sleeping) {
        try {
          // 官方 multiDaysCountAsOneDay = true：无论漏了几天，每个日记只按一天结算一次
          delta = HV.ops.scoreTask({ user: u, task: t, direction: 'down', cron: true, times: 1 }) || 0;
        } catch (e) {
          if (App.log) App.log.error('结算', '漏做日记扣分失败', { task: t.text, priority: t.priority, value: t.value, message: e && e.message });
        }
        // 首领战：漏做的日记累计反击（难度低于 1 的任务按优先级折算）
        if (q && q.key && C.quests[q.key] && C.quests[q.key].boss) {
          q.progress.down = (q.progress.down || 0) + Math.abs(delta) * (t.priority < 1 ? t.priority : 1);
        }
      }
      // 生命损失：即使 delta 为 0（清单已完成时），官方规则仍至少扣 1 点，这部分必须统计到面板
      if (q && q.key && q.progress) {
        q.progress.lastMissHp = (q.progress.lastMissHp || 0) + Math.max(0, hpBefore - u.stats.hp);
        q.progress.lastMissCount = (q.progress.lastMissCount || 0) + 1;
      }
      if (App.log) App.log.info('结算', '漏做日记', { task: t.text, priority: t.priority, delta: Math.round(delta * 100) / 100, hp: Math.round(hpBefore) + '→' + Math.round(u.stats.hp), questDown: q && q.progress ? Math.round(q.progress.down || 0) : null, sleeping });
    });

    // 2) 待办（官方 cron）：未完成的待办每天结算后价值下降（变红），不扣血
    s.tasks.forEach(t => {
      if (t.type !== 'todo' || t.completed || (t.group && t.group.id)) return;
      try { HV.ops.scoreTask({ user: u, task: t, direction: 'down', cron: true, times: 1 }); } catch (e) {
        if (App.log) App.log.error('结算', '待办降价失败', { task: t.text, message: e && e.message });
      }
    });

    // 3) 日记新的一天重新开始：完成过或漏做过的，清单勾选清空（官方规则）
    dailies.forEach(t => {
      if (t.completed || dueYesterday.has(t)) (t.checklist || []).forEach(i => { i.completed = false; });
      t.completed = false;
    });

    // 4) 习惯（官方 processHabits）：计数器按频率重置（每天 / 跨周 / 跨月）；单向习惯每天价值减半
    // 删除过的习惯与日记：删除当天仍保留显示、占用名额，隔日结算时清除（名额随之释放）
    s.tasks = s.tasks.filter(t => !((t.type === 'habit' || t.type === 'daily') && t.deleted));
    const nowD = new Date(clock()), thenD = new Date(clock() - missed * DAY);
    const resetWeekly = isoWeekKey(nowD) !== isoWeekKey(thenD);
    const resetMonthly = nowD.getFullYear() * 12 + nowD.getMonth() !== thenD.getFullYear() * 12 + thenD.getMonth();
    s.tasks.forEach(t => {
      if (t.type !== 'habit') return;
      const reset = t.frequency === 'daily' || (t.frequency === 'weekly' && resetWeekly) || (t.frequency === 'monthly' && resetMonthly);
      if (reset) { t.counterUp = 0; t.counterDown = 0; }
      if (t.up === false || t.down === false) t.value = Math.abs(t.value) < 0.1 ? 0 : t.value / 2;
    });

    // 5) 完美日（官方 cron）：所有到期日记都完成 → 次日力/智/感/体各 +ceil(等级/2)；否则增益清零
    if (atLeastOne && perfect) {
      u.achievements.perfect = (u.achievements.perfect || 0) + 1;
      const v = Math.ceil(Math.min(u.stats.lvl, 100) / 2);
      u.stats.buffs = { str: v, int: v, con: v, per: v, stealth: 0, streaks: false };
    } else {
      u.stats.buffs = { str: 0, int: 0, con: 0, per: 0, stealth: 0, streaks: false };
    }

    // 6) 夜间法力回复（官方 cron）：max(10, 10% 最大法力) × 完成比例；没有到期日记时视为全部完成
    if (!sleeping) {
      if (dailyDueUnchecked === 0 && dailyChecked === 0) dailyChecked = 1;
      const maxMP = HV.statsComputed(u).maxMP;
      u.stats.mp = Math.min(maxMP, u.stats.mp + Math.max(10, 0.1 * maxMP) * dailyChecked / (dailyDueUnchecked + dailyChecked));
    }

    // 7) 登录签到：使用官方的发放函数（装备、药水、食物、背景等）
    s.loginIncentives = (s.loginIncentives || 0) + 1;
    const inc = C.loginIncentives[String(s.loginIncentives)];
    if (inc) {
      try {
        u.purchased = u.purchased || {};
        u.purchased.background = u.purchased.background || {};
        if (typeof inc.assignReward === 'function') inc.assignReward(u);
        else (inc.reward || []).forEach(r => App.grantReward(r));
        msgs.push('连续签到 ' + s.loginIncentives + ' 天，获得奖励');
      } catch (e) {
        if (App.log) App.log.error('结算', '登录奖励发放失败', { day: s.loginIncentives, message: e && e.message });
      }
    }

    // 5) 副本结算：首领反击 / 完成判定
    const questMsg = App.settleQuest();
    if (questMsg) msgs.push(questMsg);
    // 6) 死亡判定
    if (u.stats.hp <= 0) {
      const lostGp = Math.floor(u.stats.gp * 0.1);
      u.stats.gp = Math.max(0, u.stats.gp - lostGp);
      u.stats.exp = 0;
      u.stats.lvl = Math.max(1, u.stats.lvl - 1);
      u.stats.hp = HV.maxHealth;
      u.achievements.deaths = (u.achievements.deaths || 0) + 1;
      msgs.push('你倒下了，损失 ' + lostGp + ' 金币并降了一级');
    }

    s.lastCron = clock();
    s.lastLogin = clock();
    // 结算会直接写 perfect / royallyLoyal 等进度成就，末尾统一检查发奖，
    // 否则要等下一次打分/购买才补发 +100 宝石。checkAchievements 内部会 save。
    App.checkAchievements();
    App.save();
    if (App.log) {
      App.log.info('结算', '结算完成', {
        msgs,
        lvl: u.stats.lvl,
        hp: Math.round(u.stats.hp),
        exp: Math.round(u.stats.exp),
        gp: Math.round(u.stats.gp),
        quest: u.party.quest.key,
        questUp: Math.round(u.party.quest.progress.up || 0),
        questDown: Math.round(u.party.quest.progress.down || 0),
      });
    }
    if (!silent) {
      App.toast(missed > 1 ? '结算了 ' + missed + ' 天的进度' : '新的一天，日记已重置', 'ok');
      msgs.forEach(m => App.toast(m));
    }
    return true;
  };

  /* 奖励发放（签到、副本等） */
  App.grantReward = function (r) {
    const u = App.state.user;
    if (!r) return;
    if (r.type === 'gear') { u.items.gear.owned[r.key] = true; }
    else if (r.type === 'egg') { u.items.eggs[r.key] = (u.items.eggs[r.key] || 0) + 1; }
    else if (r.type === 'hatchingPotion') { u.items.hatchingPotions[r.key] = (u.items.hatchingPotions[r.key] || 0) + 1; }
    else if (r.type === 'food') { u.items.food[r.key] = (u.items.food[r.key] || 0) + 1; }
    else if (r.type === 'quest') { u.items.quests[r.key] = (u.items.quests[r.key] || 0) + 1; }
    else if (r.type === 'customization') { u.achievements.customizations = u.achievements.customizations || {}; u.achievements.customizations[r.key] = true; }
    else if (r.type === 'gold') { u.stats.gp += r.amount || 0; }
    else if (r.type === 'gems') { App.addGems(r.amount || 0); }
  };

  /* ---------- 结算后处理 ---------- */
  App.afterScore = function (task, direction, opts) {
    const u = App.state.user;
    // 升级与上限
    const before = { lvl: u.stats.lvl, hp: u.stats.hp };
    try {
      HV.fns.updateStats(u, { hp: u.stats.hp, gp: u.stats.gp, exp: u.stats.exp });
    } catch (e) {}
    if (u.stats.lvl > before.lvl) {
      App.sound('level');
      if (App.log) App.log.info('角色', '升级', { from: before.lvl, to: u.stats.lvl, points: u.stats.points, exp: Math.round(u.stats.exp) });
      App.toast('升级！现在是 ' + u.stats.lvl + ' 级，获得 1 点属性点', 'gold', 4000);
      u.achievements.level = u.stats.lvl;
    }
    // 掉落
    if (direction === 'up' && !opts.cron) {
      try { HV.fns.randomDrop(u, { task }); } catch (e) {}
      const d = u._tmp && u._tmp.drop;
      if (d) {
        App.sound('drop');
        if (App.log) App.log.info('任务', '掉落物品', { type: d.type, key: d.key, name: App.itemName(d.type, d.key) });
        App.toast('掉落：' + App.itemName(d.type, d.key), 'gold', 3600);
      }
    }
    // 成就检查
    App.checkAchievements();
    // 副本进度与完成判定
    try { if (App.questAfterScore) App.questAfterScore(task, direction); } catch (e) {}
    App.save();
  };

  /* 通知与状态文字 */
  App.itemName = function (type, key) {
    try {
      if (type === 'Egg') return C.eggs[key].text();
      if (type === 'HatchingPotion') return C.hatchingPotions[key].text();
      if (type === 'Food') return C.food[key].text();
      if (type === 'Quest') return C.quests[key].text();
      if (type === 'gear') return C.gear.flat[key] ? C.gear.flat[key].text() : key;
    } catch (e) {}
    return key;
  };
  App.gearItem = key => (C.gear.flat && C.gear.flat[key]) || null;
  App.questData = key => C.quests[key] || null;

  /* 成就：使用官方判定 */
  /* 离线版无法完成、需要隐藏的成就：
     · partyUp / partyOn      需要多人组队
     · joinedGuild            需要公会
     · joinedChallenge        需要挑战系统
     · invitedFriend          需要邀请好友
     · contributor            需要向官方贡献代码/美术
     这些在离线单机版里没有任何达成途径，留在列表里只会让人以为漏了什么。 */
  const HIDDEN_ACHIEVEMENTS = new Set([
    'partyUp', 'partyOn', 'joinedGuild', 'joinedChallenge', 'invitedFriend', 'contributor',
    // 按用户要求去掉：六张贺卡相关的成就，以及「帮助Habitica发展壮大」（填写官方问卷）
    'greetingCards', 'thankyouCards', 'birthdayCards', 'congratsCards', 'getwellCards', 'goodluckCards',
    'habitSurveys',
    // 按用户要求去掉：季节专家（完成春季和冬季副本）
    'seasonalSpecialist',
  ]);
  // 按用户要求整组去掉：节日活动（seasonal）
  const HIDDEN_GROUPS = new Set(['seasonal']);

  App.achievementGroups = function () {
    let groups;
    try { groups = HV.achievements.getAchievementsForProfile(App.state.user, 'zh'); } catch (e) { return {}; }
    HIDDEN_GROUPS.forEach(g => { delete groups[g]; });
    // 过滤掉无法完成的成就
    Object.keys(groups).forEach(g => {
      const list = groups[g].achievements;
      if (!list) return;
      Object.keys(list).forEach(k => {
        if (HIDDEN_ACHIEVEMENTS.has(k)) delete list[k];
      });
    });
    // 离线版自定义成就：涅槃重生。判定是在商店里使用过一次重生之球（shop.js 的 doRebirthOrb 会累加 rebirths）
    const rebirths = Number((App.state.user.achievements || {}).rebirths) || 0;
    groups.special = groups.special || { label: 'Special', achievements: {} };
    groups.special.achievements.rebirthOrb = {
      key: 'rebirthOrb', title: '涅槃重生', text: '在商店里使用一次重生之球，即可完成。',
      icon: 'rebirth_orb', index: 1, earned: rebirths >= 1,
      value: Math.min(rebirths, 1), optionalCount: 1,
    };
    /* 驯兽师 / 坐骑师 / 大三元：官方按「固定 90 只普通宠物或坐骑」判定，离线版图鉴远超 90 且很多无法集齐，
       改为「全图鉴里累计拥有过任意 90 只」：宠物放生（-1）或进化成坐骑也算曾经拥有；坐骑看 mounted。
       大三元 = 宠物与坐骑都各自满 90。这里直接覆盖官方成就对象，文案、进度条与解锁提示会一起跟着变。 */
    const u = App.state.user;
    const items = (u.items || {});
    const pets = items.pets || {};
    const mounts = items.mounts || {};
    const petHad = k => Number(pets[k]) > 0 || pets[k] === -1 || mounts[k] === true;
    const mountHad = k => mounts[k] === true;
    const petCount = Object.keys(C.petInfo || {}).filter(petHad).length;
    const mountCount = Object.keys(C.mountInfo || {}).filter(mountHad).length;
    const TARGET = 90;
    const stable = ((groups.basic || {}).achievements) || {};
    const override = (key, text, count) => {
      const a = stable[key];
      if (!a) return;
      a.text = text;
      a.value = Math.min(count, TARGET);
      a.optionalCount = TARGET;
      a.earned = count >= TARGET;
    };
    override('beastMaster', '已找到任意 90 只宠物（曾经拥有过即可，放生或进化也算）', petCount);
    override('mountMaster', '已驯服任意 90 只坐骑（曾经拥有过即可）', mountCount);
    override('triadBingo', '已找到任意 90 只宠物并驯服任意 90 只坐骑（曾经拥有过即可）', Math.min(petCount, mountCount));
    /* 离线版调整了口径的成就，文案要跟着改，否则界面仍显示官方的 500 天 / 21 天 / 二次孵化 / 所有副本宠物。 */
    const textOf = {
      royallyLoyal: '连续签到 30 天即可完成。',
      streak: '每完成一次为期 7 天的任务连击获得 1 次。',
      roughRider: '点亮对应图鉴：仙人掌、刺猬、岩石 × 全部基础颜色，曾经拥有过即可，无需二次孵化。',
      boneToPick: '用骸骨药水点亮所有可获得的基础宠物与副本宠物图鉴（不含机器人）。',
    };
    Object.keys(textOf).forEach(k => { if (stable[k]) stable[k].text = textOf[k]; });
    if (stable.streak) stable.streak.title = (stable.streak.value || 0) + '次7天连击成就';
    return groups;
  };
  /* 成就奖励：每解锁一个成就发 100 宝石。
     幂等键复用 _seen_<成就键>：normalizeState 读档时已把旧存档获得的成就静默标记，
     所以老成就不会在升级后一次性补发；只有本次真正新解锁的才发奖并弹提示。
     addAchievement 与这里的进度类成就都走 awardAchievement，保证提示与发奖一致。 */
  /* ---------- 本地成就推导 ----------
     官方规则库有一部分成就由 Habitica 服务端写入，离线版没有服务端；这里按存档里已有的事实
     做一次幂等推导，把结果写回 achievements。checkAchievements() 每次都会调用，所以
     完成任务、结算、购买、孵化、开箱之后都能及时点亮，且不会重复发奖（_seen_ 幂等）。
       · 副本系列：完成 questSeriesAchievements 清单内全部副本
       · 终极装备：交官方 ultimateGear(user) 判定四职业最后一档
       · 极度忠诚 / 连击：离线版把签到 500 天改为 30 天、21 天连击改为 7 天
       · 狂野骑士 / 拾骨魔咒：改为「点亮对应图鉴」，不再要求二次孵化或不可得的 Robot 蛋 */
  App.localAchievementDerive = function () {
    const s = App.state, u = s && s.user;
    if (!u) return 0;
    const ach = u.achievements = u.achievements || {};
    const quests = ach.quests || {};
    const pets = (u.items && u.items.pets) || {};
    const mounts = (u.items && u.items.mounts) || {};
    // 「点亮图鉴」= 曾经拥有过：宠物在栏、放生(-1)、或已进化成坐骑都算
    const had = k => Number(pets[k]) > 0 || pets[k] === -1 || mounts[k] === true;
    let changed = 0;
    const mark = k => { if (!ach[k]) { ach[k] = true; changed++; } };

    // 1) 副本系列成就（规则库只把 questSeriesAchievements 用于展示清单，没有写入逻辑）
    Object.keys(C.questSeriesAchievements || {}).forEach(k => {
      if (ach[k]) return;
      const list = C.questSeriesAchievements[k] || [];
      if (list.length && list.every(q => Number(quests[q]) > 0)) mark(k);
    });

    // 2) 四职业终极装备：官方 ultimateGear 会写 achievements.ultimateGearSets[klass]
    try { if (HV.fns && HV.fns.ultimateGear) HV.fns.ultimateGear(u); } catch (e) {
      if (App.log) App.log.warn('成就', '终极装备判定失败', { message: e && e.message });
    }

    // 3) 极度忠诚：连续签到 30 天（原版 500 天）
    if (Number(s.loginIncentives || 0) >= 30) mark('royallyLoyal');

    // 4) 连击成就：7 天一档（原版 21 天）。按所有任务的最大连击推导，官方 ops 的 21 天写入已在 tasks.js 回滚
    const maxStreak = (s.tasks || []).reduce((m, t) => Math.max(m, Number(t && t.streak) || 0), 0);
    const target = Math.floor(maxStreak / 7);
    if (target > (Number(ach.streak) || 0)) { ach.streak = target; changed++; }

    // 5) 狂野骑士：点亮 Cactus/Hedgehog/Rock × 全部基础颜色的图鉴即可，不必二次孵化
    const rough = (C.animalSetAchievements || {}).roughRider;
    if (rough && rough.species && !ach.roughRider) {
      const colors = Object.keys(C.dropHatchingPotions || {});
      const keys = rough.species.reduce((a, sp) => a.concat(colors.map(c => sp + '-' + c)), []);
      if (keys.length && keys.every(had)) mark('roughRider');
    }

    // 6) 拾骨魔咒：骸骨药水 × 所有可获得的基础/副本宠物；Robot 蛋在本版本没有正常渠道，剔除
    const skel = (C.petSetCompleteAchievs || []).find(r => r.petAchievement === 'boneToPick');
    if (skel && !ach.boneToPick) {
      const eggs = Object.keys(C.dropEggs || {}).concat(Object.keys(C.questEggs || {})).filter(e => e !== 'Robot');
      const keys = eggs.map(e => e + '-' + skel.color);
      if (keys.length && keys.every(had)) mark('boneToPick');
    }
    return changed;
  };

  App.ACH_GEM_REWARD = 100;
  App.checkAchievements = function () {
    App.localAchievementDerive();
    const groups = App.achievementGroups();
    let unlocked = 0;
    Object.keys(groups).forEach(g => {
      // 用成就键（字段名）做标记与查找；官方成就对象没有 key 字段，不能用 a.key
      Object.keys(groups[g].achievements || {}).forEach(k => {
        const a = groups[g].achievements[k];
        if (a.earned && awardAchievement(App.state, k, a.title || achievementTitle(k), true)) unlocked++;
      });
    });
    if (unlocked) App.save();
    // 图鉴点亮奖励与成就共用检查时机：完成任务、购买、孵化、开箱后都会走到这里
    if (typeof App.checkCodexRewards === 'function') App.checkCodexRewards();
  };

  /* 自动存档 */
  App.markDirty = function () { App.save(); };

})();
