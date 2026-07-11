// 战斗引擎：物理、命中、AI、教学（PRD 第 4、6 章）
// 操作只有：左右移动、跳跃、普攻（三段）、光线。自动转身、自动护盾、起身保护、边缘保护。

const GROUND = 100;      // 地面高度 px
const F_W = 96;          // 角色宽度
const PUNCH_DMG = [0.5, 0.25, 0.25]; // 三段普攻伤害（合计 1 格，PRD 4.5）

class Battle {
  /**
   * opts: {
   *   chars: [charP1, charP2], mode: 'single'|'duo'|'practice',
   *   stage, aiLevel: 0..1, keys: 共享按键状态, tutorial: boolean,
   *   onEnd(result), onTutorialDone()
   * }
   */
  constructor(opts) {
    this.o = opts;
    this.keys = opts.keys;
    this.arena = document.getElementById('arena');
    this.paused = false;
    this.raf = 0;
    this.padPrev = [{}, {}];
    this.g = null;
  }

  start() {
    const W = this.arena.clientWidth || window.innerWidth;
    this.arena.innerHTML = '';
    const fx = document.createElement('div');
    fx.className = 'fx-layer';
    this.arena.appendChild(fx);
    this.fxLayer = fx;

    this.fighters = [0, 1].map(i => this.buildFighter(this.o.chars[i], i));
    this.beams = [0, 1].map(i => {
      const b = document.createElement('div');
      b.className = 'beam';
      const c = this.o.chars[i].beamColor;
      b.style.background = `linear-gradient(90deg,${c},#FFFFFF,${c})`;
      b.style.color = c;
      this.arena.appendChild(b);
      return b;
    });
    this.combos = [0, 1].map(i => {
      const c = document.createElement('div');
      c.className = 'combo-pop';
      c.style[i === 0 ? 'left' : 'right'] = '20%';
      this.arena.appendChild(c);
      return c;
    });

    const mk = (ch, x, face) => ({
      ch, x, y: 0, vx: 0, vy: 0, face, hp: 5, en: 0,
      cd: 0, stun: 0, inv: 0, downed: 0, jumps: 0,
      atk: false, atkT: 0, atkStage: 0, atkHit: false, nextChain: 0, chainT: 99,
      flying: false, gone: false, spBeamT: 0, defFlash: 0, moving: false,
      lastAtk: -99, combo: 0, lastHitT: 0, enFull: false,
    });
    this.g = {
      W,
      p: [mk(this.o.chars[0], W * 0.22, 1), mk(this.o.chars[1], W * 0.72 - F_W, -1)],
      timer: 60,
      countdown: this.o.tutorial ? 0 : 3.5,
      over: false,
      practice: this.o.mode === 'practice',
      time: 0,
      ai: this.o.mode !== 'duo' ? { t: 0, mv: 0, on: this.o.mode === 'single' } : null,
      last: performance.now(),
    };

    // 教学（PRD 第 6 章：走一走 → 打一拳 → 放光线）
    this.tut = null;
    if (this.o.tutorial) {
      this.g.p[1].inv = 9999;
      if (this.g.ai) this.g.ai.on = false;
      this.tut = { step: 0, idleT: 0 };
      this.buildTutorialProps();
      this.setTutorialText();
    }

    document.getElementById('countdown').style.display = this.o.tutorial ? 'none' : 'flex';
    this.raf = requestAnimationFrame(t => this.tick(t));
  }

  buildFighter(ch, i) {
    const root = document.createElement('div');
    root.className = 'fighter';
    const grad = `linear-gradient(135deg,${ch.color} 0% 42%,${ch.accent} 42% 58%,${ch.color} 58% 100%)`;
    root.innerHTML = `
      <div class="f-shield"></div>
      <div class="f-inner">
        <div class="f-head" style="background:${grad}">
          <div class="f-eye" style="left:9px"></div>
          <div class="f-eye" style="right:9px"></div>
        </div>
        <div class="f-body" style="background:${ch.color}"><div class="f-lamp"></div></div>
        <div class="f-leg" style="left:50%;margin-left:-24px"></div>
        <div class="f-leg" style="left:50%;margin-left:6px"></div>
        <div class="f-fist"></div>
        <div class="f-face">😵</div>
      </div>`;
    this.arena.appendChild(root);
    return {
      root,
      inner: root.querySelector('.f-inner'),
      shield: root.querySelector('.f-shield'),
      fist: root.querySelector('.f-fist'),
      face: root.querySelector('.f-face'),
    };
  }

  buildTutorialProps() {
    const W = this.g.W;
    this.glowZone = document.createElement('div');
    this.glowZone.className = 'tutorial-glow';
    this.glowX = W * 0.55;
    this.glowZone.style.left = this.glowX + 'px';
    this.arena.appendChild(this.glowZone);
    this.orb = null;
  }

  setTutorialText() {
    const texts = [
      '第一步：按住 A 或 D，走到发光地带！',
      '第二步：靠近光球，按 F 打中它！',
      '第三步：能量满啦！按 G 放出光线！',
      '教学完成！第一场训练赛马上开始 🎉',
    ];
    const box = document.getElementById('tutorial-box');
    box.classList.remove('hidden');
    document.getElementById('tutorial-text').textContent = texts[this.tut.step];
  }

  advanceTutorial() {
    const t = this.tut;
    t.idleT = 0;
    t.step++;
    Sound.full();
    if (t.step === 1) {
      if (this.glowZone) { this.glowZone.remove(); this.glowZone = null; }
      this.orb = document.createElement('div');
      this.orb.className = 'tutorial-orb';
      this.orbX = Math.min(this.g.p[0].x + 220, this.g.W - 160);
      this.orb.style.left = this.orbX + 'px';
      this.orb.style.bottom = (GROUND + 40) + 'px';
      this.arena.appendChild(this.orb);
    } else if (t.step === 2) {
      if (this.orb) { this.orb.remove(); this.orb = null; }
      this.g.p[0].en = 100;
    } else if (t.step === 3) {
      this.setTutorialText();
      setTimeout(() => this.finishTutorial(), 1600);
      return;
    }
    this.setTutorialText();
  }

  finishTutorial() {
    if (!this.tut) return;
    this.tut = null;
    document.getElementById('tutorial-box').classList.add('hidden');
    if (this.glowZone) { this.glowZone.remove(); this.glowZone = null; }
    if (this.orb) { this.orb.remove(); this.orb = null; }
    const p = this.g.p;
    p[0].en = 0; p[0].hp = 5; p[1].hp = 5; p[1].inv = 0;
    if (this.g.ai) this.g.ai.on = true;
    this.g.countdown = 3.5;
    this.g.timer = 60;
    document.getElementById('countdown').style.display = 'flex';
    if (this.o.onTutorialDone) this.o.onTutorialDone();
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.g = null;
  }
  pause() { this.paused = true; }
  resume() { this.paused = false; if (this.g) this.g.last = performance.now(); }

  // ---------- 输入动作 ----------
  action(i, what) {
    const g = this.g;
    if (!g || g.over || this.paused || g.countdown > 0.5) return;
    if (i === 1 && this.o.mode !== 'duo') return;
    if (what === 'punch') this.tryPunch(i);
    else if (what === 'beam') this.tryBeam(i);
    else if (what === 'jump') this.tryJump(i);
  }

  tryJump(i) {
    const p = this.g.p[i];
    if (p.stun > 0 || p.flying || p.gone || p.downed > 0 || p.ch.dummy) return;
    if (p.y <= 0) { p.vy = 620; p.jumps = 1; Sound.jump(); }
    else if (p.jumps < 2) { p.vy = 560; p.jumps = 2; Sound.jump(); }
  }

  tryPunch(i) {
    const p = this.g.p[i];
    if (p.cd > 0 || p.stun > 0 || p.flying || p.gone || p.downed > 0 || p.ch.dummy) return;
    const stage = p.chainT < 1.0 ? p.nextChain : 0;
    p.atk = true; p.atkT = 0; p.atkHit = false; p.atkStage = stage;
    p.nextChain = (stage + 1) % 3;
    p.chainT = 0;
    p.cd = 0.32 * p.ch.punchCd * (stage === 2 ? 1.4 : 1);
    p.lastAtk = this.g.time;
    if (p.ch.lunge) p.vx += p.face * p.ch.lunge * 3;
  }

  tryBeam(i) {
    const g = this.g, p = g.p[i], o = g.p[1 - i];
    if (p.en < 100 || p.stun > 0 || p.flying || p.gone || p.downed > 0 || p.spBeamT > 0 || p.ch.dummy) return;
    p.en = 0; p.enFull = false; p.spBeamT = 0.45; p.cd = 0.8;
    p.lastAtk = g.time;
    Sound.beam();
    const beam = this.beams[i];
    const py = GROUND + Math.max(o.y, 0) + 60;
    const x0 = p.face === 1 ? p.x + 80 : 20;
    const x1 = p.face === 1 ? g.W - 20 : p.x + 16;
    beam.style.display = 'block';
    beam.style.left = x0 + 'px';
    beam.style.width = Math.max(x1 - x0, 60) + 'px';
    beam.style.bottom = (py - 15) + 'px';
    this.spawnFx('💥 ' + p.ch.beamName + '！', Math.max(p.x - 40, 20), 320, '#FFFFFF');
    const battleEl = document.getElementById('screen-battle');
    battleEl.style.animation = 'none'; void battleEl.offsetWidth;
    battleEl.style.animation = 'arenaShake .35s ease';
    if (this.tut && this.tut.step === 2 && i === 0) this.advanceTutorial();
    const myG = g;
    setTimeout(() => {
      if (this.g !== myG) return;
      const inFront = p.face === 1 ? o.x > p.x - 40 : o.x < p.x + 40;
      if (!o.gone && o.inv <= 0 && inFront) this.applyHit(i, 1 - i, 1 * p.ch.dmg, 700, true);
      setTimeout(() => { beam.style.display = 'none'; }, 250);
    }, 140);
  }

  // ---------- 命中 ----------
  applyHit(ai, di, starDmg, knock, heavy) {
    const g = this.g, a = g.p[ai], d = g.p[di];
    if (d.inv > 0 || d.gone) return;
    // 自动护盾（PRD 4.4）：1 秒未攻击自动生成，减伤 30%（盖亚更强）
    let f = 1;
    const shieldReady = g.time - d.lastAtk > (d.ch.id === 'gaia' ? 0.6 : 1.0);
    if (shieldReady && !d.flying && d.stun <= 0 && !d.atk && !d.ch.dummy) {
      f = d.moving ? 0.85 : d.ch.shieldMul;
      d.defFlash = 0.4;
    }
    if (!d.ch.dummy) d.hp = Math.max(0, d.hp - starDmg * f);
    // 光能：命中与承受均积攒；落后方补偿（PRD 4.3）
    const compA = a.hp < d.hp ? 1.3 : 1;
    const compD = d.hp < a.hp ? 1.3 : 1;
    a.en = Math.min(100, a.en + 15 * compA);
    d.en = Math.min(100, d.en + 11 * compD);
    const dir = a.face;
    const now = performance.now();
    a.combo = now - a.lastHitT < 1200 ? a.combo + 1 : 1;
    a.lastHitT = now;
    if (a.combo >= 2) this.showCombo(ai, a.combo);
    if (heavy || starDmg >= 0.9) {
      Sound.heavy();
      d.flying = true; d.vx = dir * (knock || 420) * (a.ch.kb || 1); d.vy = 300; d.stun = 0.8;
      this.spawnFx('💫', d.x + 40, 240 + d.y, '#FFF176');
    } else {
      Sound.hit();
      d.stun = 0.28; d.vx = dir * 130 * (a.ch.kb || 1);
      this.spawnFx('嘭!', d.x + 40, 240 + d.y, '#FFD93D');
    }
    if (d.hp <= 0 && !g.practice && !this.tut) this.endRound(ai, di);
  }

  showCombo(i, n) {
    const el = this.combos[i];
    el.textContent = '连击 × ' + n + '！';
    el.style.textShadow = '0 4px 0 ' + (i === 0 ? '#FF4757' : '#4D96FF');
    el.style.animation = 'none'; void el.offsetWidth;
    el.style.animation = 'popfx .9s ease forwards';
  }

  spawnFx(text, x, bottom, color) {
    const el = document.createElement('div');
    el.className = 'fx-pop';
    el.textContent = text;
    el.style.left = x + 'px';
    el.style.bottom = bottom + 'px';
    el.style.color = color || '#FFD93D';
    this.fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  // ---------- 胜负 ----------
  endRound(winI, loseI) {
    const g = this.g;
    if (g.over) return;
    g.over = true;
    Sound.win();
    if (winI >= 0) {
      const l = g.p[loseI];
      l.gone = true;
      const el = this.fighters[loseI].root;
      el.style.transition = 'transform 1.1s ease-in';
      el.style.transform += ' translateY(-900px) rotate(720deg)';
      this.spawnFx('咻——', l.x + 40, 300, '#FFFFFF');
      setTimeout(() => this.spawnFx('“我还会回来的！”', Math.min(Math.max(l.x - 100, 20), g.W - 340), 420, '#FFFFFF'), 400);
    } else {
      this.spawnFx('🎖 平局！都很棒！', g.W / 2 - 160, 380, '#FFFFFF');
    }
    setTimeout(() => {
      if (this.o.onEnd) this.o.onEnd({ winner: winI });
    }, 1400);
  }

  // ---------- AI（动态难度，PRD 4.4）----------
  aiThink(dt) {
    const g = this.g, ai = g.ai, p = g.p[1], o = g.p[0];
    if (!ai.on) { ai.mv = 0; return; }
    ai.t -= dt;
    if (ai.t > 0) return;
    ai.t = 0.28;
    const lvl = this.o.aiLevel;
    const atkP = 0.18 + 0.55 * lvl;
    const idleP = 0.45 - 0.35 * lvl;
    const dist = Math.abs(o.x - p.x);
    if (Math.random() < idleP) { ai.mv = 0; return; }
    ai.mv = dist > 130 ? Math.sign(o.x - p.x) : (Math.random() < 0.25 ? -Math.sign(o.x - p.x) : 0);
    if (dist < 150 && Math.random() < atkP) this.tryPunch(1);
    if (p.en >= 100 && Math.random() < atkP * 0.7) this.tryBeam(1);
    if (o.y > 40 && Math.random() < 0.3) this.tryJump(1);
  }

  // ---------- 手柄 ----------
  pollGamepads() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const use = this.o.mode === 'duo' ? [0, 1] : [0];
    use.forEach(i => {
      const pad = pads[i];
      if (!pad) return;
      const prev = this.padPrev[i];
      const ax = pad.axes[0] || 0;
      const dLeft = pad.buttons[14] && pad.buttons[14].pressed;
      const dRight = pad.buttons[15] && pad.buttons[15].pressed;
      this.padMv = this.padMv || [0, 0];
      this.padMv[i] = dLeft || ax < -0.4 ? -1 : (dRight || ax > 0.4 ? 1 : 0);
      const pressed = n => pad.buttons[n] && pad.buttons[n].pressed;
      if (pressed(0) && !prev[0]) this.action(i, 'jump');
      if ((pressed(2) || pressed(3)) && !(prev[2] || prev[3])) this.action(i, 'punch');
      if ((pressed(1) || pressed(5) || pressed(7)) && !(prev[1] || prev[5] || prev[7])) this.action(i, 'beam');
      [0, 1, 2, 3, 5, 7].forEach(n => prev[n] = pressed(n));
    });
  }

  // ---------- 主循环 ----------
  tick(t) {
    this.raf = requestAnimationFrame(tt => this.tick(tt));
    const g = this.g;
    if (!g) return;
    if (this.paused) { g.last = t; return; }
    const dt = Math.min((t - g.last) / 1000, 0.05);
    g.last = t;
    g.time += dt;

    this.pollGamepads();

    // 开场倒计时
    if (g.countdown > 0) {
      const before = Math.ceil(g.countdown - 0.5);
      g.countdown -= dt;
      const el = document.getElementById('countdown');
      const n = Math.ceil(g.countdown - 0.5);
      if (n !== before && n >= 1) Sound.tick();
      el.textContent = g.countdown <= 0.5 ? '开始！' : String(Math.max(n, 1));
      el.style.display = g.countdown <= 0 ? 'none' : 'flex';
      if (g.countdown > 0.5) { this.render(); return; }
    }

    if (!g.over) {
      // 计时（练习与教学不计时）
      if (!g.practice && !this.tut) {
        g.timer -= dt;
        if (g.timer <= 0) {
          g.timer = 0;
          const [a, b] = g.p;
          this.endRound(a.hp === b.hp ? -1 : (a.hp > b.hp ? 0 : 1), a.hp >= b.hp ? 1 : 0);
        }
      }
      if (g.ai) this.aiThink(dt);
      g.p.forEach((p, i) => this.updateFighter(p, i, dt));
      if (this.tut) this.updateTutorial(dt);
    }
    this.render();
  }

  updateTutorial(dt) {
    const t = this.tut, p = this.g.p[0];
    t.idleT += dt;
    if (t.step === 0) {
      if (Math.abs(p.x + F_W / 2 - (this.glowX + 75)) < 80) this.advanceTutorial();
      else if (t.idleT > 14) this.advanceTutorial(); // 自动降低要求（PRD 第 6 章）
    } else if (t.step === 1) {
      if (p.atk && !p.orbHit) {
        const reach = 110 * p.ch.range;
        const dx = this.orbX + 32 - (p.x + F_W / 2);
        if (Math.abs(dx) < reach && Math.sign(dx) === p.face) {
          this.spawnFx('✨ 打中啦！', this.orbX - 30, GROUND + 130, '#FFF176');
          Sound.hit();
          this.advanceTutorial();
        }
      }
      if (t.idleT > 16) this.advanceTutorial();
    } else if (t.step === 2 && t.idleT > 16) {
      this.advanceTutorial();
    }
  }

  updateFighter(p, i, dt) {
    const g = this.g, o = g.p[1 - i];
    if (p.gone) return;
    p.cd = Math.max(0, p.cd - dt);
    p.stun = Math.max(0, p.stun - dt);
    p.inv = Math.max(0, p.inv - dt);
    p.downed = Math.max(0, p.downed - dt);
    p.defFlash = Math.max(0, p.defFlash - dt);
    p.spBeamT = Math.max(0, p.spBeamT - dt);
    p.chainT += dt;

    // 移动输入：键盘 / 触屏(写入 keys) / 手柄
    let mv = 0;
    if (i === 0) {
      mv = (this.keys[P1K.right] ? 1 : 0) - (this.keys[P1K.left] ? 1 : 0);
      if (!mv && this.padMv) mv = this.padMv[0];
    } else if (this.o.mode === 'duo') {
      mv = (this.keys[P2K.right] ? 1 : 0) - (this.keys[P2K.left] ? 1 : 0);
      if (!mv && this.padMv) mv = this.padMv[1];
    } else if (g.ai) {
      mv = g.ai.mv;
    }
    if (p.ch.dummy) mv = 0;

    const canMove = p.stun <= 0 && !p.flying && p.downed <= 0;
    p.moving = canMove && mv !== 0;
    if (canMove) {
      p.vx = mv * 270 * p.ch.speed;
      if (!o.gone && !p.ch.dummy && !this.tut) p.face = o.x >= p.x ? 1 : -1; // 自动转身
    } else {
      p.vx *= 1 - 2.2 * dt;
    }

    // 物理
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y > 0 || p.vy > 0) p.vy -= 1600 * dt;
    if (p.y <= 0 && p.vy < 0) {
      p.y = 0; p.vy = 0;
      if (p.flying) {
        p.flying = false;
        p.inv = 2;        // 起身保护（PRD 4.4）
        p.downed = 0.6;
        this.spawnFx('噗', p.x + 40, 140, '#FFFFFF');
      }
      p.jumps = 0;
    }

    // 边缘保护（PRD 4.4）
    const maxX = g.W - F_W;
    if (p.x < 0) { p.x = 0; p.vx = p.flying ? -p.vx * 0.5 : 0; }
    if (p.x > maxX) { p.x = maxX; p.vx = p.flying ? -p.vx * 0.5 : 0; }

    // 普攻判定
    if (p.atk) {
      p.atkT += dt;
      if (p.atkT > 0.06 && !p.atkHit) {
        const rangeMul = p.atkStage === 2 ? p.ch.range3 : p.ch.range;
        const range = 100 * rangeMul;
        const dx = (o.x + F_W / 2) - (p.x + F_W / 2);
        if (!o.gone && Math.abs(dx) < range && Math.sign(dx) === p.face && Math.abs(o.y - p.y) < 70) {
          p.atkHit = true;
          const heavy = p.atkStage === 2;
          this.applyHit(i, 1 - i, PUNCH_DMG[p.atkStage] * p.ch.dmg, heavy ? 430 : 0, heavy);
        }
      }
      if (p.atkT > 0.2) { p.atk = false; p.atkHit = false; }
    }

    // 能量满提示（一次性）
    if (p.en >= 100 && !p.enFull && !p.ch.dummy) {
      p.enFull = true;
      if (!(g.ai && i === 1)) Sound.full();
    }
    if (p.en < 100) p.enFull = false;
  }

  // ---------- 渲染 ----------
  render() {
    const g = this.g;
    if (!g) return;
    g.p.forEach((p, i) => {
      const f = this.fighters[i];
      if (!p.gone) f.root.style.transform = `translate(${p.x}px, ${-p.y}px) scaleX(${p.face})`;
      f.inner.style.opacity = p.inv > 0 && p.inv < 100 ? (Math.sin(performance.now() / 60) > 0 ? 0.35 : 1) : 1;
      f.inner.style.transform = p.flying
        ? `rotate(${p.vx > 0 ? 40 : -40}deg)`
        : (p.downed > 0 ? 'rotate(80deg) translateY(30px)' : (p.atk ? 'rotate(-6deg)' : 'none'));
      f.fist.style.display = p.atk ? 'block' : 'none';
      f.fist.style.top = p.atk && p.atkStage === 1 ? '58px' : '78px';
      f.face.style.display = p.flying || p.downed > 0 ? 'block' : 'none';
      // 自动护盾常显微光，被击中时高亮
      const shieldReady = g.time - p.lastAtk > (p.ch.id === 'gaia' ? 0.6 : 1.0) && !p.flying && !p.ch.dummy;
      f.shield.style.opacity = p.defFlash > 0 ? 1 : (shieldReady && !g.over ? 0.18 : 0);

      const stars = document.getElementById('stars' + (i + 1));
      if (stars) stars.style.width = (Math.max(p.hp, 0) / 5 * 100) + '%';
      const en = document.getElementById('energy' + (i + 1));
      if (en) {
        en.style.width = p.en + '%';
        en.style.animation = p.en >= 100 ? 'energyGlow .6s ease-in-out infinite' : 'none';
      }
      const hint = document.getElementById('hint' + (i + 1));
      if (hint) {
        if (p.ch.dummy) hint.textContent = '训练木桩 · 不会反击';
        else if (p.en >= 100) { hint.textContent = '💥 能量满格，快放光线！'; hint.style.color = '#FF4757'; }
        else {
          hint.style.color = '#2F3542';
          hint.textContent = i === 0 ? '光能条 · 满格按 G 放光线'
            : (this.o.mode === 'duo' ? '光能条 · 满格按 L 放光线' : 'AI 光能条');
        }
      }
    });
    const timerEl = document.getElementById('timer');
    if (timerEl) timerEl.textContent = g.practice || this.tut ? '∞' : String(Math.ceil(g.timer));
  }
}
