// 页面流程：首页 → 选人（含场地）→ 对战 → 结算（PRD 7.1，首页到开战 ≤3 次点击）
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const keys = {};
  let battle = null;
  let state = {
    mode: null,          // 'single' | 'duo' | 'practice'
    p1Char: null,
    p2Char: null,
    pickPhase: 'p1',
    stage: STAGES[0],
  };
  const sessionStart = Date.now();
  let lastBreakAt = Date.now();

  // ---------- 本地进度（仅设置、教学状态、光之星） ----------
  const store = {
    get(k, d) { const v = localStorage.getItem(k); return v === null ? d : v; },
    set(k, v) { localStorage.setItem(k, String(v)); },
    num(k, d) { return parseFloat(this.get(k, d)) || d; },
  };
  const settings = JSON.parse(store.get(LS.settings, '{"sfx":true,"bgm":true,"rest":30}'));
  function saveSettings() { store.set(LS.settings, JSON.stringify(settings)); }
  Sound.sfxOn = settings.sfx;
  Sound.bgmOn = settings.bgm;

  // ---------- 屏幕切换 ----------
  const SCREENS = ['screen-home', 'screen-select', 'screen-battle', 'screen-result'];
  function show(id) {
    SCREENS.forEach(s => $(s).classList.toggle('hidden', s !== id));
    if (id !== 'screen-battle' && id !== 'screen-result') Sound.stopBgm();
  }

  function refreshHomeStars() {
    const stars = store.num(LS.stars, 0);
    const courage = store.num(LS.courage, 0);
    $('home-stars').textContent = `⭐ 光之星 × ${stars}` + (courage > 0 ? ` 💪 勇气之星 × ${courage}` : '');
  }

  // ---------- 首页 ----------
  function pickMode(mode) {
    Sound.init(); Sound.click();
    state.mode = mode;
    state.p1Char = null;
    state.p2Char = null;
    state.pickPhase = 'p1';
    state.stage = STAGES[Math.floor(Math.random() * STAGES.length)];
    renderSelect();
    show('screen-select');
  }
  $('btn-mode-single').onclick = () => pickMode('single');
  $('btn-mode-duo').onclick = () => pickMode('duo');
  $('btn-mode-practice').onclick = () => pickMode('practice');

  // ---------- 选人页 ----------
  function renderSelect() {
    const grid = $('char-grid');
    grid.innerHTML = '';
    CHARS.forEach(c => {
      const card = document.createElement('button');
      card.className = 'char-card';
      const isP1 = state.p1Char && state.p1Char.id === c.id;
      const isP2 = state.p2Char && state.p2Char.id === c.id && state.mode === 'duo';
      if (isP1) card.classList.add('picked-p1');
      if (isP2) card.classList.add('picked-p2');
      const grad = `linear-gradient(135deg,${c.color} 0% 42%,${c.accent} 42% 58%,${c.color} 58% 100%)`;
      card.innerHTML = `
        ${isP1 ? '<span class="picked-tag" style="background:#FF4757">P1 已选</span>' : ''}
        ${isP2 ? '<span class="picked-tag" style="background:#4D96FF">P2 已选</span>' : ''}
        <div class="char-face" style="background:${grad}">
          <div class="char-eye" style="left:11px"></div><div class="char-eye" style="right:11px"></div>
        </div>
        <div class="char-name">${c.name}</div>
        <div class="char-tag">${c.tag}</div>
        <div class="char-beam" style="background:${c.color}">必杀 · ${c.beamName}</div>`;
      card.onclick = () => pickChar(c);
      grid.appendChild(card);
    });

    const stageRow = $('stage-row');
    stageRow.innerHTML = '';
    STAGES.forEach(s => {
      const th = document.createElement('button');
      th.className = 'stage-thumb' + (state.stage.id === s.id ? ' active' : '');
      th.style.background = s.bg;
      th.innerHTML = `<span style="font-size:24px">${s.icon}</span><span>${s.name}</span>`;
      th.onclick = () => { Sound.click(); state.stage = s; renderSelect(); };
      stageRow.appendChild(th);
    });

    const dual = state.mode === 'duo';
    $('select-title').textContent =
      dual ? (state.pickPhase === 'p1' ? '玩家 1，选择你的奥特战士！' : '玩家 2，选择你的奥特战士！')
           : '选择你的奥特战士！';
    const ready = state.p1Char && (!dual || state.p2Char);
    $('btn-start').disabled = !ready;
  }

  function pickChar(c) {
    Sound.click();
    const bubble = $('voice-bubble');
    bubble.textContent = `${c.name}：“${c.voice}”`;
    bubble.classList.remove('hidden');
    if (state.mode === 'duo') {
      if (state.pickPhase === 'p1') { state.p1Char = c; state.pickPhase = 'p2'; }
      else { state.p2Char = c; state.pickPhase = 'p1'; }
    } else {
      state.p1Char = c;
    }
    renderSelect();
  }

  $('btn-select-back').onclick = () => { Sound.click(); show('screen-home'); refreshHomeStars(); };
  $('btn-start').onclick = () => { Sound.click(); startBattle(); };

  // ---------- 场景装饰 ----------
  function buildStageBg(stage) {
    const bg = $('stage-bg');
    bg.style.background = stage.bg;
    bg.innerHTML = '';
    $('ground').style.background = stage.ground;
    const add = html => bg.insertAdjacentHTML('beforeend', html);
    if (stage.id === 'kingdom') {
      add('<div class="deco" style="top:6%;left:8%;width:110px;height:110px;border-radius:50%;background:#FFFFFF66"></div>');
      add('<div class="deco" style="top:12%;right:10%;width:80px;height:80px;border-radius:50%;background:#FFF17688"></div>');
      // 水晶建筑
      add('<div class="deco" style="bottom:100px;left:5%;width:90px;height:220px;background:linear-gradient(180deg,#E8FBFF,#B388FF);border:4px solid #2F3542;border-radius:45px 45px 0 0"></div>');
      add('<div class="deco" style="bottom:100px;right:6%;width:110px;height:260px;background:linear-gradient(180deg,#E8FBFF,#7FD1FF);border:4px solid #2F3542;border-radius:55px 55px 0 0"></div>');
      // 观众
      let crowd = '<div class="deco" style="bottom:106px;left:0;right:0;height:56px;display:flex;justify-content:space-around;align-items:flex-end">';
      const cols = ['#FF6B7A', '#4D96FF', '#2ED573', '#FFD93D', '#9B59B6', '#FF6B7A'];
      cols.forEach((c, i) => {
        crowd += `<div class="crowd-dot" style="height:${34 + (i % 3) * 6}px;background:${c};animation-duration:${1.1 + i * 0.08}s"></div>`;
      });
      add(crowd + '</div>');
    } else if (stage.id === 'earth') {
      add('<div class="deco" style="bottom:100px;left:6%;width:130px;height:280px;border-radius:14px 14px 0 0;background:repeating-linear-gradient(0deg,#5B79A8 0 26px,#FFE38A 26px 40px);border:4px solid #2F3542"></div>');
      add('<div class="deco" style="bottom:100px;left:24%;width:100px;height:200px;border-radius:14px 14px 0 0;background:repeating-linear-gradient(0deg,#6C8CBF 0 24px,#BFE3FF 24px 36px);border:4px solid #2F3542"></div>');
      add('<div class="deco" style="bottom:100px;right:8%;width:140px;height:320px;border-radius:14px 14px 0 0;background:repeating-linear-gradient(0deg,#5B79A8 0 28px,#FFE38A 28px 42px);border:4px solid #2F3542"></div>');
      add('<div class="deco" style="top:9%;left:14%;width:120px;height:44px;border-radius:30px;background:#FFF"></div>');
      add('<div class="deco" style="top:16%;right:20%;width:150px;height:52px;border-radius:30px;background:#FFF"></div>');
      // 训练护栏
      add('<div class="deco" style="bottom:100px;left:38%;width:24%;height:26px;border:4px solid #2F3542;border-bottom:none;border-radius:12px 12px 0 0;background:#FFB34788"></div>');
    } else {
      // 宇宙光能台：明亮星空，不阴暗
      for (let i = 0; i < 24; i++) {
        const size = 3 + Math.random() * 5;
        add(`<div class="deco" style="top:${Math.random() * 70}%;left:${Math.random() * 96}%;width:${size}px;height:${size}px;border-radius:50%;background:#FFF;opacity:${0.5 + Math.random() * 0.5}"></div>`);
      }
      add('<div class="deco" style="top:8%;right:12%;width:90px;height:90px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#FFF,#FFD93D);box-shadow:0 0 40px #FFF176"></div>');
      add('<div class="deco" style="bottom:130px;left:10%;right:10%;height:10px;border-radius:5px;background:linear-gradient(90deg,transparent,#9BE7FF,#FFF,#9BE7FF,transparent);opacity:.8"></div>');
    }
  }

  // ---------- 开战 ----------
  function startBattle() {
    const dual = state.mode === 'duo';
    let p2Char = state.p2Char;
    if (state.mode === 'single') {
      const pool = CHARS.filter(c => c.id !== state.p1Char.id);
      p2Char = pool[Math.floor(Math.random() * pool.length)];
    } else if (state.mode === 'practice') {
      p2Char = DUMMY;
    }
    state.p2Char = p2Char;

    buildStageBg(state.stage);
    $('name1').textContent = state.p1Char.name;
    $('name2').textContent = p2Char.name;
    $('tag2').textContent = dual ? 'P2' : (state.mode === 'practice' ? '靶子' : 'AI');
    const grad = c => `linear-gradient(135deg,${c.color} 0% 42%,${c.accent} 42% 58%,${c.color} 58% 100%)`;
    $('ava1').style.background = grad(state.p1Char);
    $('ava2').style.background = grad(p2Char);
    $('guide2-title').textContent = dual ? '玩家 2' : (state.mode === 'practice' ? '练习模式' : 'AI 对手');
    $('guide2-l1').textContent = dual ? '移动 ← / → · 跳跃 ↑' : (state.mode === 'practice' ? '尽情练习吧！' : 'AI 自动出招');
    $('guide2-l2').textContent = dual ? '普攻 K（连按三段）' : '';
    $('guide2-l3').textContent = dual ? '光线 L（能量满格）' : '';

    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    $('touch-controls').classList.toggle('hidden', !isTouch);

    const needTutorial = state.mode === 'single' && store.get(LS.tutorialDone, '') !== '1';
    $('tutorial-box').classList.add('hidden');

    show('screen-battle');
    Sound.startBgm();

    if (battle) battle.stop();
    battle = new Battle({
      chars: [state.p1Char, p2Char],
      mode: state.mode,
      stage: state.stage,
      aiLevel: store.num(LS.aiLevel, 0.35),
      keys,
      tutorial: needTutorial,
      onTutorialDone: () => store.set(LS.tutorialDone, '1'),
      onEnd: onBattleEnd,
    });
    battle.start();
    window.__battle = battle; // 调试钩子
  }

  $('btn-skip-tutorial').onclick = () => {
    Sound.click();
    store.set(LS.tutorialDone, '1');
    if (battle) battle.finishTutorial();
  };

  // ---------- 结算（PRD 4.5/4.6：只三个大按钮，全部正向反馈） ----------
  function onBattleEnd(result) {
    Sound.stopBgm();
    const dual = state.mode === 'duo';
    const winI = result.winner;
    const p1Name = state.p1Char.name + '（P1）';
    const p2Name = state.p2Char.name + (dual ? '（P2）' : '（AI）');

    let stars = store.num(LS.stars, 0);
    let title, sub, emoji = '🏆', reward;

    if (winI === -1) {
      emoji = '🎖';
      title = '平局！都很棒！';
      sub = DRAW_LINE;
      stars += 1;
      reward = '两位选手各获得 1 颗光之星 ⭐';
      store.set(LS.winStreak, 0); store.set(LS.loseStreak, 0);
    } else {
      const winName = winI === 0 ? p1Name : p2Name;
      const loseName = winI === 0 ? p2Name : p1Name;
      title = winName + ' 训练完成！';
      sub = loseName + ' ' + LOSE_LINES[Math.floor(Math.random() * LOSE_LINES.length)];
      stars += 2;
      reward = '获得 2 颗光之星 ⭐⭐';
      // 动态 AI（PRD 4.4）：连败 2 局降低难度，连胜 3 局小幅增强
      if (state.mode === 'single') {
        let lvl = store.num(LS.aiLevel, 0.35);
        if (winI === 0) {
          const ws = store.num(LS.winStreak, 0) + 1;
          store.set(LS.winStreak, ws); store.set(LS.loseStreak, 0);
          if (ws >= 3) { lvl = Math.min(0.9, lvl + 0.1); store.set(LS.winStreak, 0); }
        } else {
          const ls = store.num(LS.loseStreak, 0) + 1;
          store.set(LS.loseStreak, ls); store.set(LS.winStreak, 0);
          if (ls >= 2) { lvl = Math.max(0.1, lvl - 0.15); store.set(LS.loseStreak, 0); }
          // 勇气之星（PRD 4.6）
          const courage = store.num(LS.courage, 0) + 1;
          store.set(LS.courage, courage);
          reward = '获得 1 颗勇气之星 💪（再来一定行！）';
          stars -= 1; // 失败也 +1 光之星
        }
        store.set(LS.aiLevel, lvl);
      }
    }
    store.set(LS.stars, stars);

    $('result-emoji').textContent = emoji;
    $('result-title').textContent = title;
    $('result-sub').textContent = sub;
    $('result-reward').textContent = reward + ` · 现在共有 ${stars} 颗光之星`;

    // 休息提醒（PRD 9.2：不在对战中弹出，只在结算时提示）
    const mins = Math.round((Date.now() - sessionStart) / 60000);
    const restEl = $('result-rest');
    if (mins >= 15) {
      restEl.textContent = `已经玩了 ${mins} 分钟啦，记得让眼睛休息一下 👀`;
      restEl.classList.remove('hidden');
    } else {
      restEl.classList.add('hidden');
    }

    show('screen-result');
    refreshHomeStars();
    maybeBreak();
  }

  $('btn-rematch').onclick = () => { Sound.click(); startBattle(); };
  $('btn-rechar').onclick = () => {
    Sound.click();
    state.p1Char = null; state.p2Char = null; state.pickPhase = 'p1';
    renderSelect();
    show('screen-select');
  };
  $('btn-home').onclick = () => { Sound.click(); goHome(); };

  function goHome() {
    if (battle) { battle.stop(); battle = null; }
    Sound.stopBgm();
    refreshHomeStars();
    show('screen-home');
  }

  // ---------- 暂停（PRD 7.2：右上角固定，退出需二次确认） ----------
  $('btn-pause').onclick = () => {
    if (!battle) return;
    Sound.click();
    battle.pause();
    $('overlay-pause').classList.remove('hidden');
  };
  $('btn-resume').onclick = () => {
    Sound.click();
    $('overlay-pause').classList.add('hidden');
    if (battle) battle.resume();
  };
  $('btn-quit').onclick = () => {
    Sound.click();
    $('overlay-pause').classList.add('hidden');
    goHome();
  };

  // 切到后台自动暂停（PRD 10.2）
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && battle && !battle.paused && !$('screen-battle').classList.contains('hidden')) {
      battle.pause();
      $('overlay-pause').classList.remove('hidden');
    }
  });

  // ---------- 强制休息（连续 30 分钟，PRD 9.2） ----------
  function maybeBreak() {
    const restMin = settings.rest;
    if (!restMin || restMin <= 0) return;
    const played = (Date.now() - lastBreakAt) / 60000;
    if (played < (restMin === 15 ? 15 : 30)) return;
    lastBreakAt = Date.now();
    const overlay = $('overlay-break');
    overlay.classList.remove('hidden');
    let left = 5 * 60;
    const timerEl = $('break-timer');
    const iv = setInterval(() => {
      left--;
      timerEl.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      if (left <= 0) { clearInterval(iv); overlay.classList.add('hidden'); }
    }, 1000);
    overlay.dataset.iv = String(iv);
    // 家长长按 3 秒跳过
    bindLongPress($('btn-break-skip'), () => {
      clearInterval(iv);
      overlay.classList.add('hidden');
    });
  }

  // ---------- 家长设置（长按 3 秒 + 成人验证，PRD 9.3） ----------
  function bindLongPress(el, cb) {
    let t = null;
    const start = e => { e.preventDefault(); t = setTimeout(cb, 3000); };
    const cancel = () => { if (t) { clearTimeout(t); t = null; } };
    el.onpointerdown = start;
    el.onpointerup = cancel;
    el.onpointerleave = cancel;
  }
  let gateAnswer = 0;
  bindLongPress($('btn-parent'), () => {
    Sound.init();
    const a = 3 + Math.floor(Math.random() * 6);
    const b = 4 + Math.floor(Math.random() * 6);
    gateAnswer = a * b;
    $('gate-question').textContent = `${a} × ${b} = ?`;
    $('gate-answer').value = '';
    $('parent-gate').classList.remove('hidden');
    $('parent-panel').classList.add('hidden');
    $('set-sfx').checked = settings.sfx;
    $('set-bgm').checked = settings.bgm;
    $('set-rest').value = String(settings.rest);
    $('overlay-parent').classList.remove('hidden');
  });
  $('btn-gate-ok').onclick = () => {
    if (parseInt($('gate-answer').value, 10) === gateAnswer) {
      $('parent-gate').classList.add('hidden');
      $('parent-panel').classList.remove('hidden');
    } else {
      $('gate-answer').value = '';
      $('gate-question').textContent = '再算一次：' + $('gate-question').textContent.replace('再算一次：', '');
    }
  };
  const closeParent = () => $('overlay-parent').classList.add('hidden');
  $('btn-parent-close1').onclick = closeParent;
  $('btn-parent-close2').onclick = closeParent;
  $('set-sfx').onchange = e => { settings.sfx = e.target.checked; Sound.sfxOn = settings.sfx; saveSettings(); };
  $('set-bgm').onchange = e => {
    settings.bgm = e.target.checked; Sound.bgmOn = settings.bgm; saveSettings();
    if (!settings.bgm) Sound.stopBgm();
  };
  $('set-rest').onchange = e => { settings.rest = parseInt(e.target.value, 10); saveSettings(); };
  $('btn-reset-progress').onclick = () => {
    Object.values(LS).forEach(k => localStorage.removeItem(k));
    refreshHomeStars();
    closeParent();
  };

  // ---------- 键盘 ----------
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (battle && !$('screen-battle').classList.contains('hidden')) {
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
      if (k === P1K.punch) battle.action(0, 'punch');
      if (k === P1K.sp) battle.action(0, 'beam');
      if (k === P1K.up || k === ' ') battle.action(0, 'jump');
      if (k === P2K.punch) battle.action(1, 'punch');
      if (k === P2K.sp) battle.action(1, 'beam');
      if (k === P2K.up) battle.action(1, 'jump');
    }
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  // ---------- 触屏（按钮 ≥64px，PRD 4.2） ----------
  function bindHold(el, key) {
    el.addEventListener('pointerdown', e => { e.preventDefault(); keys[key] = true; });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev =>
      el.addEventListener(ev, () => { keys[key] = false; }));
  }
  function bindTap(el, act) {
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (battle) battle.action(0, act);
    });
  }
  bindHold($('tc-left'), P1K.left);
  bindHold($('tc-right'), P1K.right);
  bindTap($('tc-jump'), 'jump');
  bindTap($('tc-punch'), 'punch');
  bindTap($('tc-beam'), 'beam');

  // 首次任何交互时初始化音频（浏览器手势要求）
  window.addEventListener('pointerdown', () => Sound.init(), { once: true });

  // ---------- 启动 ----------
  refreshHomeStars();
  show('screen-home');
})();
