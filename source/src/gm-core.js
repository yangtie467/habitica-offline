/* ================= GM 工具：调整钻石、金币与游戏时间 =================
   原理：
   - 钻石/金币：直接修改存档中的 balance（宝石 = balance * 4）与 stats.gp。
   - 时间：存档中的 gmTimeOffset（毫秒）叠加到 App.now() 上。
     游戏所有"今天/是否到期/每日结算"判断都经过 App.now()，
     因此修改偏移量即可整体前移或后移时间。
   本模块只负责数据操作，界面在 gm-ui.js 中。 */
(function () {
  const A = window.App;
  const DAY = 86400000;

  function requireState () {
    if (!A.state) throw new Error('游戏尚未加载完成');
    return A.state;
  }

  /* 金币：可正可负，结果不低于 0 */
  A.gmAddGold = function (delta) {
    const s = requireState();
    const n = Math.round(Number(delta) || 0);
    s.user.stats.gp = Math.max(0, (s.user.stats.gp || 0) + n);
    A.save();
    return s.user.stats.gp;
  };

  /* 钻石：界面以"宝石数"计，内部以 balance（1 balance = 4 宝石）存储 */
  A.gmAddGems = function (delta) {
    const s = requireState();
    const n = Math.round(Number(delta) || 0);
    const cur = Math.round((s.user.balance || 0) * 4);
    const next = Math.max(0, cur + n);
    s.user.balance = next / 4;
    A.save();
    return next;
  };

  A.gmSetGold = function (value) {
    const s = requireState();
    s.user.stats.gp = Math.max(0, Math.round(Number(value) || 0));
    A.save();
    return s.user.stats.gp;
  };

  A.gmSetGems = function (value) {
    const s = requireState();
    const v = Math.max(0, Math.round(Number(value) || 0));
    s.user.balance = v / 4;
    A.save();
    return v;
  };

  /* 当前模拟时间（毫秒）与偏移 */
  A.gmOffset = function () {
    return Number((A.state && A.state.gmTimeOffset) || 0);
  };

  A.gmSimulatedNow = function () {
    return Date.now() + A.gmOffset();
  };

  /* 时间被拨回（设为过去的时刻 / 恢复真实时间）后，上次结算时间不能停留在未来：
     否则 missedDays 恒为 0，每日任务会一直不刷新，直到真实时间追上那个时刻。 */
  function alignLastCronToNow () {
    const s = requireState();
    const now = A.now();
    if (s.lastCron && s.lastCron > now) {
      const old = s.lastCron;
      s.lastCron = now;
      if (A.log) A.log.warn('时间', '上次结算时间晚于当前游戏时间，已对齐到当前，避免每日任务卡住不刷新', { oldLastCron: old, now });
    }
  }

  /* 把模拟时间设为某个时刻（ts 为毫秒），偏移 = ts - 真实时间 */
  A.gmSetSimulatedTime = function (ts) {
    const s = requireState();
    const target = Number(ts);
    if (!isFinite(target)) throw new Error('时间格式不正确');
    s.gmTimeOffset = target - Date.now();
    alignLastCronToNow();
    A.save();
    return s.gmTimeOffset;
  };

  /* 恢复真实时间 */
  A.gmResetTime = function () {
    const s = requireState();
    s.gmTimeOffset = 0;
    alignLastCronToNow();
    A.save();
  };

  /* 跳到下一天：目标为"下一个日切时刻"之后的那一刻。
     例：当前 12-03 09:00，日切为 0:00，则跳到 12-04 00:00。
     跳过去之后立即执行一次每日结算，并把最近结算时间对齐，
     避免结算被重复触发。 */
  A.gmNextDay = function () {
    const s = requireState();
    const cur = A.now();
    const nextCut = A.nextCronAt();
    // nextCronAt 是"今天的日切 + 1 天"，即下一个日切时刻
    const targetNow = Math.max(nextCut, cur) + 1;
    const delta = targetNow - cur;
    s.gmTimeOffset = (s.gmTimeOffset || 0) + delta;
    A.save();
    const ran = A.runCron(false);
    A.save();
    return { from: cur, to: A.now(), delta, ran };
  };

  /* 时间格式化（给界面展示用） */
  A.gmFormatTime = function (ts) {
    const d = new Date(ts);
    const pad = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  };

  /* 把 "YYYY-MM-DDTHH:mm" 解析为毫秒（本地时间） */
  A.gmParseLocal = function (str) {
    if (!str) return NaN;
    const t = new Date(str).getTime();
    return t;
  };

  A.gmDayMs = DAY;
})();
