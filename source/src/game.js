/* ================= 游戏厅：拼音祖玛 =================
   保留 Zuma 的轨道运动、球链推挤、反向合拢和射击插入思路；渲染与配对规则重写。
   - 声母球 + 韵母球相邻组成合法音节即消除（顺序不限），不使用原有的同色三连。
   - 仅使用本地 SVG 素材与内置拼音表；拼音关联条目来自一年级语文题库。
   - 进度存主存档 state.arcade，重载保留；切页/失焦停止 RAF，不吞掉宿主整页重绘。
   - 原项目：https://github.com/lin-ting-yu/Zuma；来源与许可未在其仓库中明确声明。
*/
(function () {
  const A = window.App;
  const W = 1200, H = 800, DIAMETER = 58, RADIUS = 29;
  const PLAYER = { x: 550, y: 400 };
  const PATH = 'M197.519,19.289C158.282,84.171,101.52,201.053,92.5,345.418c-6.6,105.632,47,236.043,159,295.679s338.566,101.881,547,64.404c199-35.781,312.016-164.676,313-266c1-103-34-221.816-200-278.044c-142.542-48.282-346.846-37.455-471,31.044c-116,64-154.263,213.533-81,304.619c92,114.381,410,116.381,476,2.891c62.975-108.289-40-203.51-158-206.51';
  // 一年级拼读范围：常见可发音音节白名单，判定方式为「声母球 base + 韵母球 base」直接拼接。
  // 声调不参与消除判定；y/w 是特殊规则入口，独立在下面验证。
  // 白名单按一年级常见音节罗列，含介音的三拼音节（如 miao、jia）在关卡字母池下不会命中；
  // fo 虽是常见音节，按入门教学约定由 BLOCKED 排除。
  const PRONOUNCEABLE = new Set((
    'ba bo bi bu bai bei bao bie ban ben bang beng ' +
    'pa po pi pu pai pei pou pie pan pen pang peng ' +
    'ma mo me mi mu mai mei mao mou miao man men min ming mang meng ' +
    'fa fo fei fou fan fen fang feng ' +
    'da de di du dai dei dao die dou diu duan dui dun dian ding dong ' +
    'ta te ti tu tai tao tou tuo tuan tun tui tian tang teng ting tong ' +
    'na ne ni nu nü nuo nai nei nao niu nuan nong nian nang ning ' +
    'la le li lu lü lei lao lie liao liu ling ' +
    'ga ge gu gai gei gao gou guo gui guan guang gang geng gong ' +
    'ka ke ku kai kei kao kou kuo kuai kuan kuang kang keng kong ' +
    'ha he hu hai hei hao hou huo huai huan huang hang heng hong ' +
    'ji ju jia jie jiao jiu jian jin jing jiang jiong ' +
    'qi qu qia qie qiao qiu qian qin qing qiang qiong ' +
    'xi xu xia xie xiao xiu xian xin xing xiang xiong ' +
    'za ze zi zu zai zei zao zou zuo zuan zun zang zeng zong ' +
    'ca ce ci cu cai cao cou cuo cuan cun cang ceng cong ' +
    'sa se si su sai sao sou suo suan sun sang seng song ' +
    'zha zhe zhi zhu zhai zhei zhao zhou zhuo zhuan zhun zhuang zhang zheng zhong ' +
    'cha che chi chu chai chao chou chuo chuan chun chuang chang cheng chong ' +
    'sha she shi shu shai shei shao shou shuo shuan shun shuang shang sheng ' +
    're ri ru ruan ruo rui ran ren rang reng rong ' +
    'ya yo yu ye yue you yan yuan yin yun yang ying yong ' +
    'wa wo wu wai wei wan wen wang weng'
  ).split(/\s+/));
  const BLOCKED = new Set(['fo']);

  const LEVELS = [
    // final 池为“本关所有声母均可配对”的交集，禁止出现无合法配对的字母；
    // 由 tools/test_game_rules.mjs 全量断言，新增/调整关卡时必须重跑。
    // topic 是预留的教学题库关联 ID，当前不参与游戏逻辑。
    { name: '第一站·声母伙伴', initial: ['b','p','m','f'], final: ['a','ei','an','en','ang','eng'], total: 48, start: 18, topic: 'T-9e856aa41a04a4', hint: 'b p m f', speed: 40 },
    { name: '第二站·舌尖旅行', initial: ['d','t','n','l'], final: ['a','e','i','u','ao','ing'], total: 54, start: 20, topic: 'T-8992426232bfed', hint: 'd t n l', speed: 43 },
    { name: '第三站·花园aoe', initial: ['g','k','h'], final: ['a','e','u','ai','ei','ao','ou','ang','eng','ong'], total: 60, start: 22, topic: 'T-82e0b3cabdc431', hint: 'g k h', speed: 46 },
    { name: '第四站·ü的小秘密', initial: ['j','q','x'], final: ['i','u','ü','iu','ie','in','ing'], total: 66, start: 24, topic: 'T-54748e34ef84b9', hint: 'j q x · ü', speed: 49 },
    { name: '第五站·平翘舌挑战', initial: ['z','c','s','zh','ch','sh','r'], final: ['e','i','u','ang','eng'], total: 72, start: 26, topic: 'T-04f30c0f57164d', hint: 'z c s · zh ch sh r', speed: 52 },
    { name: '第六站·拼音大冒险', initial: ['b','p','m','f','d','t','n','l'], final: ['a'], total: 80, start: 28, topic: 'T-3b8b9d2153e2fa', hint: '声母 + 韵母 a', speed: 55 },
    { name: '第七站·综合音节', initial: ['z','c','s','zh','ch','sh','r','y','w'], final: ['u','ang'], total: 80, start: 28, topic: 'T-3b8b9d2153e2fa', hint: '声母 + u / ang', speed: 58 },
  ];
  const COLORS = ['#ef906e','#71c2af','#9a8ae1','#f1ca69','#77aee8','#e492ad'];
  const SHOT_COOLDOWN = 120;   // ms，防止连点/自动脚本在同一帧内连发
  const CHAIN_INTERVAL = 120;  // ms，断口连锁逐对播放，避免一帧清空一大片
  const START_CHAIN = 15;      // 开局快速形成约 15 球的连续队伍，不瞬间铺到右侧
  const START_SPEED = 450;     // px/s，约 2 秒形成 15 球；形成队伍后恢复关卡正常速度
  const SPAWN_CLEARANCE = 6;   // 球距达到直径＋安全余量时即可补下一颗，无逐颗停顿计时
  // 发射速度倍数（相对原始手感）：原公式等效 speed²×4/30 px/s，×3 后约为 640~1350 px/s。
  const SHOT_SPEED_MULTIPLIER = 3;
  const SHOT_STEP_RATIO = SHOT_SPEED_MULTIPLIER / 30;
  let view = 'home', levelIndex = 0, engine = null, raf = 0;
  let canvas = null, ctx = null, path = null, pathLen = 0;
  let path2d = null;
  let lastTime = 0, collapsed = '', lastShotAt = -Infinity;
  let debugExport = null, ammoStyleCache = null, aimStyleCache = null, syncPending = false;
  /* ---------- 诊断日志 ----------
     统一走 log.js 的 A.log：模块名固定「祖玛」，随主日志每 1s 追加到 data/logs/game-日期.log。
     只记事件/状态节点，不逐帧记录；异常时附最近事件轨迹，便于验收后直接看日志复现。 */
  const LOG_MODULE = '祖玛';
  let runSeq = 0, runId = 0;
  const recentTrail = [];
  function zs (extra) {
    const e = engine;
    return Object.assign({
      run: runId, lv: levelIndex + 1,
      chain: e ? e.chain.length : null, spawned: e ? e.spawned : null, total: e ? e.total : null,
      score: e ? e.score : null, cleared: e ? e.cleared : null,
      paused: e ? e.paused : null, result: e ? e.result : null,
    }, extra || {});
  }
  function zlog (level, event, data) {
    try {
      recentTrail.push(event);
      if (recentTrail.length > 24) recentTrail.shift();
      const payload = zs(data);
      if (A.log && typeof A.log[level] === 'function') A.log[level](LOG_MODULE, event, payload);
      else if (typeof A.log === 'function') A.log(level, LOG_MODULE, event, payload);
    } catch (err) { /* 日志绝不影响游戏 */ }
  }
  function zerr (event, err, extra) {
    zlog('error', event, Object.assign({
      message: err && err.message ? String(err.message) : String(err),
      stack: err && err.stack ? String(err.stack).split('\n').slice(0, 5).join(' | ') : null,
      trail: recentTrail.slice(-20).join('>'),
    }, extra || {}));
  }
  function ballLabel (b) { return b ? b.kind + ':' + b.base : '-'; }

  const SAMPLE_STEP = 4;                 // 轨道点表步长（px），避免每帧对每颗球做 SVG 路径测量
  let pathSamples = [], trackLayer = null;

  function samplePath () {
    // 这里必须是真实的 SVG 路径测量：pointAt() 依赖本表，不能用它来填充本表。
    pathSamples = [];
    for (let l = 0; l < pathLen; l += SAMPLE_STEP) {
      const p = path.getPointAtLength(l);
      pathSamples.push({ x: p.x, y: p.y, l });
    }
    const end = path.getPointAtLength(pathLen);
    pathSamples.push({ x: end.x, y: end.y, l: pathLen });
  }
  function pointAt (len) {
    const n = pathSamples.length;
    if (!n) return { x: 0, y: 0 };
    if (n < 2) return { x: pathSamples[0].x, y: pathSamples[0].y };
    const l = Math.max(0, Math.min(pathLen, len));
    const i = Math.min(n - 2, Math.max(0, Math.floor(l / SAMPLE_STEP)));
    const a = pathSamples[i], b = pathSamples[Math.min(n - 1, i + 1)];
    const t = b.l > a.l ? (l - a.l) / (b.l - a.l) : 0;
    return { x: a.x + (b.x-a.x)*t, y: a.y + (b.y-a.y)*t };
  }
  function buildTrackLayer () {
    // 轨道与洞口是静态的，缓存到离屏画布，每帧只需一次 drawImage。
    try {
      const c = document.createElement('canvas');
      if (!c || typeof c.getContext !== 'function') return null;
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      if (!g) return null;
      g.lineCap='round'; g.lineJoin='round';
      g.strokeStyle='rgba(0,0,0,.32)'; g.lineWidth=76; g.stroke(path2d);
      g.strokeStyle='rgba(93,153,117,.95)'; g.lineWidth=68; g.stroke(path2d);
      g.strokeStyle='rgba(174,219,160,.85)'; g.lineWidth=4; g.setLineDash([11,12]); g.stroke(path2d); g.setLineDash([]);
      const end = pointAt(pathLen), start = pointAt(0);
      g.fillStyle='rgba(25,30,24,.9)'; g.beginPath(); g.arc(end.x,end.y,38,0,Math.PI*2); g.fill();
      g.fillStyle='#eee'; g.font='bold 20px Arial'; g.textAlign='center'; g.fillText('终点',end.x,end.y+5);
      g.fillStyle='#182f20'; g.beginPath(); g.arc(start.x,start.y,30,0,Math.PI*2); g.fill();
      return c;
    } catch (err) { return null; }
  }

  function defaultArcade () {
    return { version: 1, unlocked: 1, completed: {}, best: {}, totalCleared: 0, totalScore: 0, lastLevel: 0 };
  }
  function cleanLevelMap (obj, numeric) {
    const out = {};
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
    Object.keys(obj).forEach(k => {
      const i = Number(k);
      // 只保留合法关卡索引，避免脏存档让 clearCount() 或 best() 读出越界/非数值内容。
      if (!Number.isInteger(i) || i < 0 || i >= LEVELS.length) return;
      out[i] = numeric ? Math.max(0, Number(obj[k]) || 0) : !!obj[k];
    });
    return out;
  }
  A.arcadeNormalize = function (s) {
    if (!s || typeof s !== 'object') return;
    const a = s.arcade;
    if (!a || typeof a !== 'object' || Array.isArray(a)) { s.arcade = defaultArcade(); return; }
    a.version = 1;
    a.unlocked = Math.max(1, Math.min(LEVELS.length, Math.floor(Number(a.unlocked) || 1)));
    a.completed = cleanLevelMap(a.completed, false);
    a.best = cleanLevelMap(a.best, true);
    ['totalCleared','totalScore','lastLevel'].forEach(k => { a[k] = Math.max(0, Number(a[k]) || 0); });
    a.lastLevel = Math.min(LEVELS.length - 1, Math.floor(a.lastLevel));
    // 奖励内容暂缓：旧存档中的宝石档位字段不再读写，保持原样不迁移。
    if ('gemTiers' in a) { a.gemTiers = Math.max(0, Math.floor(Number(a.gemTiers) || 0)); }
  };
  function arcade () {
    if (!A.state.arcade) A.state.arcade = defaultArcade();
    return A.state.arcade;
  }
  function levelUnlocked (i) { return i < arcade().unlocked; }
  function best (i) { return Math.max(0, Number(arcade().best[i] || 0)); }
  function clearCount () { return Object.keys(arcade().completed).filter(k => arcade().completed[k]).length; }
  function saveNow () { A.save(); }
  A.pinyinPairOK = function (a, b) {
    const one = a && a.kind, two = b && b.kind;
    if (!one || !two || one === two) return false;
    const initial = one === 'initial' ? a.base : b.base;
    const fin = one === 'final' ? a.base : b.base;
    if (!initial || !fin) return false;
    const syllable = initial + fin;
    if (/^[jqx]$/.test(initial) && (fin === 'o' || fin === 'a')) return false;
    if (/^[zcsr]$/.test(initial) && fin === 'ü') return false;
    // j/q/x 与 un 组合不能直接写成一个合法教学音节。
    if ((initial === 'j' || initial === 'q' || initial === 'x') && fin === 'un') return false;
    // w 与白名单同源判定，避免漏掉 wen/weng，也避免绕过 BLOCKED。
    if (initial === 'w') return PRONOUNCEABLE.has(syllable) && !BLOCKED.has(syllable);
    if (initial === 'y' && ['an','ang'].includes(fin)) return true;
    if ((initial === 'j' || initial === 'q' || initial === 'x') && fin === 'ü') return true;
    return PRONOUNCEABLE.has(syllable) && !BLOCKED.has(syllable);
  };
  A.pinyinSyllable = function (a, b) {
    const one = a && a.kind, two = b && b.kind;
    if (!one || !two || one === two || !a.base || !b.base) return '';
    if (one === 'initial') return a.base + b.base;
    return b.base + a.base;
  };

  function shuffle (arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  function randomOf (arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function newBall (kind, text) {
    return { kind, base: text, color: COLORS[Math.floor(Math.random() * COLORS.length)],
      x: PLAYER.x, y: PLAYER.y, p: 0 };
  }
  function chosenInitials (lv) {
    const out = [];
    const take = Math.min(5, lv.initial.length);
    const bag = shuffle(lv.initial);
    for (let i = 0; i < take; i++) out.push(bag[i]);
    if (!out.includes('b') && lv.initial.includes('b')) out[0] = 'b';
    return out;
  }
  function starterMarbles (lv) {
    // 声韵严格交替，长度恰为 lv.start。关卡池由 validateLevels 保证任意声韵组合都可配对，
    // 所以链上必然存在可配对邻接；开局不自动清空由「消除只由射击插入触发」保证。
    const out = [];
    const initials = chosenInitials(lv);
    for (let i = 0; i < lv.start; i++) {
      const kind = i % 2 === 0 ? 'initial' : 'final';
      out.push(newBall(kind, kind === 'initial' ? randomOf(initials) : randomOf(lv.final)));
    }
    return out;
  }
  function makeShooterBall (kind) {
    const lv = LEVELS[levelIndex];
    const chain = engine && engine.chain;
    if (chain && chain.length) {
      // 单类型残链时总是补反类型；不要按原类型随机，否则只能把无法配对的球射出屏外。
      const target = randomOf(chain);
      const wanted = target.kind === 'initial' ? 'final' : 'initial';
      const options = (wanted === 'initial' ? lv.initial : lv.final)
        .filter(x => A.pinyinPairOK({kind: wanted, base: x}, target));
      if (options.length) return newBall(wanted, randomOf(options));
    }
    if (!kind) kind = Math.random() < 0.5 ? 'initial' : 'final';
    if (kind === 'initial') return newBall('initial', randomOf(chosenInitials(lv)));
    return newBall('final', randomOf(lv.final));
  }
  A.validateLevels = function () {
    // 与关卡注释的语义一致：任意声母 × 任意韵母都必须可配对。
    // 只看「每行/每列至少一个」会放过 [b,j]×[a,ü] 这类含死组合的池。
    const errors = [];
    LEVELS.forEach((lv, i) => {
      lv.initial.forEach(initial => lv.final.forEach(fin => {
        if (!A.pinyinPairOK({kind:'initial',base:initial},{kind:'final',base:fin})) {
          errors.push(`第${i+1}关 ${initial}+${fin} 无合法音节`);
        }
      }));
    });
    return errors;
  };
  // 这里的 throw 会中断 build.mjs 拼接的整个 <script>（app.js 也在同一块里），导致全应用白屏；
  // 改为记录错误并由界面降级提示，绝不阻断宿主其它模块。
  const levelErrors = A.validateLevels();
  A.arcadeLevelErrors = levelErrors;
  if (levelErrors.length) {
    console.error('[拼音祖玛] 关卡字母池存在无法消除组合：' + levelErrors.join('；'));
    zlog('error', '配置/关卡字母池', { count: levelErrors.length, errors: levelErrors.slice(0, 10) });
  }

  function esc (x) { return A.esc(x); }
  function renderHeader () {
    return `<div class="game-heading">
      <div><div class="section-title">游戏厅</div><div class="small mut">轻松小游戏合集：分解数坦克大战、汉语拼音拼读与小学英语单词记忆。</div></div>
      <div class="game-summary"><span class="pill">3 款小游戏</span><span class="pill">纯本地离线</span></div>
    </div>`;
  }
  const FLIP_MENU_GRADES = [
    { grade: 1, name: '一年级·英语启蒙', hint: '身体 / 文具 / 家庭 / 动物', count: 83 },
    { grade: 2, name: '二年级·日常词汇', hint: '饮食 / 数字 / 服饰 / 居家', count: 152 },
    { grade: 3, name: '三年级·生活拓展', hint: '动作 / 饮食 / 时间 / 交通', count: 167 },
    { grade: 4, name: '四年级·自然与动作', hint: '自然 / 动作 / 交通', count: 100 },
    { grade: 5, name: '五年级·进阶词汇', hint: '时间 / 动作 / 自然', count: 44 },
  ];
  A.renderGame = function () {
    if (view === 'tank') return renderTank();
    if (view === 'play') return renderPlay();
    if (view === 'flip' && A.renderFlip) return A.renderFlip();
    const a = arcade();
    const cards = LEVELS.map((lv, i) => {
      const unlocked = levelUnlocked(i);
      const completed = !!a.completed[i];
      return `<button class="card game-level ${completed ? 'is-complete' : ''} ${unlocked ? '' : 'is-locked'}" data-act="g-level" data-n="${i}" ${unlocked ? '' : 'disabled'}>
        <span class="game-level-num">${completed ? '✓' : (unlocked ? '第 ' + (i+1) + ' 关' : '🔒')}</span>
        <div class="game-level-title">${esc(lv.name)}</div>
        <div class="small mut">${esc(lv.hint)} · ${lv.total} 球</div>
        <div class="game-level-bottom">${unlocked ? (best(i) ? '最高 ' + best(i) + ' 分' : '开始挑战 ›') : '通过上一关解锁'}</div>
      </button>`;
    }).join('');
    const flipCards = FLIP_MENU_GRADES.map(g => `<button class="card game-level" data-act="flip-start" data-grade="${g.grade}">
      <span class="game-level-num">第 ${g.grade} 年级</span>
      <div class="game-level-title">${esc(g.name)}</div>
      <div class="small mut">${esc(g.hint)} · ${g.count} 词</div>
      <div class="game-level-bottom">开始挑战 ›</div>
    </button>`).join('');
    return `${renderHeader()}<div class="card game-home">
      <div class="game-intro">
        <div class="game-intro-icon tank-entry-icon">90</div>
        <div class="game-intro-body"><h3>90 坦克 · 分解数大作战</h3><p class="small mut">经典坦克大战的数学版：敌方坦克头顶带着 2–199 的分解数，用 2/3/5/7/11 号子弹把它整除分解——能整除才掉一层，全部分解到 1 才击毁；吃到五角星后，对应质因数一枪除尽。</p></div>
        <div class="game-summary"><b>35 关</b><span class="pill">单人模式</span><span class="pill">数学 · 分解质因数</span></div>
      </div>
      <div class="game-rules"><span>WASD 移动</span><span>H/N/J/K/L = 2/3/5/7/11 弹</span><span>整除才分解</span><span>五角星一枪除尽</span><span>选关可调同屏敌人数 1–6</span><span>支持虚拟按键与触屏</span></div>
      <div class="small mut game-bank-note">玩法依据：质因数只含 2/3/5/7/11 的分解数（2–199 共 81 个）；内置 35 关，另含关卡列表、关卡编辑器与图鉴。</div>
      <div class="game-levels">
        <button class="card game-level tank-entry-card" data-act="tank-start">
          <span class="game-level-num">单人挑战</span>
          <div class="game-level-title">进入 90 坦克</div>
          <div class="small mut">经典像素坦克大战 · 分解数玩法 · 单人模式</div>
          <div class="game-level-bottom">开始游戏 ›</div>
        </button>
      </div>
      <div class="game-safety small mut">纯本地离线运行，不联网，不影响主存档的角色数据、教学进度或祖玛 / 翻翻乐进度；坦克游戏的按键与最高分单独保存在本机浏览器中。在游戏厅里失去焦点会自动暂停。</div>
    </div>
    <div class="card game-home">
      ${levelErrors.length ? `<div class="small mut game-safety">关卡配置异常：${esc(levelErrors.slice(0,3).join('；'))}${levelErrors.length > 3 ? ' 等' : ''}，暂时无法开始游戏。</div>` : ''}
      <div class="game-intro">
        <div class="game-intro-icon">声<br>韵</div>
        <div class="game-intro-body"><h3>拼音祖玛</h3><p class="small mut">射击字母球：射入球附近的声母与韵母能组成音节就消除，例如 b + a = ba；顺序不限。消除后新邻居若还能配对，就会连锁消除。</p></div>
        <div class="game-summary"><b>${clearCount()}/${LEVELS.length}</b><span class="small mut">已通关</span><span class="pill">消除 ${Math.floor(a.totalCleared)} 个音节</span></div>
      </div>
      <div class="game-rules"><span>点击轨道旁发射</span><span>鼠标瞄准</span><span>空格换球</span><span>Esc 暂停</span><span>手机上点选方向后发射</span></div>
      <div class="small mut game-bank-note">拼音依据：一年级语文第二单元题库（b/p/m/f、d/t/n/l、g/k/h、j/q/x、z/c/s、鼻韵母与复韵母）。</div>
      <div class="game-levels">${cards}</div>
      <div class="game-safety small mut">不要求教材账号、无联网请求。游戏只记录关卡、最高分和消除数，不影响真实生命、经验或教学掌握。遇到不认识的组合可暂停查看提示。<br>诊断日志：游戏事件以模块名「祖玛」写入 data/logs/game-日期.log，可在「日志」页按模块筛选或导出报告。</div>
    </div>
    <div class="card game-home">
      <div class="game-intro">
        <div class="game-intro-icon flip-entry-icon">ABC</div>
        <div class="game-intro-body"><h3>小学英语单词翻翻乐</h3><p class="small mut">记忆翻牌配对：每局 8 对（图片牌 × 单词牌），翻出对应的图片与英文单词即可消除，配对成功自动朗读发音。</p></div>
        <div class="game-summary"><b>1–5 年级</b><span class="pill">共 546 词</span></div>
      </div>
      <div class="game-rules"><span>看图找单词</span><span>按年级与主题筛选</span><span>自动语音朗读</span><span>一局 8 对</span></div>
      <div class="small mut game-bank-note">词库依据：小学 1–5 年级核心英语词汇（含国际音标、中文释义与配套插画，进入后可随时切换年级和主题）。</div>
      <div class="game-levels">${flipCards}</div>
      <div class="game-safety small mut">不要求教材账号、无联网请求。纯练习小游戏，不记录主存档进度，也不发放经验、金币或宝石奖励。</div>
    </div>`;
  };
  /** 90 坦克：嵌入 assets/tank 下的独立页面（原 Vite 构建产物），外层沿用游戏厅卡片样式 */
  function renderTank () {
    return `${renderHeader()}<div class="card game-play-card">
      <div class="spread game-play-title"><button class="btn ghost sm" data-act="tank-home">‹ 游戏厅</button><div><b>90 坦克 · 分解数大作战</b><span class="small mut"> · 单人模式 · 35 关 · 分解质因数</span></div><a class="btn line sm" href="assets/tank/index.html" target="_blank" rel="noopener">新窗口打开</a></div>
      <div class="tank-frame-wrap"><iframe class="tank-frame" src="assets/tank/index.html" title="90 坦克 · 分解数大作战" allow="autoplay; fullscreen" allowfullscreen></iframe></div>
      <div class="game-rules tank-rules"><span>WASD 移动</span><span>H/N/J/K/L 发射 2/3/5/7/11 弹</span><span>整除才分解，除到 1 击毁</span><span>五角星：对应质因数一枪除尽</span><span>Esc 暂停</span></div>
      <div class="small mut">点击画面内任意位置即可用键盘操作；切到别的页签或点击画面外部会自动暂停。想全屏游玩可点右上角「新窗口打开」。</div>
    </div>`;
  }
  function renderPlay () {
    const lv = LEVELS[levelIndex];
    if (collapsed) return `<div class="empty">${esc(collapsed)}</div>`;
    const e = engine;
    return `${renderHeader()}<div class="card game-play-card">
      <div class="spread game-play-title"><button class="btn ghost sm" data-act="g-home">‹ 游戏厅</button><div><b>${esc(lv.name)}</b><span class="small mut"> · <b id="g-chain">0</b> 球在轨道上</span></div><button class="btn line sm" id="g-pause-btn" data-act="g-pause">暂停</button></div>
      <div class="game-hud"><span class="pill">得分 <b id="g-score">${e ? e.score : 0}</b></span><span class="pill">最高 <b id="g-best">0</b></span><span class="pill">消除 <b id="g-cleared">${e ? e.cleared : 0}</b> 个音节</span><span class="pill">剩余 <b id="g-remain">0</b> 待发</span></div>
      <div id="g-stage" class="game-stage" data-width="${W}" data-height="${H}">
        <canvas id="zuma-canvas" width="${W}" height="${H}" aria-label="拼音祖玛游戏区域"></canvas>
        <img class="game-frog" src="assets/zuma/frog.svg" alt="" draggable="false">
        <div id="zuma-player" class="game-ammo"><div id="g-current" class="game-ball-text"></div><div class="game-current-label">当前</div></div>
        <div class="game-next">下一颗 <span id="g-next"></span></div>
        ${engine && engine.paused ? '<div class="game-over"><div class="game-over-title">暂时休息一下</div><div class="small">轨道和发射都已暂停</div><button class="btn" data-act="g-pause">继续游戏</button><button class="btn ghost" data-act="g-restart">重新开始</button></div>' : ''}
        ${engine && engine.result ? `<div class="game-over"><div class="game-over-title">${engine.result === 'win' ? '通关成功！' : '球到达终点了'}</div><div class="small">本局 ${engine.score} 分 · 消除 ${engine.cleared} 个音节</div><button class="btn" data-act="g-restart">再来一局</button><button class="btn ghost" data-act="g-home">返回游戏厅</button></div>` : ''}
      </div>
      <div class="game-controls"><button class="btn line" data-act="g-swap">换球 <span class="small">空格</span></button><button class="btn" data-act="g-shoot">发射 <span class="small">选定方向后点击</span></button><button class="btn line sm" data-act="g-left" title="向左调整方向">←</button><button class="btn line sm" data-act="g-right" title="向右调整方向">→</button></div>
      <div class="spread game-tip"><span class="small mut">${esc(lv.hint)} · 射入球附近的声母与韵母组成合法音节就消除；本关所有字母都能配对。</span><button class="btn ghost sm" data-act="g-help">玩法与拼音提示</button></div>
      <div class="game-syllable" id="g-message">${engine && engine.message ? esc(engine.message) : '瞄准后点击发射；射入球附近的声母韵母组成音节即可消除。'}</div>
    </div>`;
  }

  function trackPosition (p) {
    if (p >= 0) return pointAt(Math.min(pathLen,p*pathLen));
    // 负弧长从入口沿切线向外延伸；初始化/绘制/发球必须共用，不能在入口与入口外来回跳。
    const origin = pointAt(0), ahead = pointAt(Math.min(120,pathLen));
    const len = Math.hypot(ahead.x-origin.x,ahead.y-origin.y) || 1;
    return { x:origin.x+(ahead.x-origin.x)/len*(p*pathLen),
      y:origin.y+(ahead.y-origin.y)/len*(p*pathLen) };
  }
  function initializeBalls (e) {
    // 开局队伍在入口外排队，索引越靠后 p 越大；整队向前进入轨道，不向入口外倒退。
    const gap = (DIAMETER + 2) / pathLen;
    e.chain.forEach((b,i) => {
      b.p = (i - (e.chain.length-1)) * gap;
      const pos = trackPosition(b.p); b.x = pos.x; b.y = pos.y;
    });
  }
  function startLevel (i) {
    if (levelErrors.length) {
      A.toast('关卡配置异常，暂时无法开始', 'bad');
      zlog('warn', '关卡/拒绝', { reason: 'config', i: i + 1, errors: levelErrors.slice(0, 5) });
      return;
    }
    if (!levelUnlocked(i)) {
      A.toast('先完成上一关才能进入这一关', 'bad');
      zlog('warn', '关卡/拒绝', { reason: 'locked', i: i + 1, unlocked: arcade().unlocked });
      return;
    }
    runId = ++runSeq;
    levelIndex = i; arcade().lastLevel = i; saveNow();
    stopFrame();
    // 重开先清掉旧局与旧遮罩，再渲染新局；不能在 A.render() 时短暂显示上一局的暂停/结算层。
    engine = null; path = null; canvas = null; ctx = null; pathSamples = []; trackLayer = null;
    debugExport = null;
    view = 'play'; collapsed = '';
    lastTime = 0; lastShotAt = -Infinity;
    ammoStyleCache = null; aimStyleCache = null;
    A.render();
    // A.render() 只应看到新局。若宿主还有旧遮罩节点（异步回调/外部写入），重开前主动移除。
    const ov = document.querySelector('#g-stage .game-over');
    if (ov) ov.remove();
    const c = document.getElementById('zuma-canvas');
    if (!c) {
      collapsed = '游戏画布没有创建成功，请重试。'; A.render();
      zlog('error', '关卡/画布缺失', { reason: 'canvas missing' });
      return;
    }
    canvas = c; ctx = c.getContext('2d');
    canvas.style.width = '100%'; canvas.style.height = '100%';
    path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', PATH);
    path2d = new Path2D(PATH);
    try { pathLen = path.getTotalLength(); } catch (err) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';
      svg.appendChild(path); document.body.appendChild(svg); pathLen = path.getTotalLength(); svg.remove();
    }
    samplePath();
    trackLayer = buildTrackLayer();
    const queued = starterMarbles(LEVELS[i]);
    const initialCount = Math.min(START_CHAIN,queued.length);
    const initialChain = queued.splice(0,initialCount);
    engine = { level: i, total: LEVELS[i].total, spawned: initialCount, chain: initialChain, queue: queued, shots: [],
      particles: [], current: null, next: null, score: 0, cleared: 0, paused: false, result: '', message: '', angle: -Math.PI/2, start: LEVELS[i].start, speed: LEVELS[i].speed };
    initializeBalls(engine);
    engine.current = makeShooterBall(); engine.next = makeShooterBall();
    // 开局 15 球在入口外按连续球距排队，首帧仅最前球可见；随后整队快速进入画面。
    draw();
    updateUI();
    debugExport = { start: () => engine, fireAt: (x,y) => shootAt(x,y), pause: () => setPaused(true, '调试'), finish: finish };
    zlog('info', '关卡/开始', {
      name: LEVELS[i].name, initials: LEVELS[i].initial, finals: LEVELS[i].final,
      start: LEVELS[i].start, total: LEVELS[i].total, speed: LEVELS[i].speed,
      pathLen: Math.round(pathLen), samples: pathSamples.length, track: !!trackLayer,
      queued: engine.queue.length, startChain: START_CHAIN, startSpeed: START_SPEED, spawnClearance: SPAWN_CLEARANCE,
      current: ballLabel(engine.current), next: ballLabel(engine.next),
    });
    startAnimation();
  }

  function stopFrame () { if (raf) cancelAnimationFrame(raf); raf = 0; }
  // 宿主 A.render() 会整页替换 #view，canvas 节点随之更换；这里把绘制目标重新指向新节点。
  function syncCanvas () {
    const c = document.getElementById('zuma-canvas');
    if (c && c !== canvas) {
      const replaced = !!canvas;
      canvas = c; ctx = c.getContext('2d');
      ammoStyleCache = null; aimStyleCache = null;
      zlog('info', '画布/重绑', { replaced: replaced, hadOldContext: replaced });
    }
    return !!c;
  }
  // gameBusy() 在宿主 render 之前被调用；用一次宏任务在重绘之后补画，避免暂停/结算时舞台空白。
  function scheduleCanvasSync () {
    if (syncPending) return;
    syncPending = true;
    zlog('debug', '画布/预约补画', { reason: 'host render' });
    setTimeout(() => {
      syncPending = false;
      if (view === 'play' && engine && syncCanvas() && path) { draw(); updateUI(); }
    }, 0);
  }
  function frame (t) {
    raf = 0;
    if (!engine || view !== 'play' || collapsed) return;
    try {
      if (!lastTime) lastTime = t;
      const elapsed = Math.max(0,t-lastTime), dt = Math.min(40,elapsed); lastTime = t;
      // 低帧率/后台节流时运动仍按 40ms 防穿透，但入口计时必须使用真实经过时间。
      if (!engine.paused && !engine.result) update(dt,elapsed);
      draw();
      updateUI();
    } catch (err) {
      // 帧内异常会让 RAF 静默中断；记录堆栈与最近事件轨迹，并明确提示用户。
      zerr('帧异常', err);
      stopFrame();
      if (A.toast) A.toast('游戏出错了，已写入诊断日志', 'bad', 4200);
      return;
    }
    // 暂停/结算时不再续排 RAF：finish() 内的 stopFrame() 取消不到本帧（frame 开头已把 raf 置 0）。
    if (engine && view === 'play' && !collapsed && !engine.paused && !engine.result) raf = requestAnimationFrame(frame);
  }
  function startAnimation () {
    stopFrame();
    if (engine && view === 'play' && !engine.result) raf = requestAnimationFrame(frame);
  }
  function update (dt, elapsed = dt) {
    const e = engine;
    if (!e.chain.length && e.spawned >= e.total && !e.shots.length) { finish('win'); return; }
    const step = (e.spawned <= START_CHAIN ? START_SPEED : e.speed) * dt / 1000;
    moveShots(step);
    if (e.result) return;
    if (e.chain.length && e.chain[e.chain.length - 1].p >= 0.985) { finish('lose'); return; }
    advanceChain(e, step, e.spawned <= START_CHAIN);
    // 只结算本次射击消除留下的断口；不扫描全链，隔空组合等实际接触后再处理。
    settlePendingPairs(e,dt);
    moveParticles(dt);
    // 无逐颗停顿计时：开局快速形成 15 球，之后按正常速度与球距连续补充。
    // 入口让出一个球位即可补球，队列为空后从原有关卡字母池生成。
    const spawnGap = (DIAMETER + SPAWN_CLEARANCE) / pathLen;
    if (e.spawned < e.total && (!e.chain.length || e.chain[0].p > spawnGap)) insertSpawn();
  }
  function advanceChain (e, step, opening = false) {
    if (!e.chain.length) return;
    if (opening && e.spawned <= START_CHAIN) {
      // 开局 15 球已在入口外按连续球距排队，整段同速向前，不逐颗停顿。
      for (const b of e.chain) b.p += step / pathLen;
    } else if (e.spawned <= START_CHAIN) {
      // 成队后保持整队连续，直到第 16 球开始按正常速度从入口补入。
      for (const b of e.chain) b.p += step / pathLen;
    } else {
      e.chain[e.chain.length - 1].p += step / pathLen;
      for (let i = e.chain.length - 2; i >= 0; i--) {
        const gap = (e.chain[i+1].p - e.chain[i].p) * pathLen;
        if (step > 0 && gap < DIAMETER + 2) e.chain[i].p = e.chain[i+1].p - (DIAMETER + 2) / pathLen;
        else if (step > 0 && gap > DIAMETER + 2) {
          if (e.closingSeams) e.chain[i].p += Math.min(step * 1.5 / pathLen, (gap - (DIAMETER + 2)) / pathLen);
          else e.chain[i].p += step / pathLen;
        }
      }
    }
    for (const b of e.chain) {
      const pos = trackPosition(b.p); b.x = pos.x; b.y = pos.y;
    }
  }
  function insertSpawn () {
    const b = engine.queue && engine.queue.length ? engine.queue.shift() : makeShooterBall();
    b.p = engine.chain.length ? engine.chain[0].p - (DIAMETER + 2) / pathLen : -DIAMETER / pathLen;
    const pos = trackPosition(b.p); b.x = pos.x; b.y = pos.y;
    engine.chain.unshift(b); engine.spawned++;
    // 新球从轨道入口挤入，不直接取代队列。
    // 链为空时刚注入的是唯一一颗球，没有可参照的相邻球，不能再读 chain[1]。
    if (engine.chain.length > 1) {
      const gap = (engine.chain[1].p - engine.chain[0].p) * pathLen;
      if (gap < DIAMETER + 2) engine.chain[0].p = engine.chain[1].p - (DIAMETER + 2) / pathLen;
    }
    zlog('debug', '注入', { ball: ballLabel(b), headP: Number((engine.chain[0].p || 0).toFixed(3)) });
  }
  function nearestInsertion (shot) {
    // 空链不是命中，调用方绝不能在此时把球放到 p=0；否则在途球会瞬移到起点。
    if (!engine.chain.length) return null;
    let bestI = 0, bestD = Infinity;
    engine.chain.forEach((b, i) => {
      const dx = b.x - shot.x, dy = b.y - shot.y;
      const d = dx*dx + dy*dy;
      if (d < bestD) { bestD = d; bestI = i; }
    });
    const target = engine.chain[bestI];
    const gap = (DIAMETER + 2) / pathLen;
    const prev = pointAt(Math.max(0, (target.p - gap)*pathLen));
    const next = pointAt(Math.min(pathLen, (target.p + gap)*pathLen));
    const dp = (shot.x-prev.x)**2 + (shot.y-prev.y)**2;
    const dn = (shot.x-next.x)**2 + (shot.y-next.y)**2;
    if (dp < dn) return { index: bestI, before: true, p: target.p - gap };
    return { index: bestI, before: false, p: target.p + gap };
  }
  function placeInsertedBall (shot, insert) {
    shot.p = insert.p;
    const at = insert.index + (insert.before ? 0 : 1);
    engine.chain.splice(at, 0, shot);
    // 插入球先占据目标前/后一个球位。只向前推挤过近的链段，不把后段倒拉来让位。
    const gap = (DIAMETER + 2) / pathLen;
    for (let j = at - 1; j >= 0; j--) {
      const minP = engine.chain[j+1].p - gap;
      if (engine.chain[j].p < minP) break;
      engine.chain[j].p = minP;
    }
    for (let j = at + 1; j < engine.chain.length; j++) {
      const minP = engine.chain[j-1].p + gap;
      if (engine.chain[j].p >= minP) break;
      engine.chain[j].p = minP;
    }
    // 这里只更新绘制坐标，不再次改变刚计算好的球距；真实推进交给下一帧 update()。
    for (const b of engine.chain) {
      const pos = pointAt(Math.max(0,Math.min(pathLen,b.p*pathLen)));
      b.x = pos.x; b.y = pos.y;
    }
    return at;
  }
  function moveShots (step) {
    const flying = engine.shots.splice(0, engine.shots.length);
    for (const shot of flying) {
      // 提速后单帧位移可达 ~54px，按不超过半个球径分段推进并逐段检测，避免快球穿过检测区造成"擦过去不碰"的错觉。
      const dx = shot.vx * step * SHOT_STEP_RATIO, dy = shot.vy * step * SHOT_STEP_RATIO;
      const parts = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (DIAMETER / 2)));
      let hit = null;
      for (let k = 0; k < parts && !hit; k++) {
        shot.x += dx / parts; shot.y += dy / parts;
        for (const b of engine.chain) {
          const d = Math.hypot(shot.x-b.x, shot.y-b.y);
          if (d <= DIAMETER) { hit = b; break; }
        }
      }
      if (hit) {
        const insert = nearestInsertion(shot);
        if (!insert) { engine.shots.push(shot); continue; }
        const at = placeInsertedBall(shot,insert);
        zlog('debug', '命中/插入', {
          ball: ballLabel(shot), at: at, before: insert.before,
          p: Number(shot.p.toFixed(3)), hit: hit ? ballLabel(hit) : null,
        });
        settlePairs(at);
      } else if (shot.x < -RADIUS*2 || shot.y < -RADIUS*2 || shot.x > W+RADIUS*2 || shot.y > H+RADIUS*2) {
        // 未击中飞出屏外，保留队列，不扣分。
        zlog('debug', '发射/未命中', { ball: ballLabel(shot) });
      } else engine.shots.push(shot);
    }
  }
  function shootAt (x, y) {
    const e = engine;
    if (!e || e.paused || e.result || !e.current) return false;
    const now = Date.now();
    if (now - lastShotAt < SHOT_COOLDOWN) {
      zlog('debug', '发射/冷却拦截', { wait: Math.round(SHOT_COOLDOWN - (now - lastShotAt)) });
      return false;
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const dx = x - PLAYER.x, dy = y - PLAYER.y;
    if (Math.hypot(dx,dy) < 3) return false;
    e.angle = Math.atan2(dy, dx);
    const speed = Math.max(36, e.speed * 4);
    const shot = Object.assign(e.current, { x: PLAYER.x + Math.cos(e.angle)*35, y: PLAYER.y + Math.sin(e.angle)*35,
      vx: Math.cos(e.angle)*speed, vy: Math.sin(e.angle)*speed, p: 0 });
    e.shots.push(shot);
    e.current = e.next; e.next = makeShooterBall();
    lastShotAt = now;
    zlog('debug', '发射', {
      ball: ballLabel(shot), angle: Number(e.angle.toFixed(3)),
      to: { x: Math.round(x), y: Math.round(y) }, current: ballLabel(e.current), next: ballLabel(e.next),
      shotSpeed: Math.round(Math.hypot(shot.vx, shot.vy) * e.speed * SHOT_STEP_RATIO),
      mul: SHOT_SPEED_MULTIPLIER,
    });
    return true;
  }
  function setPaused (p, by) {
    if (!engine || engine.result) return;
    engine.paused = p;
    zlog('info', p ? '暂停' : '恢复', { by: by || '按钮' });
    lastTime = 0;
    if (p) {
      stopFrame();
      A.render();                       // 生成暂停遮罩，按钮文案同步变为「继续」
      syncCanvas();
      if (ctx && path) { draw(); updateUI(); }   // 重绘后新 canvas 是空白，需补画一帧
    } else {
      // gameBusy() 为 true 时 A.render() 会跳过视图重建，暂停遮罩需手动移除
      const ov = document.querySelector('#g-stage .game-over');
      if (ov) ov.remove();
      syncCanvas();
      updateUI();                      // 按钮文案由「继续」同步回「暂停」
      startAnimation();
    }
  }
  function pairGapPx (e, pos) {
    if (!Number.isInteger(pos) || pos < 0 || pos + 1 >= e.chain.length) return Infinity;
    const a = Number(e.chain[pos].p), b = Number(e.chain[pos+1].p);
    return Math.abs((Number.isFinite(b) ? b : 0) - (Number.isFinite(a) ? a : 0)) * pathLen;
  }
  function canSettlePair (e, pos) {
    // 数组相邻不等于实际接触；用轨道弧长而非屏幕直线距离，避免螺旋轨道跨圈误判。
    return A.pinyinPairOK(e.chain[pos],e.chain[pos+1]) && pairGapPx(e,pos) <= DIAMETER + 3;
  }
  function settlePairs (at) {
    const e = engine;
    if (!e || !e.chain.length || !Number.isInteger(at)) return;
    // 插入只产生 (at-1,at) 与 (at,at+1) 两组候选，不扫描全链。
    let pos = -1;
    if (at > 0 && canSettlePair(e,at-1)) pos = at - 1;
    else if (at < e.chain.length - 1 && canSettlePair(e,at)) pos = at;
    if (pos < 0) { advanceChain(e,0); return; }
    e.pendingSeam = null;
    e.chainCombo = 0; e.chainClock = 0;
    removePair(e,pos,'insert');
    // 删除后只有断口 (pos-1,pos) 是本次操作新形成的配对；保存球身份而非易变下标。
    if (pos > 0 && pos < e.chain.length && A.pinyinPairOK(e.chain[pos-1],e.chain[pos])) {
      e.closingSeams = true;
      e.pendingSeam = { left: e.chain[pos-1], right: e.chain[pos] };
      settlePendingPairs(e);
    }
    if (A.sound) A.sound('up');
    if (e.chain.length) advanceChain(e,0);
  }
  function removePair (e, pos, source) {
    const a = e.chain[pos], b = e.chain[pos+1], gapPx = pairGapPx(e,pos);
    const syllable = A.pinyinSyllable(a,b), combo = e.chainCombo || 0;
    const point = 100 + combo*40;
    zlog('debug', '配对/消除', { source, pos, left: ballLabel(a), right: ballLabel(b), syllable, gapPx: Math.round(gapPx) });
    burstAt(a,b); e.chain.splice(pos,2);
    e.cleared++; e.score += point; e.chainCombo = combo + 1;
    e.message = syllable + ' · 消除成功' + (combo > 0 ? ' · 连锁 ×' + (combo+1) : '');
    zlog('info', '消除', { source, at: pos, pairs: 1, syllables: [syllable], gained: point,
      trace: [{ pos, syllable, gapPx: Math.round(gapPx) }], left: e.chain.length });
  }
  function settlePendingPairs (e, dt = 0) {
    e.chainClock = (e.chainClock || 0) + dt;
    const seam = e.pendingSeam;
    if (!seam) return;
    const left = e.chain.indexOf(seam.left), right = e.chain.indexOf(seam.right);
    if (left < 0 || right !== left+1 || !A.pinyinPairOK(seam.left,seam.right)) {
      e.pendingSeam = null; e.chainCombo = 0; e.closingSeams = false; return;
    }
    if (pairGapPx(e,left) > DIAMETER + 3 || e.chainClock < CHAIN_INTERVAL) return;
    e.chainClock -= CHAIN_INTERVAL;
    removePair(e,left,'seam');
    // 新断口若仍接触则继续同一连锁；否则在 update() 中等待物理合拢。
    if (left > 0 && left < e.chain.length && A.pinyinPairOK(e.chain[left-1],e.chain[left])) {
      e.pendingSeam = { left: e.chain[left-1], right: e.chain[left] };
    } else { e.pendingSeam = null; e.chainCombo = 0; e.closingSeams = false; }
    if (A.sound) A.sound('up');
  }
  function burstAt (a,b) {
    for (let i=0;i<12;i++) engine.particles.push({ x:(a.x+b.x)/2,y:(a.y+b.y)/2,vx:(Math.random()-.5)*3,vy:(Math.random()-.5)*3,life:500,color:a.color });
  }
  function moveParticles (dt) {
    for (const p of engine.particles) { p.x += p.vx; p.y += p.vy; p.vy += .07; p.life -= dt; }
    engine.particles = engine.particles.filter(p => p.life>0);
  }
  function finish (result) {
    const e = engine;
    // 调试接口可能在 g-home 之后被调用；也拒绝非法结果值导致「无遮罩但已停帧」的中间态。
    if (!e || e.result || (result !== 'win' && result !== 'lose')) return;
    e.result = result;
    const a = arcade();
    a.totalCleared += e.cleared; a.totalScore += e.score;
    // 失败不记录最高分，只有通关才更新最高分与解锁
    if (result === 'win') {
      a.best[e.level] = Math.max(best(e.level), e.score);
      // 奖励内容暂缓：只记录关卡解锁与成绩，不发任何游戏内奖励。
      if (!a.completed[e.level]) {
        a.completed[e.level] = true;
        a.unlocked = Math.min(LEVELS.length, Math.max(a.unlocked, e.level+2));
      }
    }
    saveNow();
    stopFrame();
    zlog('info', '结算', {
      result: result, score: e.score, cleared: e.cleared, spawned: e.spawned, total: e.total,
      best: best(e.level), unlocked: a.unlocked, completed: !!a.completed[e.level],
    });
    A.render();
    syncCanvas();
    if (ctx && path) { draw(); updateUI(); }
    if (A.toast) A.toast((result==='win'?'通关！':'本局结束') + ' · ' + e.cleared + ' 音节 · ' + e.score + ' 分', 'ok', 4200);
  }
  function swapBalls () {
    if (!engine || engine.paused || engine.result || !engine.current) return;
    [engine.current,engine.next] = [engine.next,engine.current];
    zlog('debug', '换球', { current: ballLabel(engine.current), next: ballLabel(engine.next) });
  }
  function setText (el, value) {
    const v = String(value);
    if (el && el.textContent !== v) el.textContent = v;
  }
  function updateUI () {
    const e = engine; if (!e) return;
    // 每帧都会调用，只在值变化时写 DOM，避免无谓的布局失效。
    // 这几个字段在 renderPlay 里是静态插值，但 engine 可能晚于 A.render() 创建、或被宿主重绘替换，
    // 因此统一在每帧的脏值更新里同步，避免显示 0 或上一局的数据。
    setText(document.getElementById('g-chain'), e.chain.length);
    setText(document.getElementById('g-best'), best(levelIndex));
    setText(document.getElementById('g-remain'), Math.max(0, e.total - e.spawned));
    setText(document.getElementById('g-pause-btn'), e.paused ? '继续' : '暂停');
    setText(document.getElementById('g-score'), e.score);
    setText(document.getElementById('g-cleared'), e.cleared);
    setText(document.getElementById('g-next'), e.next ? e.next.base : '');
    const current = document.getElementById('g-current');
    if (current) {
      setText(current, e.current ? e.current.base : '');
      const box = current.parentNode, bg = e.current ? e.current.color : '';
      if (!ammoStyleCache || ammoStyleCache.node !== box || ammoStyleCache.color !== bg) {
        box.style.background = bg;
        ammoStyleCache = { node: box, color: bg };
      }
    }
    setText(document.getElementById('g-message'), e.message || '瞄准后点击发射；射入球附近的声母韵母组成音节即可消除。');
  }
  function drawBall (b) {
    if (!b) return;
    if (!b.x && b.x !== 0) {
      const pos = pointAt(Math.max(0, b.p * pathLen)); b.x=pos.x; b.y=pos.y;
    }
    if (b.base) return drawCanvasBall(b);
  }
  function drawCanvasBall (b) {
    // 负弧长是入口外排队区，不画在画布边缘/入口点上，避免闪烁与重叠。
    if (b.p < 0 && (b.x < -RADIUS || b.y < -RADIUS || b.x > W+RADIUS || b.y > H+RADIUS)) return;
    ctx.save(); ctx.translate(b.x,b.y);
    ctx.shadowColor='rgba(0,20,25,.3)'; ctx.shadowBlur=8; ctx.shadowOffsetY=3;
    const g = ctx.createRadialGradient(-10,-12,2,0,0,RADIUS);
    g.addColorStop(0,'#ffffff'); g.addColorStop(.2,b.color); g.addColorStop(1,b.color);
    ctx.fillStyle=g; ctx.beginPath();ctx.arc(0,0,RADIUS-1,0,Math.PI*2);ctx.fill();
    ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`700 ${b.base.length>2?23:b.base.length>1?27:30}px Arial,"Microsoft YaHei"`;
    ctx.strokeStyle='rgba(20,30,45,.65)';ctx.lineWidth=3;ctx.strokeText(b.base,0,1);ctx.fillText(b.base,0,1);
    ctx.fillStyle='rgba(255,255,255,.85)';ctx.font='bold 10px Arial';ctx.fillText(b.kind==='initial'?'声':'韵',0,22);
    ctx.restore();
  }
  function draw () {
    if (!syncCanvas() || !path || !ctx) return;
    ctx.clearRect(0,0,W,H);
    if (trackLayer) ctx.drawImage(trackLayer, 0, 0);
    else {
      // 离屏画布不可用时的逐帧回退：原作螺旋导轨与两端洞口
      ctx.lineCap='round';ctx.lineJoin='round';
      ctx.strokeStyle='rgba(0,0,0,.32)';ctx.lineWidth=76;ctx.stroke(path2d);
      ctx.strokeStyle='rgba(93,153,117,.95)';ctx.lineWidth=68;ctx.stroke(path2d);
      ctx.strokeStyle='rgba(174,219,160,.85)';ctx.lineWidth=4;ctx.setLineDash([11,12]);ctx.stroke(path2d);ctx.setLineDash([]);
      const end = pointAt(pathLen), start = pointAt(0);
      ctx.fillStyle='rgba(25,30,24,.9)';ctx.beginPath();ctx.arc(end.x,end.y,38,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#eee';ctx.font='bold 20px Arial';ctx.textAlign='center';ctx.fillText('终点',end.x,end.y+5);
      ctx.fillStyle='#182f20';ctx.beginPath();ctx.arc(start.x,start.y,30,0,Math.PI*2);ctx.fill();
    }
    for(const b of engine.chain)drawBall(b);
    for(const s of engine.shots)drawBall(s);
    for(const p of engine.particles){ctx.globalAlpha=Math.max(0,p.life/500);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
    const angle=engine.angle;ctx.save();ctx.translate(PLAYER.x,PLAYER.y);ctx.rotate(angle);ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=3;ctx.setLineDash([10,10]);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(400,0);ctx.stroke();ctx.setLineDash([]);ctx.restore();
    const frog=document.querySelector('.game-frog'), ammo=document.getElementById('zuma-player');
    // 瞄准角或 DOM 节点没变就不写 style.transform，避免每帧触发布局/合成。
    if (!aimStyleCache || aimStyleCache.angle !== angle || aimStyleCache.frog !== frog || aimStyleCache.ammo !== ammo) {
      if (frog) frog.style.transform=`translate(-50%,-50%) rotate(${angle*180/Math.PI+90}deg)`;
      if (ammo) {
        const r = stageRect(), scale = r && r.width ? r.width / W : 1;
        const radius = 50 * scale;
        ammo.style.left = `calc(${PLAYER.x / W * 100}% - ${33 * scale}px)`;
        ammo.style.top = `calc(${PLAYER.y / H * 100}% - ${33 * scale}px)`;
        ammo.style.width = (66 * scale) + 'px';
        ammo.style.height = (66 * scale) + 'px';
        ammo.style.transform = 'none';
        ammo.style.fontSize = (29 * scale) + 'px';
      }
      aimStyleCache = { angle, frog, ammo };
    }
  }
  function stageRect () {
    const stage = document.getElementById('g-stage');
    return stage ? stage.getBoundingClientRect() : null;
  }
  // 实时取舞台矩形：页面滚动、界面密度变化都会改变 left/top，缓存会让点击与瞄准错位。
  function eventPoint (e, rect) {
    const r = rect || stageRect();
    if (!r || !r.width || !r.height) return { x: 0, y: 0 };
    return { x: (e.clientX-r.left)*W/r.width, y: (e.clientY-r.top)*H/r.height };
  }
  function helpModal () {
    A.openModal('拼音祖玛 · 操作与提示', `<div class="small" style="line-height:2">
      <b>玩法</b><p>移动鼠标选择方向，然后点击游戏区域发射。射入球附近的声母 + 韵母组成合法音节即可消除，不要求顺序；消除后形成的新断口若还能配对，会在两球实际接触后逐对连锁，不会隔空一次清掉。点击“换球”或按空格交换当前球和下一球；Esc 暂停。</p>
      <p>手机/平板：用左右按钮调整方向，或直接点击目标位置再发射。每关有 ${LEVELS[levelIndex].total} 颗球，全部清掉即通关；球链到终点则失败。</p>
      <b>拼音小提示</b><p>${esc(LEVELS[levelIndex].hint)}。<br>j、q、x 与 ü 相拼时，游戏中的音节仍按原字母显示（如 jü、qü），在教材中通常写作 ju、qu。<br>本游戏练习声韵组合，不考声调。</p>
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-act="closemodal">知道了</button></div>
    </div>`);
  }

  document.addEventListener('click', function (e) {
    const el=e.target.closest('[data-act]');if(!el)return;
    const act=el.dataset.act;
    if(act==='flip-start'){
      if(A.flipStartGrade && el.dataset.grade)A.flipStartGrade(el.dataset.grade);
      view='flip'; stopFrame();
      A.render(); return;
    }
    if(act==='flip-home' || act==='tank-home' || act==='g-home'){
      A.gameHome(); A.render(); return;
    }
    if(act==='tank-start'){ view='tank'; stopFrame(); A.render(); return; }
    if(act==='g-level'){startLevel(Number(el.dataset.n));return;}
    if(!act.startsWith('g-'))return;
    if(act==='g-pause'){if(engine)setPaused(!engine.paused,'按钮');return;}
    if(act==='g-restart'){startLevel(levelIndex);return;}
    if(act==='g-swap'){swapBalls();return;}
    if(act==='g-help'){
      if (view === 'play' && engine && !engine.result && !engine.paused) setPaused(true, '帮助');
      helpModal();return;
    }
    if(act==='g-left'){ if(engine&&!engine.paused&&!engine.result)engine.angle-=.18; return;}
    if(act==='g-right'){ if(engine&&!engine.paused&&!engine.result)engine.angle+=.18; return;}
    if(act==='g-shoot'){
      // 按玩家已选定的角度发射；不能再用轨道 80% 处的点当目标，那会覆盖左右按钮调好的方向。
      if(engine&&!engine.paused&&!engine.result)shootAt(PLAYER.x+Math.cos(engine.angle)*400,PLAYER.y+Math.sin(engine.angle)*400);
    }
  });
  document.addEventListener('mousemove', e => {
    if (!engine || view !== 'play' || engine.paused || engine.result) return;
    const r = stageRect();
    if (!r || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    const p = eventPoint(e, r);
    engine.angle = Math.atan2(p.y-PLAYER.y, p.x-PLAYER.x);
  });
  // 角度由 shootAt 内部按命中点设置；被冷却拦下时不应悄悄改变瞄准方向。
  document.addEventListener('click', e => {
    if (view === 'play' && engine && e.target.id === 'zuma-canvas') {
      const p = eventPoint(e);
      shootAt(p.x, p.y);
    }
  });
  document.addEventListener('keydown', e => {
    if (view !== 'play' || !engine || engine.result) return;
    if (document.querySelector('input:focus,textarea:focus,#mask.on')) return;
    if (e.code === 'Space') { e.preventDefault(); if (!engine.paused) swapBalls(); }
    else if (e.code === 'Escape') { e.preventDefault(); setPaused(!engine.paused, 'Esc'); }
    else if (!engine.paused && e.code === 'ArrowLeft') { e.preventDefault(); engine.angle -= .15; }
    else if (!engine.paused && e.code === 'ArrowRight') { e.preventDefault(); engine.angle += .15; }
  });
  window.addEventListener('blur',()=>{if(view==='play'&&engine&&!engine.result&&!engine.paused)setPaused(true,'失焦');});
  function resetRuntimeAfterLoad () {
    // 存档替换后不得沿用旧局的引擎、暂停态或画面；旧残局不能覆盖新导入的 arcade 数据。
    stopFrame();
    engine = null; path = null; canvas = null; ctx = null; pathSamples = []; trackLayer = null;
    debugExport = null; view = 'home'; collapsed = '';
    ammoStyleCache = null; aimStyleCache = null; lastShotAt = -Infinity;
  }
  A.arcadeResetRuntime = resetRuntimeAfterLoad;
  A.gameHome = function () {
    // 顶部“游戏厅”页签始终回大厅，不保留正在进行的祖玛/翻翻乐/坦克残局。
    if (view === 'play' && engine) zlog('info', '关卡/离开', { reason: '返回游戏大厅' });
    stopFrame();
    if (view === 'flip' && A.flipLeave) A.flipLeave();
    engine = null; path = null; canvas = null; ctx = null; pathSamples = []; trackLayer = null;
    debugExport = null; view = 'home'; collapsed = '';
    ammoStyleCache = null; aimStyleCache = null; lastShotAt = -Infinity;
  };
  A.gameBusy = function (forcePause) {
    if (view === 'tank') {
      // 坦克是独立 iframe，宿主重绘会重建它并丢掉进度：画面已挂载期间视为忙碌，不重绘视图。
      // 切走页签（forcePause === false）时回到游戏厅首页，下次进来重新加载。
      if (forcePause === false) { view = 'home'; return true; }
      return !!document.querySelector('.tank-frame');
    }
    if (view === 'flip') {
      return A.flipBusy ? A.flipBusy(forcePause) : false;
    }
    if (forcePause === false) {
      if (view === 'play' && engine) setPaused(true, '切页');
      return true;
    }
    // 暂停/结算时宿主会重建视图；预约一次补画，防止画布变空白。
    if (view === 'play' && engine && (engine.paused || engine.result)) scheduleCanvasSync();
    return view === 'play' && !!engine && !engine.result && !engine.paused;
  };
  A.gameDebug = function(){return debugExport;};
})();
