import * as THREE from 'three';
import { DuelWorld } from './world.js';
import { SoundEngine } from './audio.js';
import { BOSSES, UPGRADES, DEFEAT_STAMPS } from './bosses.js';

const $ = (id) => document.getElementById(id);

const BOSS_VM_ASSETS = {
  modao: {
    cls: 'vm-modao',
    left: './art/boss1-left.webp',
    right: './art/boss1-right.webp',
    flipL: 1,
    flipR: 1,
  },
  shield_halberd: {
    cls: 'vm-shield_halberd',
    left: './art/boss2-left.webp',
    right: './art/boss2-right.webp',
    flipL: 1,
    flipR: 1,
  },
  twin_sickles: {
    cls: 'vm-twin_sickles',
    left: './art/boss3-sickle.webp',
    right: './art/boss3-sickle.webp',
    flipL: 1,
    flipR: -1,
  },
  twin_spirit: {
    cls: 'vm-twin_spirit',
    left: './art/boss4-sword.webp',
    right: './art/boss4-sword.webp',
    flipL: -1,
    flipR: 1,
  },
};

class SecondPersonDuelGame {
  constructor() {
    this.world = new DuelWorld($('scene'));
    this.audio = new SoundEngine();

    this.vmWrap = $('boss-viewmodel');
    this.vmLeft = $('vm-left');
    this.vmRight = $('vm-right');
    this.vmState = {
      lx: 0, ly: 0, lr: 0, ls: 1,
      rx: 0, ry: 0, rr: 0, rs: 1,
      flipL: 1, flipR: 1,
      glowMode: 'none', // none | gold | peril | purple
    };

    // Modes & run stats
    this.trueSecondPerson = true; // true = A moves Hero's own left (screen right!) -> brain melt!
    this.state = 'title'; // title | fighting | upgrade | defeat | victory
    this.stageIndex = 0;
    this.upgrade = null;

    this.totalParries = 0;
    this.brainGlitches = 0;
    this.runStartTime = 0;
    this.elapsedRunSec = 0;

    // Input & feel state
    this.keys = new Set();
    this.clockT = 0;
    this.hitstop = 0;
    this.camShake = 0;
    this.camRecoilPitch = 0;
    this.camRecoilYaw = 0;
    this.camRoll = 0;
    this.heroMarkerTimer = 0;
    this.whisperTimer = 0;

    // Entities
    this.hero = {
      pos: new THREE.Vector3(0, 0, -2.3),
      vel: new THREE.Vector3(),
      rotY: 0,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      maxStamina: 100,
      action: 'idle', // idle | attack | parry | dash | hurt | dead
      actionTimer: 0,
      actionDur: 0,
      attackHitDone: false,
      parryElapsed: 0,
      invuln: 0,
      dashDir: new THREE.Vector3(),
      empCritTimer: 0,
      comboStep: 0,
      facingYaw: 0,
      justStartedAction: false,
      lastStrafeKey: 0,
      lastStrafeTime: 0,
    };

    this.boss = {
      cfg: BOSSES[0],
      pos: new THREE.Vector3(0, 0, 1.55),
      angleAroundHero: 0,
      desiredDist: 3.65,
      hp: 100,
      maxHp: 100,
      posture: 0,
      postureMax: 100,
      state: 'idle', // idle | windup | strike | recovery | staggered | shield | dead
      timer: 0,
      cooldown: 1.2,
      currentAtk: null,
      atkHitChecked: false,
      blinkUsed: false,
      shieldActive: false,
    };

    this._setBossViewmodelArt(BOSSES[0].weaponType);
    this._bindUI();
    this._bindControls();
    window.addEventListener('resize', () => this.world.resize());
    this.world.resize();

    // Gentle loading label on title button while 3D Samurai PBR rig & Mixamo animations hydrate
    const startBtn = $('btn-start');
    if (startBtn && !this.world.hero3D.ready) {
      startBtn.textContent = '披 甲 入 阵 中…';
      startBtn.disabled = true;
      this.world.heroReadyPromise.finally(() => {
        startBtn.textContent = '入 阵 试 剑';
        startBtn.disabled = false;
      });
    }

    // Expose hook for automated visual verification & deterministic 30fps cinema capture
    this.captureMode = false;
    window.__GAME__ = this;

    this._lastTime = performance.now();
    requestAnimationFrame((now) => this._loop(now));
  }

  setCaptureMode(enabled) {
    this.captureMode = Boolean(enabled);
    if (!enabled) this._lastTime = performance.now();
  }

  stepFixed(dt = 1 / 30) {
    this._tick(dt);
  }

  _initAudioAll() {
    this.audio.init();
    if (this.audio.ctx) {
      this.world.attachAudioContext(this.audio.ctx);
    }
  }

  _setBossViewmodelArt(weaponType) {
    const spec = BOSS_VM_ASSETS[weaponType] || BOSS_VM_ASSETS.modao;
    this.vmWrap.className = `boss-vm ${spec.cls}`;
    this.vmLeft.src = spec.left;
    this.vmRight.src = spec.right;
    this.vmState.flipL = spec.flipL;
    this.vmState.flipR = spec.flipR;
    this.vmState.glowMode = weaponType === 'twin_spirit' ? 'purple' : 'none';
  }

  _bindUI() {
    $('btn-start').addEventListener('click', () => {
      this._initAudioAll();
      this.startNewRun();
    });

    $('btn-retry').addEventListener('click', () => {
      this._initAudioAll();
      this.startStage(this.stageIndex);
    });

    $('btn-restart').addEventListener('click', () => {
      this._initAudioAll();
      this.startNewRun();
    });

    $('btn-mode').addEventListener('click', () => {
      this.trueSecondPerson = !this.trueSecondPerson;
      $('mode-label').textContent = this.trueSecondPerson ? '真·第二人称' : '屏幕方向(防晕)';
      $('btn-mode').classList.toggle('screen-mode', !this.trueSecondPerson);
      this.showCallout(
        this.trueSecondPerson ? '真·第二人称（左右反转）' : '屏幕方向模式（防晕）',
        this.trueSecondPerson ? '#ff9f6e' : '#70ffe8'
      );
    });

    $('btn-sound').addEventListener('click', () => {
      this._initAudioAll();
      const nextMuted = !this.audio.muted;
      this.audio.setMuted(nextMuted);
      $('btn-sound').textContent = nextMuted ? '🔇 静音' : '🔊 音效';
      $('btn-sound').setAttribute('aria-pressed', String(!nextMuted));
    });

    $('btn-help').addEventListener('click', () => {
      $('overlay-help').classList.remove('hidden');
    });
    $('btn-help-close').addEventListener('click', () => {
      $('overlay-help').classList.add('hidden');
    });
  }

  _bindControls() {
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
      if (this.state !== 'fighting') return;

      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        this.hero.lastStrafeKey = -1;
        this.hero.lastStrafeTime = this.clockT;
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        this.hero.lastStrafeKey = 1;
        this.hero.lastStrafeTime = this.clockT;
      }

      if (e.code === 'KeyJ') this.triggerHeroAttack();
      if (e.code === 'KeyK' || e.code === 'Space') this.triggerHeroParry();
      if (e.code === 'KeyL' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.triggerHeroDash();
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Mouse left = attack, right = parry
    this.world.canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'fighting') return;
      this._initAudioAll();
      if (e.button === 0) this.triggerHeroAttack();
      if (e.button === 2) this.triggerHeroParry();
    });
    this.world.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Mobile / Touch detection & binding
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 780;
    if (isTouch) $('touch-controls').dataset.enabled = '1';

    document.querySelectorAll('.pad-btn').forEach((btn) => {
      const code = btn.dataset.key;
      const onDown = (ev) => {
        ev.preventDefault();
        this._initAudioAll();
        this.keys.add(code);
        btn.classList.add('active');
        if (code === 'KeyA') { this.hero.lastStrafeKey = -1; this.hero.lastStrafeTime = this.clockT; }
        if (code === 'KeyD') { this.hero.lastStrafeKey = 1; this.hero.lastStrafeTime = this.clockT; }
      };
      const onUp = (ev) => {
        ev.preventDefault();
        this.keys.delete(code);
        btn.classList.remove('active');
      };
      btn.addEventListener('touchstart', onDown, { passive: false });
      btn.addEventListener('touchend', onUp, { passive: false });
      btn.addEventListener('touchcancel', onUp, { passive: false });
      btn.addEventListener('mousedown', onDown);
      btn.addEventListener('mouseup', onUp);
      btn.addEventListener('mouseleave', onUp);
    });

    document.querySelectorAll('.act-btn').forEach((btn) => {
      const act = btn.dataset.act;
      const fire = (ev) => {
        ev.preventDefault();
        this._initAudioAll();
        if (this.state !== 'fighting') return;
        if (act === 'attack') this.triggerHeroAttack();
        if (act === 'parry') this.triggerHeroParry();
        if (act === 'dash') this.triggerHeroDash();
      };
      btn.addEventListener('touchstart', fire, { passive: false });
      btn.addEventListener('mousedown', fire);
    });
  }

  startNewRun() {
    this.upgrade = null;
    this.world.setHeroWeaponStyle(null);
    $('weapon-badge').textContent = '锦衣 · 绣春刀';
    this.totalParries = 0;
    this.brainGlitches = 0;
    this.runStartTime = performance.now();
    this.startStage(0);
  }

  startStage(idx) {
    this.stageIndex = idx;
    const cfg = BOSSES[idx];
    this.state = 'fighting';

    $('overlay-title').classList.add('hidden');
    $('overlay-upgrade').classList.add('hidden');
    $('overlay-result').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('peril-warning').classList.add('hidden');
    if ($('touch-controls').dataset.enabled === '1' || window.innerWidth <= 780) {
      $('touch-controls').classList.remove('hidden');
    }

    // Reset Hero
    this.hero.pos.set(0, 0, -1.78);
    this.hero.vel.set(0, 0, 0);
    this.hero.hp = this.hero.maxHp;
    this.hero.stamina = this.hero.maxStamina;
    this.hero.action = 'idle';
    this.hero.actionTimer = 0;
    this.hero.invuln = 0.5;
    this.hero.empCritTimer = 0;
    this.hero.facingYaw = 0;
    this.hero.justStartedAction = false;

    // Reset Boss
    this.boss.cfg = cfg;
    this.boss.angleAroundHero = 0;
    this.boss.pos.set(0, 0, 1.45);
    this.boss.hp = cfg.hp;
    this.boss.maxHp = cfg.hp;
    this.boss.posture = 0;
    this.boss.postureMax = cfg.postureMax;
    this.boss.state = 'idle';
    this.boss.cooldown = 1.45;
    this.boss.currentAtk = null;
    this.boss.blinkUsed = false;
    this.boss.shieldActive = false;

    this.world.clearProjectiles();
    this._setBossViewmodelArt(cfg.weaponType);
    this.world.warmStageVFX(cfg.id);

    $('boss-name').textContent = cfg.name;
    $('stage-badge').textContent = cfg.stageLabel;
    this._syncHud(true);

    if (idx === 0) {
      this.heroMarkerTimer = 4.2;
      $('hero-marker').classList.remove('hidden');
    } else {
      this.heroMarkerTimer = 0;
      $('hero-marker').classList.add('hidden');
    }

    this.showWhisper(cfg.introWhisper, 4.2);
  }

  showWhisper(text, dur = 3.2) {
    const el = $('boss-whisper');
    el.textContent = text;
    el.classList.remove('hidden');
    this.whisperTimer = dur;
  }

  showCallout(text, color = '#ffe596') {
    const el = $('callout');
    el.textContent = text;
    el.style.color = color;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    clearTimeout(this._calloutTimer);
    this._calloutTimer = setTimeout(() => el.classList.add('hidden'), 860);
  }

  flashScreen(color, opacity = 0.35) {
    const el = $('fx-flash');
    el.style.background = color;
    el.style.opacity = String(opacity);
    setTimeout(() => { el.style.opacity = '0'; }, 95);
  }

  flashBlood() {
    const el = $('fx-blood');
    el.style.opacity = '0.9';
    setTimeout(() => { el.style.opacity = '0'; }, 240);
  }

  triggerHeroAttack() {
    if (this.hero.action !== 'idle' && this.hero.action !== 'parry') return;
    if (this.hero.stamina < 12) return;

    this.hero.stamina = Math.max(0, this.hero.stamina - 14);
    this.hero.action = 'attack';
    this.hero.actionDur = 0.42;
    this.hero.actionTimer = 0.42;
    this.hero.attackHitDone = false;
    this.hero.comboStep = (this.hero.comboStep + 1) % 2;
    this.hero.justStartedAction = true;
    this.audio.playSlash(this.boss.state === 'staggered' || this.hero.empCritTimer > 0);
  }

  triggerHeroParry() {
    if (this.hero.action === 'hurt' || this.hero.action === 'dead' || this.hero.action === 'dash') return;
    if (this.hero.action === 'parry' && this.hero.parryElapsed < 0.2) return;
    this.hero.action = 'parry';
    const dur = this.upgrade?.id === 'frost' ? 0.56 : 0.44;
    this.hero.actionDur = dur;
    this.hero.actionTimer = dur;
    this.hero.parryElapsed = 0;
    this.hero.justStartedAction = true;
  }

  triggerHeroDash() {
    if (this.hero.action === 'dead' || this.hero.action === 'dash') return;
    if (this.hero.stamina < 18) return;
    this.hero.stamina = Math.max(0, this.hero.stamina - 20);
    this.hero.action = 'dash';
    const dur = this.upgrade?.id === 'wind' ? 0.32 : 0.25;
    this.hero.actionDur = dur;
    this.hero.actionTimer = dur;
    this.hero.invuln = this.upgrade?.id === 'wind' ? 0.38 : 0.27;

    const dir = this._computeHeroMoveDir();
    if (dir.lengthSq() < 0.01) {
      const toBoss = this.boss.pos.clone().sub(this.hero.pos).setY(0).normalize();
      dir.set(-toBoss.z, 0, toBoss.x);
    }
    this.hero.dashDir.copy(dir.normalize());
    this.hero.justStartedAction = true;

    this.audio.playDash();
    this.world.spawnDashTrail(this.hero.pos);

    if (this.boss.state === 'windup' && this.boss.currentAtk?.perilous) {
      this.hero.empCritTimer = 2.4;
      this.showCallout('身法破危 · 反斩暴击！', '#7effd4');
    }
  }

  _computeHeroMoveDir() {
    const heroForward = this.boss.pos.clone().sub(this.hero.pos).setY(0);
    if (heroForward.lengthSq() < 0.0001) heroForward.set(0, 0, 1);
    heroForward.normalize();

    const heroRight = new THREE.Vector3().crossVectors(heroForward, new THREE.Vector3(0, 1, 0)).normalize();

    let fwd = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;

    const sign = this.trueSecondPerson ? 1 : -1;

    const move = new THREE.Vector3();
    move.addScaledVector(heroForward, fwd);
    move.addScaledVector(heroRight, strafe * sign);
    if (move.lengthSq() > 1) move.normalize();
    return move;
  }

  _loop(now) {
    if (this.captureMode) {
      requestAnimationFrame((n) => this._loop(n));
      return;
    }
    const rawDt = Math.min(0.05, (now - this._lastTime) / 1000);
    this._lastTime = now;
    this._tick(rawDt);
    requestAnimationFrame((n) => this._loop(n));
  }

  _tick(rawDt) {
    if (this.hitstop > 0) {
      this.hitstop -= rawDt;
      this.world.render();
      return;
    }

    const dt = rawDt;
    this.clockT += dt;

    if (this.state === 'fighting') {
      this._updateHero(dt);
      this._updateBoss(dt);
      this._updateProjectiles(dt);
      this._syncHud(false);
    } else if (this.state === 'title') {
      this.hero.pos.set(0, 0, -1.85);
      this.boss.pos.set(Math.sin(this.clockT * 0.4) * 0.55, 0, 1.45);
      const lookDir = this.boss.pos.clone().sub(this.hero.pos);
      this.hero.rotY = Math.atan2(lookDir.x, lookDir.z);
      this._animateHero3D(dt);
      this._animateBossViewmodel(dt);
    }

    this._updateCamera(dt);
    this.world.updateEnvironment(dt, this.clockT, this.hero.pos, this.hero.action === 'parry' && this.hero.parryElapsed < 0.3);
    this.world.render();
  }

  _updateHero(dt) {
    const h = this.hero;
    if (h.invuln > 0) h.invuln -= dt;
    if (h.empCritTimer > 0) h.empCritTimer -= dt;
    if (this.heroMarkerTimer > 0) {
      this.heroMarkerTimer -= dt;
      if (this.heroMarkerTimer <= 0) $('hero-marker').classList.add('hidden');
    }
    if (this.whisperTimer > 0) {
      this.whisperTimer -= dt;
      if (this.whisperTimer <= 0) $('boss-whisper').classList.add('hidden');
    }

    if (h.action === 'idle') {
      h.stamina = Math.min(h.maxStamina, h.stamina + 34 * dt);
    } else if (h.action === 'parry') {
      h.parryElapsed += dt;
      h.stamina = Math.min(h.maxStamina, h.stamina + 10 * dt);
    }

    if (h.action !== 'idle' && h.action !== 'dead') {
      h.actionTimer -= dt;
      if (h.action === 'attack') {
        const progress = 1 - h.actionTimer / h.actionDur;
        const toBoss = this.boss.pos.clone().sub(h.pos).setY(0);
        const dist = toBoss.length();
        if (progress < 0.45 && dist > 1.75) {
          h.pos.addScaledVector(toBoss.normalize(), 4.8 * dt);
        }
        if (!h.attackHitDone && progress >= 0.42) {
          h.attackHitDone = true;
          this._resolveHeroStrike();
        }
      } else if (h.action === 'dash') {
        const dashSpeed = this.upgrade?.id === 'wind' ? 11.8 : 9.4;
        h.pos.addScaledVector(h.dashDir, dashSpeed * dt);
        if (Math.random() < 0.38) this.world.spawnDashTrail(h.pos);
      }

      if (h.actionTimer <= 0) {
        h.action = 'idle';
      }
    }

    if (h.action === 'idle') {
      const dir = this._computeHeroMoveDir();
      const speed = 4.6;
      h.vel.lerp(dir.multiplyScalar(speed), Math.min(1, dt * 14));
      h.pos.addScaledVector(h.vel, dt);
    } else {
      h.vel.multiplyScalar(0.84);
    }

    // Arena clamp & min boss distance
    const radial = Math.hypot(h.pos.x, h.pos.z);
    if (radial > 6.6) {
      h.pos.x *= 6.6 / radial;
      h.pos.z *= 6.6 / radial;
    }

    const fromBoss = h.pos.clone().sub(this.boss.pos).setY(0);
    const dBoss = fromBoss.length();
    if (dBoss < 1.7 && dBoss > 0.001) {
      fromBoss.normalize();
      h.pos.x = this.boss.pos.x + fromBoss.x * 1.7;
      h.pos.z = this.boss.pos.z + fromBoss.z * 1.7;
    }

    const lookDir = this.boss.pos.clone().sub(h.pos);
    h.rotY = Math.atan2(lookDir.x, lookDir.z);

    this._animateHero3D(dt);
  }

  _resolveHeroStrike() {
    const h = this.hero;
    const b = this.boss;
    const dist = h.pos.distanceTo(b.pos);
    const slashPos = h.pos.clone().add(new THREE.Vector3(0, 1.18, 0));
    const slashColor = this.upgrade ? this.upgrade.bladeColor : 0x8ef7ff;
    this.world.spawnSlashArc(slashPos, b.pos.clone().setY(1.38), slashColor, h.comboStep ? 0.34 : -0.34);

    if (dist > 3.7) return;

    if (b.shieldActive) {
      const camRight = new THREE.Vector3().setFromMatrixColumn(this.world.camera.matrixWorld, 0);
      const heroLat = h.vel.dot(camRight);
      if (heroLat < 1.2 && h.empCritTimer <= 0) {
        this.audio.playShieldDeflect();
        this.camShake = Math.max(this.camShake, 0.14);
        this.world.spawnSparks(b.pos.clone().lerp(h.pos, 0.35).setY(1.3), 0xffcc70, 18, 6.2);
        this.showCallout('玄盾弹刀 · 绕侧再斩！', '#f0b86e');
        return;
      }
    }

    let dmg = this.upgrade?.id === 'flame' ? 21 : 14;
    let postureGain = this.upgrade?.id === 'flame' ? 22 : 15;
    let isCrit = false;

    const hitPos = b.pos.clone().lerp(h.pos, 0.38).setY(1.36);

    if (b.state === 'staggered') {
      dmg *= 2.4;
      isCrit = true;
      b.state = 'recovery';
      b.timer = 0.5;
      b.posture = 0;
      this.showCallout('破防处决！！', '#ffe47a');
      this.world.playAfterstrikeImpact('deathblow', hitPos, h.rotY, this.audio.muted);
    } else if (h.empCritTimer > 0) {
      dmg *= 2.0;
      postureGain *= 1.6;
      h.empCritTimer = 0;
      isCrit = true;
      this.showCallout('绕影暴击！', '#7effd4');
      this.world.playAfterstrikeImpact('crit', hitPos, h.rotY, this.audio.muted);
    }

    b.hp = Math.max(0, b.hp - dmg);
    b.posture = Math.min(b.postureMax, b.posture + postureGain);
    this.audio.playHit(isCrit);
    this.hitstop = isCrit ? 0.08 : 0.038;
    this.camShake = isCrit ? 0.34 : 0.16;
    this.camRecoilPitch = isCrit ? 0.14 : 0.06;
    this.flashScreen(isCrit ? 'rgba(255, 210, 90, 0.45)' : 'rgba(220, 48, 42, 0.35)', isCrit ? 0.42 : 0.25);

    this.world.spawnSparks(hitPos, isCrit ? 0xffe478 : 0xff7048, isCrit ? 36 : 20, isCrit ? 9.2 : 6.8);

    if (b.hp <= 0) {
      this._onBossDefeated();
    } else if (b.posture >= b.postureMax && b.state !== 'staggered') {
      this._triggerBossStagger();
    }
  }

  _updateBoss(dt) {
    const b = this.boss;
    const h = this.hero;
    const cfg = b.cfg;

    if (cfg.canBlinkFlip && !b.blinkUsed && b.hp <= b.maxHp * 0.52 && b.state === 'idle') {
      b.blinkUsed = true;
      b.angleAroundHero += Math.PI;
      // True instant spatial teleport behind Hero (never sliding through Hero's face!)
      b.pos.set(
        h.pos.x + Math.sin(b.angleAroundHero) * 3.45,
        0,
        h.pos.z + Math.cos(b.angleAroundHero) * 3.45
      );
      this.flashScreen('rgba(160, 72, 255, 0.55)', 0.52);
      this.audio.playPeril();
      this.world.playAfterstrikeImpact('blink', h.pos, h.rotY, this.audio.muted);
      this.showCallout('镜花水月 · 视角翻转！', '#d59bff');
      this.showWhisper('“猜猜我现在站你身后哪一侧？”', 3.4);
    }

    if (b.state === 'idle' || b.state === 'recovery' || b.state === 'shield') {
      const orbitRate = b.state === 'shield' ? cfg.orbitSpeed * 0.4 : cfg.orbitSpeed;
      b.angleAroundHero += orbitRate * dt;

      const targetDist = b.state === 'shield' ? 2.95 : 3.2;
      const desired = new THREE.Vector3(
        h.pos.x + Math.sin(b.angleAroundHero) * targetDist,
        0,
        h.pos.z + Math.cos(b.angleAroundHero) * targetDist
      );
      const br = Math.hypot(desired.x, desired.z);
      if (br > 7.1) {
        desired.x *= 7.1 / br;
        desired.z *= 7.1 / br;
      }
      b.pos.lerp(desired, Math.min(1, dt * 2.8));
      b.posture = Math.max(0, b.posture - 4.5 * dt);
    } else if (b.state === 'windup' && b.currentAtk?.side !== 'projectile') {
      const toHero = h.pos.clone().sub(b.pos).setY(0);
      if (toHero.length() > 2.95) {
        b.pos.addScaledVector(toHero.normalize(), 2.1 * dt);
      }
    }

    if (b.state === 'idle') {
      b.shieldActive = false;
      this.vmState.glowMode = cfg.weaponType === 'twin_spirit' ? 'purple' : 'none';
      b.cooldown -= dt;
      if (b.cooldown <= 0) {
        this._startNextBossAttack();
      }
    } else if (b.state === 'shield') {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.shieldActive = false;
        b.state = 'idle';
        b.cooldown = 0.75;
      }
    } else if (b.state === 'windup') {
      b.timer -= dt;
      const atk = b.currentAtk;
      this.vmState.glowMode = atk.perilous ? 'peril' : 'gold';

      if (b.timer <= 0) {
        $('peril-warning').classList.add('hidden');
        b.state = 'strike';
        b.timer = atk.strike;
        b.atkHitChecked = false;
        this.audio.playBossSwing();

        if (atk.side === 'projectile') {
          const start = this.world.camera.position.clone().add(new THREE.Vector3(0, -0.25, 0));
          const aim = h.pos.clone().setY(1.15);
          this.world.spawnProjectile(start, aim, cfg.accentColor, 11.2);
          b.atkHitChecked = true;
        }
      }
    } else if (b.state === 'strike') {
      b.timer -= dt;
      const atk = b.currentAtk;
      if (!b.atkHitChecked && b.timer <= atk.strike * 0.55) {
        b.atkHitChecked = true;
        this._resolveBossStrike(atk);
      }
      if (b.timer <= 0) {
        b.state = 'recovery';
        b.timer = atk.recovery;
        this.vmState.glowMode = cfg.weaponType === 'twin_spirit' ? 'purple' : 'none';
      }
    } else if (b.state === 'recovery') {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.state = 'idle';
        const [lo, hi] = cfg.attackInterval;
        b.cooldown = lo + Math.random() * (hi - lo);
      }
    } else if (b.state === 'staggered') {
      b.timer -= dt;
      this.vmState.glowMode = 'none';
      if (b.timer <= 0) {
        b.state = 'idle';
        b.posture = b.postureMax * 0.45;
        b.cooldown = 0.85;
      }
    }

    this._animateBossViewmodel(dt);
  }

  _startNextBossAttack() {
    const b = this.boss;
    const list = b.cfg.attacks;
    const atk = list[Math.floor(Math.random() * list.length)];
    b.currentAtk = atk;

    if (atk.side === 'shield') {
      b.state = 'shield';
      b.shieldActive = true;
      b.timer = atk.strike;
      this.showCallout('玄盾立壁', '#d8b46e');
      return;
    }

    b.state = 'windup';
    b.timer = atk.windup;
    if (atk.perilous) {
      $('peril-warning').classList.remove('hidden');
      this.audio.playPeril();
    }

    // Launch real Nightglass Afterstrike GLSL telegraph/strike VFX synchronized to Boss impact!
    if (atk.side !== 'projectile') {
      const targetPos = this.hero.pos.clone().lerp(b.pos, 0.16);
      const yaw = Math.atan2(this.hero.pos.x - b.pos.x, this.hero.pos.z - b.pos.z);
      this.world.playAfterstrikeBossTelegraph(b.cfg.id, atk, targetPos, yaw, this.audio.muted);
    }
  }

  _resolveBossStrike(atk) {
    const h = this.hero;
    const b = this.boss;
    const dist = h.pos.distanceTo(b.pos);

    if (dist > atk.range || h.invuln > 0) {
      if (h.invuln > 0 && atk.perilous) {
        this.showCallout('完美闪避！', '#7effd4');
      }
      return;
    }

    if (h.action === 'parry' && !atk.perilous) {
      const parryWin = this.upgrade?.id === 'frost' ? 0.36 : 0.27;
      const isPerfect = h.parryElapsed <= parryWin;
      const clashPos = h.pos.clone().lerp(b.pos, 0.34).setY(1.26);

      if (isPerfect) {
        this.totalParries += 1;
        this.audio.playPerfectParry();
        this.hitstop = 0.068;
        this.camShake = 0.28;
        this.camRecoilPitch = 0.16;
        this.world.triggerParryFlare(clashPos, 0xfff2a8);
        this.world.playAfterstrikeImpact('parry', clashPos, h.rotY, this.audio.muted);
        this.flashScreen('rgba(255, 240, 170, 0.45)', 0.34);

        const pDmg = this.upgrade?.id === 'frost' ? 42 : 34;
        b.posture = Math.min(b.postureMax, b.posture + pDmg);
        if (this.upgrade?.id === 'frost') {
          h.hp = Math.min(h.maxHp, h.hp + 16);
        }
        this.showCallout('铛！完美弹反', '#ffe98a');

        if (b.posture >= b.postureMax) {
          this._triggerBossStagger();
        } else {
          b.state = 'recovery';
          b.timer = 0.72;
        }
        return;
      } else {
        this.audio.playBlock();
        this.world.spawnSparks(clashPos, 0xffb860, 16, 6.2);
        h.hp = Math.max(1, h.hp - Math.round(atk.dmg * 0.32));
        this.camShake = 0.12;
        this.showCallout('格挡', '#b8d8e6');
        return;
      }
    }

    if (this.clockT - h.lastStrafeTime < 0.75) {
      this.brainGlitches += 1;
      $('glitch-stat').textContent = `脑裂 ${this.brainGlitches} 次`;
    }

    this._damageHero(atk.dmg, atk.perilous ? '中了「危」斩！' : null);
  }

  _updateProjectiles(dt) {
    const h = this.hero;
    for (let i = this.world.projectiles.length - 1; i >= 0; i--) {
      const p = this.world.projectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.z += dt * 16;

      if (!p.hit) {
        const d = p.mesh.position.distanceTo(h.pos.clone().setY(1.15));
        if (d < 0.74) {
          p.hit = true;
          if (h.invuln > 0) {
            this.showCallout('身法避刃！', '#7effd4');
          } else if (h.action === 'parry') {
            this.totalParries += 1;
            this.audio.playPerfectParry();
            this.world.triggerParryFlare(p.mesh.position, 0x9cf8ff);
            this.world.playAfterstrikeImpact('parry', p.mesh.position, h.rotY, this.audio.muted);
            this.boss.posture = Math.min(this.boss.postureMax, this.boss.posture + 22);
            this.showCallout('弹开飞刃！', '#ffe98a');
            if (this.boss.posture >= this.boss.postureMax) this._triggerBossStagger();
          } else {
            if (this.clockT - h.lastStrafeTime < 0.75) {
              this.brainGlitches += 1;
              $('glitch-stat').textContent = `脑裂 ${this.brainGlitches} 次`;
            }
            this._damageHero(16, '接了个满怀！');
          }
          p.life = 0;
        }
      }

      if (p.life <= 0) {
        this.world.scene.remove(p.mesh);
        this.world.projectiles.splice(i, 1);
      }
    }
  }

  _damageHero(dmg, customCallout = null) {
    const h = this.hero;
    h.hp = Math.max(0, h.hp - dmg);
    h.action = h.hp <= 0 ? 'dead' : 'hurt';
    h.actionDur = 0.34;
    h.actionTimer = 0.34;
    h.justStartedAction = true;
    this.world.hero3D.triggerHurtFlash();

    this.audio.playHeroHurt();
    this.hitstop = 0.055;
    this.camShake = 0.25;
    this.flashBlood();
    this.world.spawnSparks(h.pos.clone().setY(1.15), 0xff2b22, 24, 7.8);
    if (customCallout) this.showCallout(customCallout, '#ff5e52');

    if (h.hp <= 0) {
      this._onHeroDefeated();
    }
  }

  _triggerBossStagger() {
    const b = this.boss;
    b.state = 'staggered';
    b.timer = 2.45;
    $('peril-warning').classList.add('hidden');
    this.audio.playPostureBreak();
    this.camRecoilPitch = 0.22;
    this.camShake = 0.36;
    this.showCallout('敌尊破防 · 速斩处决！', '#ffe478');
  }

  _onHeroDefeated() {
    this.state = 'defeat';
    $('peril-warning').classList.add('hidden');
    $('touch-controls').classList.add('hidden');
    this.audio.playDefeat();

    const stamp = DEFEAT_STAMPS[Math.floor(Math.random() * DEFEAT_STAMPS.length)];
    const taunts = this.boss.cfg.defeatTaunts;
    const taunt = taunts[Math.floor(Math.random() * taunts.length)];

    const stampEl = $('result-stamp');
    stampEl.textContent = stamp;
    stampEl.classList.remove('victory');

    $('result-taunt').textContent = `“${taunt}”`;
    $('result-stats').innerHTML = `
      <div class="stat-chip">倒在<strong>${this.boss.cfg.name}</strong>眼下</div>
      <div class="stat-chip">完美弹反<strong>${this.totalParries} 次</strong></div>
      <div class="stat-chip">大脑短路<strong>${this.brainGlitches} 次</strong></div>
    `;
    $('btn-retry').classList.remove('hidden');
    $('overlay-result').classList.remove('hidden');
  }

  _onBossDefeated() {
    $('peril-warning').classList.add('hidden');
    $('touch-controls').classList.add('hidden');
    this.audio.playVictory();
    this.world.clearProjectiles();

    if (this.stageIndex >= BOSSES.length - 1) {
      this.state = 'victory';
      this.elapsedRunSec = Math.round((performance.now() - this.runStartTime) / 1000);
      const stampEl = $('result-stamp');
      stampEl.textContent = '破 妄';
      stampEl.classList.add('victory');
      $('result-taunt').textContent = '“四尊恶煞皆斩于自身眼瞳之中——你的左右脑，已成剑圣。”';
      $('result-stats').innerHTML = `
        <div class="stat-chip">四幕通关用时<strong>${this.elapsedRunSec} 秒</strong></div>
        <div class="stat-chip">完美弹反<strong>${this.totalParries} 次</strong></div>
        <div class="stat-chip">大脑短路<strong>${this.brainGlitches} 次</strong></div>
        <div class="stat-chip">佩剑<strong>${this.upgrade ? this.upgrade.name : '凡铁青剑'}</strong></div>
      `;
      $('btn-retry').classList.add('hidden');
      $('overlay-result').classList.remove('hidden');
      return;
    }

    this.state = 'upgrade';
    const nextCfg = BOSSES[this.stageIndex + 1];
    $('upgrade-title').textContent = `${this.boss.cfg.name} 已伏诛 · 择一神兵再战`;
    $('upgrade-sub').textContent = `下一幕将附身「${nextCfg.name}」（${nextCfg.title}），同时恢复满血。`;

    const wrap = $('upgrade-cards');
    wrap.innerHTML = '';
    for (const up of UPGRADES) {
      const card = document.createElement('button');
      card.className = 'upgrade-card';
      card.innerHTML = `
        <span class="uc-badge">${up.badge}</span>
        <span class="uc-name">${up.name}</span>
        <span class="uc-desc">${up.desc}</span>
        <span class="uc-stat">${up.stat}</span>
      `;
      card.addEventListener('click', () => {
        this.upgrade = up;
        this.world.setHeroWeaponStyle(up);
        $('weapon-badge').textContent = up.name;
        this.startStage(this.stageIndex + 1);
      });
      wrap.appendChild(card);
    }
    $('overlay-upgrade').classList.remove('hidden');
  }

  _animateHero3D(dt) {
    const h = this.hero;
    const speed = h.vel.length();

    // Rotate 3D Ming Warrior smoothly toward travel heading when dashing/sprinting, lock toward Boss on combat stance!
    let targetYaw = h.rotY;
    if (h.action === 'dash' && h.dashDir.lengthSq() > 0.01) {
      targetYaw = Math.atan2(h.dashDir.x, h.dashDir.z);
    } else if (h.action === 'idle' && speed > 0.35) {
      // True 360° 3D warrior turns naturally along travel direction so Walk/Jog legs stride cleanly forward!
      const moveYaw = Math.atan2(h.vel.x, h.vel.z);
      const diff = THREE.MathUtils.euclideanModulo(moveYaw - h.rotY + Math.PI, Math.PI * 2) - Math.PI;
      targetYaw = h.rotY + diff * 0.88;
    }

    const yawDelta = THREE.MathUtils.euclideanModulo(targetYaw - h.facingYaw + Math.PI, Math.PI * 2) - Math.PI;
    h.facingYaw += yawDelta * Math.min(1, dt * 14);

    // Express movement in Hero-local frame (+Z forward, +X Hero's left) for true directional footwork & dodges!
    const sinY = Math.sin(h.facingYaw);
    const cosY = Math.cos(h.facingYaw);
    const mv = h.action === 'dash' ? h.dashDir : h.vel;
    const localZ = mv.x * sinY + mv.z * cosY;
    const localX = mv.x * cosY - mv.z * sinY;
    const mLen = Math.hypot(localX, localZ) || 1;

    this.world.hero3D.update(dt, this.clockT, {
      pos: h.pos,
      facingYaw: h.facingYaw,
      bossPos: this.boss.pos,
      lockFacingYaw: typeof h.lockFacingYaw === 'number' ? h.lockFacingYaw : undefined,
      action: h.action,
      comboStep: h.comboStep,
      speed,
      localDirX: speed > 0.2 || h.action === 'dash' ? localX / mLen : 0,
      localDirZ: speed > 0.2 || h.action === 'dash' ? localZ / mLen : 1,
      justStartedAction: h.justStartedAction,
      onFootstep: (footPos, isLeft) => {
        this.world.spawnFootstepRipple(footPos);
        this.audio.playFootstep(isLeft);
      },
    });
    h.justStartedAction = false;
  }

  _animateBossViewmodel(dt) {
    const b = this.boss;
    const t = this.clockT;
    const s = this.vmState;

    const breathX = Math.sin(t * 1.6) * 0.8;
    const breathY = Math.sin(t * 2.5) * 1.4;

    let tlx = breathX;
    let tly = breathY;
    let tlr = Math.sin(t * 1.3) * 1.2;
    let tls = 1;

    let trx = -breathX;
    let tryY = breathY;
    let trr = -Math.sin(t * 1.3) * 1.2;
    let trs = 1;

    if (b.state === 'shield') {
      // Raise massive Taotie iron tower shield across left-center viewport to obstruct view!
      tlx = 24;
      tly = -14;
      tlr = 4;
      tls = 1.12;
      trx = 6;
      tryY = 4;
      trr = 6;
    } else if (b.state === 'windup' && b.currentAtk) {
      const p = 1 - Math.max(0, b.timer / b.currentAtk.windup);
      const ease = p * p;
      const side = b.currentAtk.side;
      if (side === 'left') {
        tlx = -12 * ease;
        tly = -18 * ease;
        tlr = -22 * ease;
        tls = 1 + 0.08 * ease;
      } else if (side === 'center') {
        trx = -10 * ease;
        tryY = -24 * ease;
        trr = 24 * ease;
        trs = 1 + 0.12 * ease;
        tlx = -8 * ease;
        tly = 6 * ease;
      } else {
        trx = 14 * ease;
        tryY = -16 * ease;
        trr = 28 * ease;
        trs = 1 + 0.09 * ease;
      }
    } else if (b.state === 'strike' && b.currentAtk) {
      const p = 1 - Math.max(0, b.timer / b.currentAtk.strike);
      const side = b.currentAtk.side;
      if (side === 'left') {
        tlx = 34 + p * 18;
        tly = -6 + p * 14;
        tlr = 32 + p * 18;
        tls = 1.18;
      } else if (side === 'center') {
        trx = -26 - p * 12;
        tryY = 12 + p * 22;
        trr = -46 - p * 16;
        trs = 1.22;
      } else {
        trx = -36 - p * 20;
        tryY = -4 + p * 12;
        trr = -52 - p * 16;
        trs = 1.2;
      }
    } else if (b.state === 'staggered') {
      const jolt = Math.sin(t * 28) * 1.8;
      tlx = -16 + jolt;
      tly = 16;
      tlr = -24;
      trx = 16 - jolt;
      tryY = 16;
      trr = 24;
    }

    const rate = Math.min(1, dt * (b.state === 'strike' ? 28 : 15));
    s.lx += (tlx - s.lx) * rate;
    s.ly += (tly - s.ly) * rate;
    s.lr += (tlr - s.lr) * rate;
    s.ls += (tls - s.ls) * rate;

    s.rx += (trx - s.rx) * rate;
    s.ry += (tryY - s.ry) * rate;
    s.rr += (trr - s.rr) * rate;
    s.rs += (trs - s.rs) * rate;

    // Add recoil snap from camera pitch
    const recoilY = this.camRecoilPitch * 55;

    this.vmLeft.style.transform =
      `translate3d(${s.lx.toFixed(2)}%, ${(s.ly + recoilY).toFixed(2)}%, 0) rotate(${s.lr.toFixed(2)}deg) scale(${(s.ls * s.flipL).toFixed(3)}, ${s.ls.toFixed(3)})`;
    this.vmRight.style.transform =
      `translate3d(${s.rx.toFixed(2)}%, ${(s.ry + recoilY).toFixed(2)}%, 0) rotate(${s.rr.toFixed(2)}deg) scale(${(s.rs * s.flipR).toFixed(3)}, ${s.rs.toFixed(3)})`;

    // HDR telegraph edge glow filter on active attacking weapon
    const pulse = 0.72 + Math.sin(t * 24) * 0.28;
    const baseFilter = 'drop-shadow(0 16px 28px rgba(0, 0, 0, 0.78)) contrast(1.04) brightness(0.95)';
    let filterL = baseFilter;
    let filterR = baseFilter;

    if (s.glowMode === 'peril') {
      const g = `drop-shadow(0 0 ${Math.round(18 + pulse * 16)}px rgba(255, 34, 24, 0.96)) brightness(${(1.08 + pulse * 0.18).toFixed(2)})`;
      if (b.currentAtk?.side === 'left') filterL = g;
      else filterR = g;
    } else if (s.glowMode === 'gold') {
      const g = `drop-shadow(0 0 ${Math.round(14 + pulse * 14)}px rgba(255, 208, 92, 0.92)) brightness(${(1.06 + pulse * 0.14).toFixed(2)})`;
      if (b.currentAtk?.side === 'left') filterL = g;
      else filterR = g;
    } else if (s.glowMode === 'purple') {
      const g = 'drop-shadow(0 0 18px rgba(178, 94, 255, 0.55)) contrast(1.06) brightness(0.98)';
      filterL = g;
      filterR = g;
    }

    this.vmLeft.style.filter = filterL;
    this.vmRight.style.filter = filterR;
  }

  _updateCamera(dt) {
    const b = this.boss;
    const h = this.hero;

    this.camShake = Math.max(0, this.camShake - dt * 1.85);
    this.camRecoilPitch *= Math.pow(0.02, dt);
    this.camRecoilYaw *= Math.pow(0.02, dt);

    // Smooth damped impact jolt (zero high-frequency white-noise jitter!) + rock-steady Steadicam breathing
    const shakeX = Math.sin(this.clockT * 42) * this.camShake * 0.16;
    const shakeY = Math.cos(this.clockT * 34) * this.camShake * 0.13;

    const bob = Math.sin(this.clockT * 2.1) * 0.006;
    const camY = (b.cfg.eyeHeight - 0.06) + bob + shakeY;

    this.world.camera.position.set(b.pos.x + shakeX, camY, b.pos.z);

    // Look slightly higher (Hero chest/shoulder line) so the moonlit temple courtyard, Hero & wet reflection all frame cinematically!
    const lookTarget = new THREE.Vector3(
      h.pos.x,
      1.24 + this.camRecoilPitch * 2.5,
      h.pos.z
    );
    this.world.camera.lookAt(lookTarget);

    const targetRoll = b.state === 'strike' ? (b.currentAtk?.side === 'left' ? -0.055 : 0.055) : 0;
    this.camRoll += (targetRoll - this.camRoll) * Math.min(1, dt * 10);
    this.world.camera.rotation.z += this.camRoll;
  }

  _syncHud(instant = false) {
    const bPct = Math.max(0, (this.boss.hp / this.boss.maxHp) * 100);
    const pPct = Math.min(100, (this.boss.posture / this.boss.postureMax) * 100);
    const hPct = Math.max(0, (this.hero.hp / this.hero.maxHp) * 100);
    const sPct = Math.max(0, (this.hero.stamina / this.hero.maxStamina) * 100);

    $('boss-hp').style.width = `${bPct}%`;
    $('boss-posture').style.width = `${pPct}%`;
    $('hero-hp').style.width = `${hPct}%`;
    $('hero-stamina').style.width = `${sPct}%`;
    $('glitch-stat').textContent = `脑裂 ${this.brainGlitches} 次`;

    if (instant) {
      $('boss-hp-lag').style.width = `${bPct}%`;
      $('hero-hp-lag').style.width = `${hPct}%`;
    } else {
      $('boss-hp-lag').style.width = `${bPct}%`;
      $('hero-hp-lag').style.width = `${hPct}%`;
    }
  }
}

new SecondPersonDuelGame();
