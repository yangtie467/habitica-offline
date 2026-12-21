/* ================= 游戏厅：小学英语单词翻翻乐 =================
   从独立项目合并而来：1–5 年级共 546 词，图片 × 英文单词配对。
   - 不增加任何经验/金币/宝石奖励，不写入主存档或浏览器存储。
   - 所有样式前缀为 .flip-*，所有交互走 data-act="flip-*" 事件委托。 */
(function () {
  const A = window.App;
  const PAIRS_PER_GAME = 8;
  const GRADE_NAMES = { 1: '一年级', 2: '二年级', 3: '三年级', 4: '四年级', 5: '五年级', 6: '六年级' };

  const state = {
    grade: 1,
    topic: 'all',
    deck: [],
    first: null,
    second: null,
    lock: false,
    moves: 0,
    matched: 0,
    elapsedMs: 0,
    lastTickAt: 0,
    timerId: null,
    flipBackTimer: null,
    winTimer: null,
    sfxTimers: [],
    toastTimer: null,
    roundId: 0,
    sound: true,
    won: false,
    showWinModal: false,
    hint: '翻开两张卡片，把图片和英文单词配成一对',
    toastMsg: '',
    pausedByTab: false,
  };

  let audioCtx = null;
  let mountSeq = 0;

  function words () {
    return Array.isArray(A.FLIP_WORDS) ? A.FLIP_WORDS : [];
  }

  function shuffle (arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function fmtTime (ms) {
    const s = Math.floor((ms || 0) / 1000);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ':' + (r < 10 ? '0' + r : r);
  }

  function clearPendingTimers () {
    if (state.flipBackTimer) { clearTimeout(state.flipBackTimer); state.flipBackTimer = null; }
    if (state.winTimer) { clearTimeout(state.winTimer); state.winTimer = null; }
    if (state.sfxTimers.length) {
      state.sfxTimers.forEach(id => clearTimeout(id));
      state.sfxTimers = [];
    }
  }

  function stopTimer () {
    if (state.lastTickAt) {
      state.elapsedMs += Math.max(0, Date.now() - state.lastTickAt);
      state.lastTickAt = 0;
    }
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function currentElapsedMs () {
    return state.elapsedMs + (state.lastTickAt ? Math.max(0, Date.now() - state.lastTickAt) : 0);
  }

  function startTimer () {
    if (state.won || state.timerId) return;
    state.lastTickAt = Date.now();
    state.timerId = setInterval(() => {
      const tEl = document.getElementById('flip-timer');
      if (!tEl) { stopTimer(); return; }
      tEl.textContent = fmtTime(currentElapsedMs());
    }, 250);
  }

  function scheduleSfx (fn, delay) {
    const round = state.roundId;
    const id = setTimeout(() => {
      state.sfxTimers = state.sfxTimers.filter(t => t !== id);
      if (state.roundId !== round) return;
      fn();
    }, delay);
    state.sfxTimers.push(id);
  }

  function beep (freq, dur, type, gainValue) {
    if (!state.sound) return;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        audioCtx.resume();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      const now = audioCtx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainValue || 0.08, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (e) { /* 忽略音频上下文异常 */ }
  }

  function sfxFlip () { beep(660, 0.09, 'triangle', 0.05); }
  function sfxMatch () {
    beep(784, 0.12, 'sine', 0.08);
    scheduleSfx(() => beep(1046, 0.16, 'sine', 0.07), 90);
  }
  function sfxWrong () { beep(220, 0.16, 'sine', 0.06); }
  function sfxWin () {
    [523, 659, 784, 1046].forEach((f, i) => {
      scheduleSfx(() => beep(f, 0.2, 'sine', 0.08), i * 110);
    });
  }

  function speak (text) {
    if (!state.sound || !text) return;
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 0.82;
      u.pitch = 1.08;
      window.speechSynthesis.speak(u);
    } catch (e) { /* 忽略语音合成异常 */ }
  }

  function showToast (msg) {
    const el = document.getElementById('flip-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      state.toastTimer = null;
      const cur = document.getElementById('flip-toast');
      if (cur) cur.classList.remove('show');
    }, 1300);
  }

  function gradeList () {
    const counts = {};
    words().forEach(w => { counts[w.grade] = (counts[w.grade] || 0) + 1; });
    return Object.keys(counts)
      .map(Number)
      .filter(g => counts[g] >= PAIRS_PER_GAME)
      .sort((a, b) => a - b)
      .map(g => ({ grade: g, count: counts[g] }));
  }

  function gradeWords () {
    return words().filter(w => w.grade === state.grade);
  }

  function pool () {
    const list = gradeWords();
    if (state.topic === 'all') return list;
    return list.filter(w => w.unit === state.topic);
  }

  function updateTopicsMask () {
    const el = document.getElementById('flip-topics');
    if (el) el.classList.toggle('has-overflow', el.scrollWidth > el.clientWidth + 2);
  }

  function fitWords () {
    const board = document.getElementById('flip-board');
    if (!board) return;
    const nodes = board.querySelectorAll('.flip-word');
    Array.prototype.forEach.call(nodes, node => {
      node.style.whiteSpace = '';
      node.style.lineHeight = '';
      node.style.fontSize = '';
      node.style.overflowWrap = '';
      if (!node.clientWidth) return;
      let size = parseFloat(window.getComputedStyle(node).fontSize);
      const min = 8;
      let guard = 0;
      while (node.scrollWidth > node.clientWidth && size > min && guard < 60) {
        size -= 0.8;
        node.style.fontSize = size + 'px';
        guard++;
      }
      if (node.scrollWidth > node.clientWidth) {
        node.style.whiteSpace = 'normal';
        node.style.lineHeight = '1.02';
        node.style.overflowWrap = 'anywhere';
      }
    });
  }

  function buildGrades () {
    const el = document.getElementById('flip-grades');
    if (!el) return;
    const list = gradeList();
    if (list.length <= 1) {
      el.style.display = 'none';
      return;
    }
    el.style.display = '';
    el.innerHTML = '';
    list.forEach(g => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'flip-grade' + (g.grade === state.grade ? ' active' : '');
      btn.dataset.act = 'flip-grade';
      btn.dataset.grade = String(g.grade);
      btn.textContent = GRADE_NAMES[g.grade] || (g.grade + '年级');
      el.appendChild(btn);
    });
  }

  function buildTopics () {
    const el = document.getElementById('flip-topics');
    if (!el) return;
    const counts = {};
    const gw = gradeWords();
    gw.forEach(w => { counts[w.unit] = (counts[w.unit] || 0) + 1; });

    const list = [{ key: 'all', label: '全部', count: gw.length }];
    Object.keys(counts)
      .filter(u => counts[u] >= PAIRS_PER_GAME)
      .sort((a, b) => counts[b] - counts[a])
      .forEach(u => list.push({ key: u, label: u, count: counts[u] }));

    el.innerHTML = '';
    list.forEach(t => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'flip-topic' + (t.key === state.topic ? ' active' : '');
      btn.dataset.act = 'flip-topic';
      btn.dataset.key = t.key;
      btn.textContent = t.label;
      const small = document.createElement('small');
      small.textContent = String(t.count);
      btn.appendChild(small);
      el.appendChild(btn);
    });
    updateTopicsMask();
  }

  function renderDots () {
    const el = document.getElementById('flip-dots');
    if (!el) return;
    el.innerHTML = '';
    for (let i = 0; i < PAIRS_PER_GAME; i++) {
      const d = document.createElement('span');
      d.className = 'flip-dot' + (i < state.matched ? ' on' : '');
      el.appendChild(d);
    }
  }

  function updateHUD () {
    const movesEl = document.getElementById('flip-moves');
    const pairsEl = document.getElementById('flip-pairs');
    const timerEl = document.getElementById('flip-timer');
    const hintEl = document.getElementById('flip-hint');
    const dotsEl = document.getElementById('flip-dots');
    if (movesEl) movesEl.textContent = String(state.moves);
    if (pairsEl) pairsEl.textContent = state.matched + '/' + PAIRS_PER_GAME;
    if (timerEl) timerEl.textContent = fmtTime(currentElapsedMs());
    if (hintEl) hintEl.textContent = state.hint;
    if (dotsEl) {
      const dots = dotsEl.children;
      for (let i = 0; i < dots.length; i++) {
        dots[i].classList.toggle('on', i < state.matched);
      }
    }
  }

  function setWinModal (show, restoreFocus) {
    const winEl = document.getElementById('flip-win');
    if (!winEl) return;
    state.showWinModal = !!show;
    const wasOpen = winEl.classList.contains('show');
    const focusInside = winEl.contains(document.activeElement);
    if (show) {
      const starsEl = document.getElementById('flip-win-stars');
      const statsEl = document.getElementById('flip-win-stats');
      let stars = 1;
      if (state.moves <= 11) stars = 3;
      else if (state.moves <= 16) stars = 2;
      if (starsEl) {
        let html = '';
        for (let i = 0; i < 3; i++) html += '<span class="' + (i < stars ? '' : 'dim') + '">⭐</span>';
        starsEl.innerHTML = html;
      }
      if (statsEl) {
        statsEl.textContent = '用了 ' + state.moves + ' 步 · ' + fmtTime(currentElapsedMs()) + ' · ' + PAIRS_PER_GAME + ' 对单词';
      }
      winEl.inert = false;
      winEl.classList.add('show');
      winEl.setAttribute('aria-hidden', 'false');
      const againBtn = document.getElementById('flip-btn-again');
      if (againBtn) againBtn.focus();
    } else {
      winEl.classList.remove('show');
      winEl.setAttribute('aria-hidden', 'true');
      winEl.inert = true;
      if (wasOpen && restoreFocus && focusInside) {
        const restartBtn = document.getElementById('flip-btn-restart');
        if (restartBtn) restartBtn.focus();
      }
    }
  }

  function renderBoard () {
    const board = document.getElementById('flip-board');
    if (!board) return;
    board.innerHTML = '';
    const frag = document.createDocumentFragment();

    state.deck.forEach((item, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'flip-card' + (item.flipped ? ' flipped' : '') + (item.matched ? ' matched' : '');
      card.dataset.act = 'flip-card';
      card.dataset.idx = String(idx);

      const inner = document.createElement('div');
      inner.className = 'flip-card-inner';

      const back = document.createElement('div');
      back.className = 'flip-card-face flip-card-back';

      const front = document.createElement('div');
      if (item.kind === 'image') {
        front.className = 'flip-card-face flip-card-front flip-image-card';

        const imgBox = document.createElement('div');
        imgBox.className = 'flip-img-box';

        const img = document.createElement('img');
        img.src = item.word.image;
        img.alt = item.word.chinese;
        img.loading = 'eager';
        img.draggable = false;
        imgBox.appendChild(img);
        front.appendChild(imgBox);

        const tag = document.createElement('span');
        tag.className = 'flip-cn-tag';
        tag.textContent = item.word.chinese;
        front.appendChild(tag);
      } else {
        front.className = 'flip-card-face flip-card-front flip-word-card';

        const wordMain = document.createElement('div');
        wordMain.className = 'flip-word-main';

        const word = document.createElement('span');
        word.className = 'flip-word';
        word.textContent = item.word.word;
        wordMain.appendChild(word);

        const ph = document.createElement('span');
        ph.className = 'flip-phonetic';
        ph.textContent = item.word.phonetic;
        wordMain.appendChild(ph);
        front.appendChild(wordMain);

        const tag2 = document.createElement('span');
        tag2.className = 'flip-cn-tag';
        tag2.textContent = item.word.chinese;
        front.appendChild(tag2);
      }

      inner.appendChild(back);
      inner.appendChild(front);
      card.appendChild(inner);
      frag.appendChild(card);
    });

    board.appendChild(frag);
    fitWords();
  }

  function newGame () {
    stopTimer();
    clearPendingTimers();
    state.roundId++;
    state.first = null;
    state.second = null;
    state.lock = false;
    state.moves = 0;
    state.matched = 0;
    state.elapsedMs = 0;
    state.lastTickAt = 0;
    state.won = false;
    state.showWinModal = false;
    state.hint = '翻开两张卡片，把图片和英文单词配成一对';
    setWinModal(false, false);

    const picked = shuffle(pool()).slice(0, PAIRS_PER_GAME);
    const deck = [];
    picked.forEach(w => {
      deck.push({ word: w, kind: 'image', flipped: false, matched: false });
      deck.push({ word: w, kind: 'word', flipped: false, matched: false });
    });
    state.deck = shuffle(deck);

    renderDots();
    renderBoard();
    updateHUD();
  }

  function onCardClick (cardBtn) {
    if (state.lock || state.won) return;
    const idx = Number(cardBtn.dataset.idx);
    const item = state.deck[idx];
    if (!item || item.matched || item.flipped) return;

    item.flipped = true;
    cardBtn.classList.add('flipped');
    sfxFlip();
    startTimer();

    if (!state.first) {
      state.first = { idx, card: cardBtn, item };
      if (item.kind === 'word') speak(item.word.word);
      state.hint = '再翻一张，找出它对应的' + (item.kind === 'word' ? '图片' : '单词');
      updateHUD();
      return;
    }

    state.second = { idx, card: cardBtn, item };
    state.moves++;

    const a = state.first;
    const b = state.second;

    if (a.item.word.id === b.item.word.id && a.item.kind !== b.item.kind) {
      a.item.matched = true;
      b.item.matched = true;
      a.card.classList.add('matched');
      b.card.classList.add('matched');
      state.matched++;
      sfxMatch();
      speak(b.item.word.word);
      showToast(b.item.word.word + ' · ' + b.item.word.chinese);
      state.first = null;
      state.second = null;

      if (state.matched === PAIRS_PER_GAME) {
        state.won = true;
        stopTimer();
        state.hint = '本局完成，点“再来一局”继续';
        updateHUD();
        const winRound = state.roundId;
        state.winTimer = setTimeout(() => {
          state.winTimer = null;
          if (state.roundId !== winRound) return;
          sfxWin();
          setWinModal(true, false);
        }, 520);
      } else {
        state.hint = '配对成功！继续找下一对';
        updateHUD();
      }
    } else {
      state.lock = true;
      const failRound = state.roundId;
      state.hint = '不是一对，再试试看';
      updateHUD();

      state.flipBackTimer = setTimeout(() => {
        if (state.roundId !== failRound) return;
        a.card.classList.add('wrong');
        b.card.classList.add('wrong');
        sfxWrong();

        state.flipBackTimer = setTimeout(() => {
          state.flipBackTimer = null;
          if (state.roundId !== failRound) return;
          a.item.flipped = false;
          b.item.flipped = false;
          a.card.classList.remove('flipped', 'wrong');
          b.card.classList.remove('flipped', 'wrong');
          state.first = null;
          state.second = null;
          state.lock = false;
        }, 420);
      }, 380);
    }
  }

  function mountFlip () {
    const board = document.getElementById('flip-board');
    if (!board) return;
    state.pausedByTab = false;

    const list = gradeList();
    if (!words().length || !list.length) {
      const gradesEl = document.getElementById('flip-grades');
      if (gradesEl) gradesEl.style.display = 'none';
      state.hint = !words().length ? '词库加载失败' : ('词库词数不足，每个年级至少需要 ' + PAIRS_PER_GAME + ' 个单词');
      updateHUD();
      return;
    }

    const available = list.map(g => g.grade);
    if (available.indexOf(state.grade) < 0) state.grade = available[0];

    buildGrades();
    buildTopics();

    if (!state.deck.length) {
      newGame();
    } else {
      renderDots();
      renderBoard();
      updateHUD();
      setWinModal(state.showWinModal, false);
      if (state.elapsedMs > 0 && !state.won) startTimer();
    }
  }

  A.renderFlip = function () {
    const seq = ++mountSeq;
    setTimeout(() => {
      if (seq === mountSeq) mountFlip();
    }, 0);

    return `<div class="game-heading">
      <div><div class="section-title">游戏厅 · 小学英语单词翻翻乐</div><div class="small mut">看图找单词，一局 8 对，覆盖 1–5 年级 546 个词汇。</div></div>
      <div><button class="btn ghost sm" data-act="flip-home">‹ 返回游戏厅</button></div>
    </div>
    <div class="card flip-shell">
      <div class="flip-app">
        <header class="flip-topbar">
          <div class="flip-brand">
            <div class="flip-logo" aria-hidden="true">🐻</div>
            <div class="flip-brand-text">
              <h3>小学英语单词翻翻乐</h3>
              <p>看图找单词 · 一局 8 对</p>
            </div>
          </div>
          <div class="flip-hud">
            <div class="flip-chip"><span>步数</span><b id="flip-moves">${state.moves}</b></div>
            <div class="flip-chip"><span>配对</span><b id="flip-pairs">${state.matched}/${PAIRS_PER_GAME}</b></div>
            <div class="flip-chip"><span>用时</span><b id="flip-timer">${fmtTime(currentElapsedMs())}</b></div>
            <button type="button" class="flip-icon-btn ${state.sound ? '' : 'off'}" id="flip-btn-sound" data-act="flip-sound" title="音效开关" aria-label="音效开关" aria-pressed="${!state.sound}">${state.sound ? '🔊' : '🔇'}</button>
            <button type="button" class="flip-icon-btn" id="flip-btn-restart" data-act="flip-restart" title="重新开始" aria-label="重新开始">🔄</button>
          </div>
        </header>

        <nav class="flip-grades" id="flip-grades" aria-label="年级选择"></nav>
        <nav class="flip-topics" id="flip-topics" aria-label="主题筛选"></nav>

        <main class="flip-board-wrap">
          <div class="flip-board" id="flip-board"></div>
        </main>

        <footer class="flip-footer">
          <div class="flip-dots" id="flip-dots" aria-hidden="true"></div>
          <p class="flip-hint" id="flip-hint">${A.esc(state.hint)}</p>
        </footer>

        <div class="flip-toast" id="flip-toast" role="status" aria-live="polite"></div>

        <div class="flip-win" id="flip-win" aria-hidden="true">
          <div class="flip-win-card">
            <div class="flip-win-emoji">🎉</div>
            <h2>全部配对成功！</h2>
            <div class="flip-stars" id="flip-win-stars"></div>
            <p class="flip-win-stats" id="flip-win-stats"></p>
            <div class="flip-win-actions">
              <button type="button" class="flip-btn primary" id="flip-btn-again" data-act="flip-again">再来一局</button>
              <button type="button" class="flip-btn ghost" id="flip-btn-close" data-act="flip-close">看看牌面</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  };

  A.flipStartGrade = function (g) {
    const n = Number(g);
    const available = gradeList().map(x => x.grade);
    if (available.indexOf(n) >= 0) {
      state.grade = n;
      state.topic = 'all';
    }
    state.deck = [];
  };

  A.flipLeave = function () {
    stopTimer();
    clearPendingTimers();
    state.pausedByTab = false;
    state.deck = [];
    state.first = null;
    state.second = null;
    state.lock = false;
    state.showWinModal = false;
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
  };

  A.flipBusy = function (forcePause) {
    if (forcePause === false) {
      state.pausedByTab = true;
      stopTimer();
      clearPendingTimers();
      if (state.first && state.second) {
        state.first.item.flipped = false;
        state.second.item.flipped = false;
        state.first = null;
        state.second = null;
        state.lock = false;
      }
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
      return true;
    }
    return !state.pausedByTab && !!document.getElementById('flip-board');
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'flip-card') {
      onCardClick(el);
    } else if (act === 'flip-grade') {
      const g = Number(el.dataset.grade);
      if (state.grade === g) return;
      state.grade = g;
      state.topic = 'all';
      const gradesEl = document.getElementById('flip-grades');
      if (gradesEl) {
        Array.prototype.forEach.call(gradesEl.children, c => {
          c.classList.toggle('active', Number(c.dataset.grade) === state.grade);
        });
      }
      buildTopics();
      newGame();
    } else if (act === 'flip-topic') {
      const key = el.dataset.key;
      if (state.topic === key) return;
      state.topic = key;
      const topicsEl = document.getElementById('flip-topics');
      if (topicsEl) {
        Array.prototype.forEach.call(topicsEl.children, c => {
          c.classList.toggle('active', c.dataset.key === state.topic);
        });
      }
      newGame();
    } else if (act === 'flip-restart' || act === 'flip-again') {
      newGame();
    } else if (act === 'flip-close') {
      setWinModal(false, true);
      state.hint = '本局已完成，点右上角 🔄 再来一局';
      updateHUD();
    } else if (act === 'flip-sound') {
      state.sound = !state.sound;
      el.textContent = state.sound ? '🔊' : '🔇';
      el.classList.toggle('off', !state.sound);
      el.setAttribute('aria-pressed', String(!state.sound));
      if (!state.sound && 'speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (err) {}
      }
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const winEl = document.getElementById('flip-win');
    if (winEl && winEl.classList.contains('show')) {
      setWinModal(false, true);
      state.hint = '本局已完成，点右上角 🔄 再来一局';
      updateHUD();
    }
  });

  window.addEventListener('resize', () => {
    if (document.getElementById('flip-board')) {
      fitWords();
      updateTopicsMask();
    }
  });
})();
