/* ================= 自动埋点：包装全部业务入口 =================
   为什么这样做：业务函数有 70 多个，逐个手写日志既容易漏又容易改坏逻辑。
   这里在加载完成后统一包装，记录：
     - 调用参数（做过摘要，不会塞 DOM/函数/超长字符串）
     - 调用前后的状态差异（等级、血、金币、钻石、副本进度、任务数、时间偏移）
     - 抛出的异常（连同堆栈）
   高频只读的渲染函数不包装，避免刷屏与额外开销。 */
(function () {
  const A = window.App;
  if (!A || !A.log || A.__instrumented) return;
  A.__instrumented = true;

  // 不包装：纯渲染、纯查询、高频、或自身就会写日志
  const SKIP = new Set([
    'render', 'renderTasks', 'renderCharacter', 'renderInventory', 'renderShop', 'renderQuests',
    'renderAchievements', 'renderSettings', 'renderGM', 'renderLog', 'applyDensity',
    'renderGame', 'renderFlip', 'flipStartGrade', 'flipLeave', 'flipBusy', 'arcadeNormalize', 'pinyinPairOK', 'pinyinSyllable', 'gameBusy', 'gameDebug',
    'todayStats', 'gmOffset', 'gmSimulatedNow', 'gmFormatTime', 'gmParseLocal', 'log',
    'img', 'icon', 'partImg', 'partName', 'avatarHTML', 'avatarSVG', 'petSVG', 'safeText',
    'esc', 'num', 'gems', 'gp', 'uid', 'hasImg', 'currentQuest', 'questComplete',
    'gmFormatTime', 'gmParseLocal', 'gmOffset', 'gmSimulatedNow',
    'closeModal', 'save', 'sound', 'toast', 'float', 'switchTab', 'checkAchievements',
    'appearancePanel', 'openModal',
    // 纯时间/查询函数：每次渲染、快照都会调用，记录会刷屏（这是此前 600 条被占满的根源）
    'now', 'dayProgress', 'nextCronAt', 'missedDays', 'themeExists', 'slotImg', 'itemName',
    'gearItem', 'questData', 'achievementGroups', 'todayStats', 'applyDensity', 'addGems',
    'getGems', 'renderEquipmentPicker', 'openTaskModal', 'openFeedModal', 'openHatchModal',
    'renderLog', 'renderSettings', 'renderGM', 'renderTasks', 'dayStartHour', 'dayStart',
    'doHatch', 'gmFormatTime',
    'storageInfo', 'storageCardHTML', 'fetchMeta', 'refreshBackups', 'readBackup', 'manualBackup', 'renderStatus',
    'armoirePool', 'armoireOwned', 'armoireSpecialPool', 'armoireSpecialFoodPool', 'foodUnlocked', 'unlockFood',
    'showCorrupt', 'syncNow', 'startSync', 'flush', 'applyState', 'newState', 'normalizeSave', 'encodeSave',
    'parseSave', 'legacyXmlFromBrowser', 'loadBackupList', 'exportXmlFile', 'exportSave', 'showFileScreen',
  ]);

  // 明确排除：有特殊副作用或已被单独打点
  const SPECIAL = {
    addGems: '货币', runCron: '结算', settleQuest: '副本', questAfterScore: '副本',
    afterScore: '任务', finishQuest: '副本',
    gmAddGold: '金币', gmAddGems: '钻石', gmSetGold: '金币', gmSetGems: '钻石',
    gmNextDay: '时间', gmSetSimulatedTime: '时间', gmResetTime: '时间', gmTimeOffset: '时间',
    scoreHabit: '任务', toggleDaily: '任务', toggleTodo: '任务', buyReward: '任务',
    deleteTask: '任务', saveTaskForm: '任务', clearCompletedTodos: '任务', tagAdd: '任务',
    allocateStat: '角色', changeClass: '角色', castSpell: '技能', castOnTask: '技能',
    equipItem: '装备', buyGear: '商店', buyItem: '商店', buyHealthPotion: '商店', buyArmoire: '商店',
    doHatch: '宠物', mountPet: '宠物',
    startQuest: '副本', abortQuest: '副本', buyQuestDirect: '副本',
    givePack: '设置', exportSave: '存档', importSave: '存档',
  };

  // 模块归属推断：按函数名前缀/语义归类，让日志面板的筛选有意义
  function moduleOf (name) {
    if (SPECIAL[name]) return SPECIAL[name];
    if (/^(gm)/i.test(name)) return 'GM';
    if (/^(quest|settleQuest|finishQuest|questAfterScore)/i.test(name)) return '副本';
    if (/^(buy|shop|gear|equip)/i.test(name)) return '商店';
    if (/^(cast|spell|alloc|changeClass)/i.test(name)) return '角色';
    if (/^(hatch|feed|mount|pet)/i.test(name)) return '宠物';
    if (/^(score|toggle|task|clear|tag)/i.test(name)) return '任务';
    if (/^(export|import|reset)/i.test(name)) return '存档';
    if (/^(sound|give|open|render|apply)/i.test(name)) return '界面';
    return '其他';
  }

  let installed = 0;
  let depth = 0; // 重入深度：包装执行期间的日志不再触发快照，避免递归

  function wrap (name) {
    const orig = A[name];
    if (typeof orig !== 'function') return;
    if (orig.__logged) return;

    const mod = moduleOf(name);
    // 少数函数的默认事件名不够直观，换成可读描述
    const READABLE = {
      addGems: '钻石变动', saveTaskForm: '保存任务表单', buyGear: '购买装备', buyItem: '购买物品',
      startQuest: '开始副本', abortQuest: '放弃副本', buyQuestDirect: '购买卷轴', finishQuest: '副本完成',
      settleQuest: '副本结算', questAfterScore: '副本进度', castSpell: '施放技能', castOnTask: '对任务施法',
      allocateStat: '分配属性', changeClass: '转职', equipItem: '装备物品', doHatch: '孵化宠物',
      mountPet: '骑乘坐骑', openFeedModal: '打开喂食', buyHealthPotion: '购买药水', buyArmoire: '开启宝箱',
      gmAddGold: 'GM 加金币', gmAddGems: 'GM 加钻石', gmSetGold: 'GM 设金币', gmSetGems: 'GM 设钻石',
      gmNextDay: 'GM 跳到下一天', gmResetTime: 'GM 恢复时间', gmSetSimulatedTime: 'GM 设时间',
      exportSave: '导出存档', importSave: '导入存档', saveTaskForm: '保存任务表单',
      deleteTask: '删除任务', clearCompletedTodos: '清除已完成待办', toggleTaskTag: '切换标签', tagAdd: '新建标签',
      givePack: '领取补给包', scoreHabit: '习惯打分', toggleDaily: '日记打卡', toggleTodo: '待办打卡', buyReward: '兑换奖励',
    };
    const label = READABLE[name] || name;

    function wrapped () {
      const args = Array.prototype.slice.call(arguments);
      // 进入包装：快照只在最外层取一次，内部调用不再重复快照
      if (depth > 0) return orig.apply(this, args);
      depth++;
      const before = A.log.snapshot();
      const isDebug = A.log.debugEnabled();
      if (isDebug) A.log.debug(mod, label + ' 调用', { args: A.log.summarize(args) });

      let result;
      try {
        result = orig.apply(this, args);
      } catch (err) {
        depth--;
        A.log.error(mod, label + ' 抛出异常', {
          args: A.log.summarize(args),
          message: err && err.message,
          stack: err && err.stack ? String(err.stack).split('\n').slice(0, 4).join(' | ') : null,
        });
        throw err;
      }

      // Promise 也要跟踪结果
      if (result && typeof result.then === 'function') {
        depth--;
        return result.then(v => {
          const d = A.log.diff(before, A.log.snapshot());
          A.log.info(mod, label + ' 完成', d || undefined);
          return v;
        }, err => {
          A.log.error(mod, label + ' 异步失败', { message: err && err.message, stack: err && err.stack ? String(err.stack).split('\n').slice(0, 4).join(' | ') : null });
          throw err;
        });
      }

      depth--;
      const d = A.log.diff(before, A.log.snapshot());
      // 有状态变化时，参数与差异一起记录，默认级别即可看出"对什么做了什么"
      if (d) A.log.info(mod, label, Object.assign({ args: A.log.summarize(args) }, d));
      else if (isDebug && args.length) A.log.debug(mod, label + ' 无状态变化', { args: A.log.summarize(args) });

      return result;
    }

    wrapped.__logged = true;
    wrapped.__original = orig;
    A[name] = wrapped;
    installed++;
  }

  Object.keys(A).forEach(name => {
    if (SKIP.has(name)) return;
    if (name.startsWith('_')) return;
    wrap(name);
  });

  A.log.info('boot', '自动埋点已安装', { wrapped: installed, skipped: SKIP.size });
  A.__instrumentedCount = installed;
})();
