// 拼音祖玛的离线静态回归检查（不需要浏览器、不接触 data/）。
import fs from 'fs';
import vm from 'vm';
const code = fs.readFileSync(new URL('../source/src/game.js', import.meta.url), 'utf8');
const App = { now: () => 0, save() {}, state: {}, gems: () => 0, addGems() {}, esc: String };
const context = { window: { App, addEventListener() {} }, document: { addEventListener() {}, createElementNS() {} }, console, setTimeout, clearTimeout };
vm.createContext(context);
vm.runInContext(code, context, { filename: 'game.js' });
const checks = [
  ['b','a',true], ['p','a',true], ['zh','ang',true], ['j','ü',true],
  ['j','a',false], ['j','o',false], ['j','un',false], ['b','q',false], ['a','o',false],
];
for (const [a,b,expected] of checks) {
  const actual = App.pinyinPairOK({kind:'initial',base:a},{kind:'final',base:b});
  if (actual !== expected) throw new Error(`pair ${a}+${b}: expected ${expected}, got ${actual}`);
}
App.arcadeNormalize(App.state);
if (!App.state.arcade || App.state.arcade.unlocked !== 1) throw new Error('旧存档 arcade 补齐失败');
App.arcadeNormalize({ arcade: { unlocked: 999, totalCleared: '10', best: null } });
const levelErrors = App.validateLevels();
if (levelErrors.length) throw new Error('关卡字母池存在死组合：' + levelErrors.join('；'));
console.log('关卡字母池校验通过：每关每个声母/韵母均有合法配对');
console.log('拼音判定通过:', checks.map(x => x.join('+')).join(', '));
console.log('旧存档 arcade 补齐通过');

// 开局规则：入口只有一颗，前 15 颗快速连续成队，之后正常速度按球距补充；无逐颗定时停顿。
const entryProbeCode = `  window.__entryProbe = {
    setup(start, speed = 40) {
      const queue = starterMarbles({ start, initial:['b','p','m','f'], final:['a','ang'] });
      const chain = queue.splice(0,Math.min(START_CHAIN,queue.length));
      engine = { chain, queue, shots: [], particles: [], score: 0, cleared: 0,
        paused: false, result: '', message: '', speed, total: start + 30, spawned: chain.length, start };
      pathLen = 3752; initializeBalls(engine);
    },
    step(dt, elapsed = dt) { if (!engine.paused && !engine.result) update(Math.min(40,dt),elapsed); },
    state() { return { chain: engine.chain.map(b => ({ kind:b.kind, base:b.base, p:b.p, x:b.x, y:b.y })),
      queued:engine.queue.length, spawned:engine.spawned,
      visible:engine.chain.filter(b => b.p >= 0).length }; },
    pause(value) { engine.paused = value; },
    allowSpawn() { engine.chain[0].p = .04; },
    spawnPosition(p) {
      if (!pathSamples.length) pathSamples = [{x:0,y:0,l:0},{x:120,y:0,l:120},{x:3752,y:0,l:3752}];
      return trackPosition(p);
    },
  };
`;
const entryContext = {
  window: { App, addEventListener() {} },
  document: { addEventListener() {}, createElementNS() {} }, console, setTimeout, clearTimeout,
};
vm.createContext(entryContext);
vm.runInContext(code.replace('  A.validateLevels = function () {', entryProbeCode + '  A.validateLevels = function () {'), entryContext, { filename:'game.js' });
const entry = entryContext.window.__entryProbe;
for (const [level, start, speed] of [[1,18,40],[2,20,43],[3,22,46],[4,24,49],[5,26,52],[6,28,55],[7,28,58]]) {
  entry.setup(start,speed);
  let s = entry.state();
  if (s.chain.length !== 15 || s.spawned !== 15 || s.queued !== start-15 || s.visible !== 1 || s.chain.at(-1).p !== 0) {
    throw new Error(`第${level}关开局队列/可见球错误: ` + JSON.stringify(s));
  }
  const initialPos = entry.spawnPosition(0);
  const lead = s.chain.at(-1);
  if (lead.x !== initialPos.x || lead.y !== initialPos.y) throw new Error('首帧坐标与入口切线坐标不一致');
  // 450px/s 下约 2 秒形成约 15 球；连续补球，不等待逐颗定时器。
  let formedAt = 0;
  for (let t = 0; t < 3000; t += 40) {
    entry.step(40);
    if (!formedAt && entry.state().visible >= 15) formedAt = t + 40;
  }
  s = entry.state();
  if (!formedAt || formedAt > 2400 || s.chain.length < 15 || s.chain.length > 17) {
    throw new Error(`第${level}关未快速形成约 15 球: ` + JSON.stringify({formedAt,...s}));
  }
  if (s.chain.some(b => b.p > .35)) throw new Error(`第${level}关开局仍直接铺到右侧`);
  for (let i = 1; i < s.chain.length; i++) {
    const gap = (s.chain[i].p-s.chain[i-1].p)*3752;
    if (gap < 57.9 || gap > 66) throw new Error(`第${level}关连续球距异常: ` + JSON.stringify(s.chain));
  }
  // 15 球后恢复关卡速度；不设置逐颗定时停顿。
  for (let t = 0; t < 4000; t += 40) entry.step(40);
  if (entry.state().chain.length <= 15) throw new Error(`第${level}关成队后未继续正常出球`);
}
console.log('七关开局通过：约 2 秒形成 15 球，之后正常慢速连续出球，无逐颗定时停顿');
entry.setup(18,40);
for (let t = 0; t < 3000; t += 40) entry.step(40);
entry.pause(true);
const pausedBefore = entry.state();
for (let t = 0; t < 5000; t += 40) entry.step(40);
if (JSON.stringify(entry.state()) !== JSON.stringify(pausedBefore)) throw new Error('暂停期间仍在补发球');
entry.pause(false);
for (let t = 0; t < 4000; t += 40) entry.step(40);
if (entry.state().chain.length <= 15) throw new Error('恢复后未继续正常出球');
console.log('暂停/恢复发球通过：暂停不补发，恢复后继续');
entry.setup(18,40);
const newBall = entry.spawnPosition(-58/3752);
const origin = entry.spawnPosition(0);
if (newBall.x === origin.x && newBall.y === origin.y) throw new Error('新球仍在入口点闪跳，未使用入口外切线坐标');
console.log('入口坐标通过：新球首次即在入口外切线位置，不发生入口点/入口外二次跳变');

// 球链几何/结算回归：探针只注入内存，不写源码、不读写真实 data/。
// 使用生产 placeInsertedBall/settlePairs/update，避免另写一套测试规则。
// 规则预期：射入对先消；断口只登记一次，有间距时等待，接触后每 120ms 消一对。
const probeCode = `  window.__rulesProbe = {
    setup(chain, raw = false) {
      engine = { chain, shots: [], particles: [], score: 0, cleared: 0,
        paused: false, result: '', message: '', speed: 40, spawned: 48, total: 48 };
      pathLen = 3752;
      if (!raw) initializeBalls(engine);
      else advanceChain(engine, 0);
    },
    insert(base, kind, index, before = false, resolve = true) {
      const shot = { id: 'SHOT', kind, base, p: 0, x: 0, y: 0, color: '#000' };
      const at = placeInsertedBall(shot, { index, before,
        p: engine.chain[index].p + (before ? -1 : 1) * (DIAMETER + 2) / pathLen });
      if (resolve) settlePairs(at);
    },
    settle(chain, at) {
      engine = { chain, shots: [], particles: [], score: 0, cleared: 0,
        paused: false, result: '', message: '', speed: 40, spawned: 48, total: 48 };
      pathLen = 3752; settlePairs(at);
    },
    step(dt) { update(dt); },
    setupEntry(start, speed = 40) {
      const queue = starterMarbles({ start, initial:['b','p','m','f'], final:['a','ang'] });
      engine = { chain: [queue.shift()], queue, shots: [], particles: [], score: 0, cleared: 0,
        paused: false, result: '', message: '', speed, total: start + 30, spawned: 1, start };
      pathLen = 3752; spawnClock = 0; initializeBalls(engine);
    },
    state() { return { chain: engine.chain.map(b => ({ id: b.id, kind: b.kind, base: b.base, p: b.p })),
      queued: engine.queue ? engine.queue.length : 0, spawned: engine.spawned,
      pending: engine.pendingSeam ? engine.chain.indexOf(engine.pendingSeam.left) : null,
      score: engine.score, cleared: engine.cleared }; },
    spawn() { insertSpawn(); },
    pause(value) { engine.paused = value; },
  };
`;
const events = [];
App.sound = () => {};
App.log = {
  debug(module, event, payload) { events.push(JSON.parse(JSON.stringify({ event, ...payload }))); },
  info(module, event, payload) { events.push(JSON.parse(JSON.stringify({ event, ...payload }))); },
  warn() {}, error() {},
};
const probeContext = {
  window: { App, addEventListener() {} },
  document: { addEventListener() {}, createElementNS() {} },
  console, setTimeout, clearTimeout,
};
vm.createContext(probeContext);
vm.runInContext(code.replace('  A.validateLevels = function () {', probeCode + '  A.validateLevels = function () {'), probeContext, { filename: 'game.js' });
const probe = probeContext.window.__rulesProbe;
const ball = (kind, base, p = 0) => ({ kind, base, p, x: 0, y: 0, color: '#000' });
const clearEvents = () => events.filter(e => e.event === '配对/消除');

// 末对消除后没有新邻居，应正常停止；不得读取 chain[length] 或误消旧邻对。
probe.setup(['f','a','b','a','m','a','f','en'].map((base, i) => ball(i % 2 ? 'final' : 'initial', base)));
probe.insert('b', 'initial', 6);
let state = probe.state();
if (state.cleared !== 1 || state.score !== 100 || state.chain.length !== 7 || state.chain.at(-1).base !== 'f') {
  throw new Error('链尾消除边界错误: ' + JSON.stringify(state));
}
console.log('链尾消除通过：只消 ben，末端幸存球保留，无越界');

events.length = 0;
// 两连消：射入 b 与 en 消 ben；断口 m + a 已有 60px 弧长间距，可继续消 ma。
const touchingChain = [
  ['initial','m',.10], ['initial','b',.132], ['final','en',.148], ['final','a',.116],
].map(([kind, base, p]) => ball(kind, base, p));
probe.settle(touchingChain, 1);
probe.step(120);
state = probe.state();
if (state.cleared !== 2 || state.score !== 240 || state.chain.length > 1) {
  throw new Error('接触断口没有完成合法连锁: ' + JSON.stringify(state));
}
if (state.chain.length === 1 && state.chain[0].p >= 0) throw new Error('清空后新球瞬移到轨道内: ' + JSON.stringify(state));
if (clearEvents().map(e => e.syllable).join('>') !== 'ben>ma' || clearEvents().some(e => e.gapPx > 61)) {
  throw new Error('接触断口连锁内容/距离错误: ' + JSON.stringify(clearEvents()));
}
console.log('接触断口连锁通过：ben > ma，100 + 140 分');

events.length = 0;
// 射入对立即消，新断口即使接触也必须等到 120ms，不得同帧清掉第二对。
probe.settle([
  ball('initial','m',.10), ball('initial','b',.132),
  ball('final','en',.148), ball('final','a',.116),
], 1);
if (probe.state().cleared !== 1 || probe.state().chain.length !== 2) throw new Error('首对没有独立结算');
probe.step(119);
if (probe.state().cleared !== 1) throw new Error('连锁在 120ms 前消除');
probe.step(1);
state = probe.state();
if (state.cleared !== 2 || state.score !== 240 || state.chain.length !== 0) throw new Error('连锁没有按 120ms 节奏结算: ' + JSON.stringify(state));
console.log('连锁节奏通过：119ms 不提前，120ms 消第二对');

events.length = 0;
// 同一组字母，只改变断口球距：1125px 时不得立即或稍后提前消除。
probe.settle([
  ball('initial','m',.10), ball('initial','b',.132),
  ball('final','en',.148), ball('final','a',.40),
], 1);
for (let i = 0; i < 30; i++) probe.step(1000/60);
state = probe.state();
if (state.cleared !== 1 || state.chain.length !== 2 || state.pending !== 0) throw new Error('远距断口被误消: ' + JSON.stringify(state));
if (clearEvents().length !== 1 || clearEvents()[0].gapPx > 61) throw new Error('消除跨越了实际空隙');
console.log('远距断口通过：1125px 合法组合等待，0.5 秒后仍未误消');

events.length = 0;
probe.setup([ball('initial','f'), ball('final','a'), ball('initial','f'), ball('final','en')]);
probe.step(0);
const spaced = probe.state().chain;
// 实际断口距约 300px，远大于 58px 球径；合法拼音也不能同帧消除。
spaced[1].p += .08; spaced[2].p += .08; spaced[3].p += .08;
probe.setup(spaced, true);
const beforeFrontP = probe.state().chain[1].p;
probe.insert('a', 'final', 0, true);
state = probe.state();
if (state.cleared !== 1 || state.chain.length !== 3) throw new Error('隔空合法邻对被立即连锁');
if (state.chain[0].p !== beforeFrontP) throw new Error('消除把幸存前段倒拉');
probe.step(1000/60);
if (probe.state().cleared !== 1) throw new Error('隔空组合在物理合拢时自行消除');
const distant = clearEvents();
if (distant.length !== 1 || distant[0].gapPx > 61) throw new Error('隔空断口未按实际接触距离结算');
console.log('隔空断口通过：只消射入对，不跨空隙连锁，也不自动清空');

for (const before of [false, true]) {
  probe.setup([ball('initial','m'), ball('final','ang'), ball('initial','f')]);
  const beforeChain = probe.state().chain;
  const targetP = beforeChain[1].p, originalHeadP = beforeChain.at(-1).p;
  const originalGap = (beforeChain[2].p-beforeChain[1].p)*3752;
  probe.insert('f', 'initial', 1, before, false);
  const chain = probe.state().chain;
  for (let i = 1; i < chain.length; i++) {
    if ((chain[i].p - chain[i-1].p) * 3752 < originalGap - .001) throw new Error('插入后相邻球重叠');
  }
  const at = before ? 1 : 2;
  const expectedP = targetP + (before ? -60 : 60) / 3752;
  if (Math.abs(chain[at].p - expectedP) > 1e-9) throw new Error('新球未占据目标前/后一个球位: ' + JSON.stringify(chain));
  if (chain.at(-1).p < originalHeadP - 1e-9) throw new Error('插入把链头向后拉');
  if (chain.some(b => b.p < -.2)) throw new Error('插入把前段拉出轨道');
}
console.log('前插/后插通过：相邻球不重叠，后段不倒拉');
console.log('注意：完整宿主交互与真实轨道几何另在隔离 DataDir 中验收。');
