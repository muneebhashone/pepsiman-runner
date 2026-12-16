import * as THREE from "three";
import { PLAYER, SCORE, DEATH, NEAR_MISS, FIZZ } from "./constants.js";
import { disposeArt } from "./Art.js";
import { obstacleTemplates } from "./ObstacleArt.js";
import { Graphics } from "./Graphics.js";
import { Input } from "./Input.js";
import { Lens } from "./Lens.js";
import { CameraRig } from "./CameraRig.js";
import { Player } from "./Player.js";
import { World } from "./World.js";
import { Obstacles } from "./Obstacles.js";
import { Collectibles } from "./Collectibles.js";
import { spray } from "./Spray.js";
import { FX } from "./FX.js";
import { AudioSys } from "./Audio.js";
import { UI, loadPersisted, savePersisted } from "./UI.js";
import { FizzMeter } from "./Fizz.js";
import { Missions } from "./Missions.js";

function preferences() {
  try {
    return JSON.parse(localStorage.getItem("pepsiman-settings")) || {};
  } catch {
    return {};
  }
}

export class Game {
  constructor(canvas, art) {
    this.canvas = canvas;
    this.state = "menu";
    this.mode = "endless";
    this.health = 3;
    this.invulnerableT = 0;
    this._countdownT = 0;
    this._runId = 0;
    this._resultTimer = null;
    this._elapsed = 0;
    this.score = 0;
    this.coins = 0;
    this.combo = 1;
    this.bestCombo = 1;
    this.comboTimer = 0;
    this._streakCans = 0;
    this.distance = 0;
    this.hitStopT = 0;
    this._graceSlideFired = false;
    this._graceJumpFired = false;
    this._zoneLevel = 0;
    this._rushVisuals = false;
    this._runTime = 0;
    this._persisted = loadPersisted();
    this.clock = new THREE.Clock(false);
    this._raf = 0;
    this._nextMenuFrame = 0;

    const settings = preferences();
    this.graphics = new Graphics(settings.graphics, {
      coarse: window.matchMedia("(pointer:coarse)").matches,
      cores: navigator.hardwareConcurrency,
    });
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
      alpha: false,
    });
    this._sizeBuffer(window.innerWidth, window.innerHeight);
    this.renderer.info.autoReset = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      58,
      Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
      0.1,
      700,
    );
    this._contextLost = false;
    this.camera.layers.enable(1);

    this.input = new Input(window);
    this.input.setActionCallback((action) => {
      if (this.state !== "playing") return;
      this._dismissTutorialCueOnInput(action);
    });
    this.input.attach();
    this.rig = new CameraRig(this.camera);
    this.world = new World(this.scene, art, this.renderer, this.graphics.compact);
    this.lens = new Lens(this.renderer, this.graphics.compact);
    this.player = new Player(this.scene, art.runner, this.world.daylight);
    this.player.rig.material.envMap = this.scene.environment;
    this.player.rig.material.envMapIntensity = 1.25;
    this.obstacles = new Obstacles(this.scene);
    this.obstacles.setTutorialHintCallback((action, kind) => {
      if (action) this.ui.enqueueTutorialCue(action, kind);
    });
    this.obstacles.setTutorialCueGate({
      isBusy: () => this.ui.isCueBusy(),
      whenIdle: (cb) => this.ui.whenCueIdle(cb),
    });
    this.obstacles.setTutorialGraceCallback((action) => this._tutorialGrace(action));
    this.collectibles = new Collectibles(this.scene);
    this.collectibles.setObstacles(this.obstacles);
    this.spray = spray();
    this.scene.add(this.spray.mesh);
    this.fx = new FX(this.scene);
    this.audio = new AudioSys();
    this.fizz = new FizzMeter();
    this.missions = new Missions();
    this.ui = new UI();
    this.ui.setTutorialCueCompleteCallback((action, kind) => {
      this.obstacles.onTutorialCueComplete(action, kind);
    });

    this.ui.onStart(() => this.start());
    this.ui.onRetry(() => this.start());
    this.ui.onResume(() => this.resume());
    this.ui.onPause(() => this.pause());
    this.ui.onMenu(() => this.menu());
    this.ui.onMode((mode) => {
      this.mode = mode;
    });
    this.input.enabled = false;
    this._bindSettings(settings);
    this.ui.ready();
    this.ui.showStart();
    this.ui.update(this._stats());

    this._onResize = () => this._resize();
    this._onKey = (e) => this._onGlobalKey(e);
    this._onVisibility = () => {
      if (document.hidden) this.pause();
    };
    this._onBlur = () => this.pause();
    document.addEventListener("visibilitychange", this._onVisibility);
    window.addEventListener("blur", this._onBlur);
    window.addEventListener("resize", this._onResize);
    window.addEventListener("keydown", this._onKey);

    this.rig.snapTo(this.player.group.position);
    this._bindContextHandlers();
    this.clock.start();
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);
  }

  _bindContextHandlers() {
    const canvas = this.canvas;
    this.ui.listen(canvas, "webglcontextlost", (e) => {
      e.preventDefault();
      this._contextLost = true;
      this.pause();
      this.ui.announce("Graphics paused. Waiting for the browser to restore the scene.", 12000);
      console.warn("[Pepsiman] WebGL context lost — stage may appear black until restored.");
    });
    this.ui.listen(canvas, "webglcontextrestored", () => {
      console.warn("[Pepsiman] WebGL context restored — reloading to rebuild GPU resources.");
      this._contextLost = false;
      window.location.reload();
    });
  }

  _stats() {
    const speedNorm =
      (this.player.speed - PLAYER.runSpeedBase) / (PLAYER.runSpeedMax - PLAYER.runSpeedBase);
    return {
      distance: this.distance,
      mode: this.mode,
      health: this.health,
      timeLeft: Math.max(0, 90 - this._runTime),
      zone: this._zoneLevel,
      score: this.score,
      coins: this.coins,
      combo: this.combo,
      speed: this.player.speed,
      speedNorm: Math.max(0, Math.min(1, speedNorm)),
      fizzLevel: this.fizz.level,
      rushActive: this.fizz.isRush,
      rushNorm: this.fizz.rushNorm,
      fizzCooldown: this.fizz.cooldownT,
      missions: this.missions.snapshot(),
    };
  }

  _onGlobalKey(e) {
    if (this.ui.help.open) return;
    if (e.repeat) return;
    if (e.code === "KeyM") {
      this._toggleSound();
      return;
    }
    if (
      ["BUTTON", "INPUT", "SELECT", "A"].includes(e.target.tagName) &&
      !["Escape", "KeyP"].includes(e.code)
    )
      return;
    if (e.code === "Escape" || e.code === "KeyP") {
      if (this.state === "playing" || this.state === "countdown") this.pause();
      else if (this.state === "paused") this.resume();
      e.preventDefault();
      return;
    }
    if (this.state === "menu" && (e.code === "Space" || e.code === "Enter")) {
      this.start();
      e.preventDefault();
    }
    if (this.state === "gameover" && (e.code === "Space" || e.code === "Enter")) {
      this.start();
      e.preventDefault();
    }
  }

  _sizeBuffer(w, h) {
    const ratio = this.graphics.pixelRatio(w, h, window.devicePixelRatio || 1);
    this.renderer.setDrawingBufferSize(Math.max(1, w), Math.max(1, h), ratio);
  }

  _setGraphics(mode) {
    const wasCompact = this.graphics.compact;
    this.graphics.select(mode);
    if (this.graphics.compact !== wasCompact) {
      this.lens.dispose();
      this.lens = new Lens(this.renderer, this.graphics.compact);
      this.world.setCompact(this.graphics.compact);
    }
    this._resize();
    this._saveSettings();
  }

  _resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this._sizeBuffer(w, h);
    this._nextMenuFrame = 0;
    if (this.state === "paused" || this.state === "gameover") this.render();
  }

  _dismissTutorialCueOnInput(action) {
    if (!this.ui.isTutorialHintVisible() || !this.ui.matchesTutorialAction(action)) return;
    if (!this.obstacles.canDismissTutorialOnInput(action)) return;
    this.obstacles.markTutorialDismissed(action);
    this.ui.clearTutorialHint();
  }

  start() {
    if (this.state === "countdown" || this.state === "playing") return;
    clearTimeout(this._resultTimer);
    this._runId++;
    this.audio.ensure().catch(() => {});
    this.state = "countdown";
    this._countdownT = 2.4;
    this._lastCount = 0;
    this.health = 3;
    this.invulnerableT = 0;
    this._jumpBufferT = 0;
    this.score = 0;
    this.coins = 0;
    this.combo = 1;
    this.bestCombo = 1;
    this.comboTimer = 0;
    this._streakCans = 0;
    this.distance = 0;
    this.hitStopT = 0;
    this._graceSlideFired = false;
    this._graceJumpFired = false;
    this._zoneLevel = 0;
    this._rushVisuals = false;
    this._runTime = 0;
    this.player.reset();
    this.player.setGhost(false);
    this.world.reset();
    this.world.setZoneLevel(0);
    this.obstacles.reset();
    this.collectibles.reset();
    this.collectibles.setRushActive(false);
    this.fx.reset();
    this.fx.setRushActive(false);
    this.fizz.reset();
    this.missions.reset();
    this.input.reset();
    this.input.enabled = false;
    this.rig.snapTo(this.player.group.position);
    this.ui.resetHudAnim();
    this.ui.hideOverlays();
    this.ui.update(this._stats());
    this.ui.setState("countdown");
    this.player.group.rotation.y = 0;
    this.player.update(0);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.clock.start();
  }

  _bindSettings(settings) {
    const quality = document.getElementById("graphics-quality");
    quality.value = this.graphics.mode;
    this.ui.listen(quality, "change", (e) => this._setGraphics(e.target.value));
    this.audio.enabled = settings.sound !== false;
    this.rig.reducedMotion =
      settings.reducedMotion ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.fx.reducedMotion = this.rig.reducedMotion;
    this.ui.app.dataset.reducedMotion = this.rig.reducedMotion;
    document.getElementById("reduced-motion").checked = this.rig.reducedMotion;
    this.ui.listen(document.getElementById("reduced-motion"), "change", (e) => {
      this.fx.reducedMotion = this.rig.reducedMotion = e.target.checked;
      this.ui.app.dataset.reducedMotion = this.rig.reducedMotion;
      this._saveSettings();
    });
    this.ui.listen(document.getElementById("btn-sound"), "click", () => this._toggleSound());
    document.getElementById("pause-sound").checked = this.audio.enabled;
    this.ui.listen(document.getElementById("pause-sound"), "change", () => this._toggleSound());
    document.querySelectorAll("[data-action]").forEach((button) =>
      this.ui.listen(button, "pointerdown", (e) => {
        e.preventDefault();
        this.input.action(button.dataset.action);
      }),
    );
    this._updateSoundButton();
  }

  _saveSettings() {
    try {
      localStorage.setItem(
        "pepsiman-settings",
        JSON.stringify({
          sound: this.audio.enabled,
          graphics: this.graphics.mode,
          reducedMotion: this.rig.reducedMotion,
        }),
      );
    } catch {}
  }

  _updateSoundButton() {
    document.getElementById("pause-sound").checked = this.audio.enabled;
    const b = document.getElementById("btn-sound");
    b.setAttribute("aria-pressed", String(!this.audio.enabled));
    b.setAttribute("aria-label", this.audio.enabled ? "Mute sound" : "Enable sound");
  }

  _toggleSound() {
    this.audio.setEnabled(!this.audio.enabled);
    this._updateSoundButton();
    this._saveSettings();
  }

  menu() {
    clearTimeout(this._resultTimer);
    this._runId++;
    this._endRush();
    this.fizz.reset();
    this.player.reset();
    this.world.reset();
    this.obstacles.reset();
    this.collectibles.reset(false);
    this.fx.reset();
    this.state = "menu";
    this._nextMenuFrame = 0;
    this.input.enabled = false;
    this.input.reset();
    this.ui.clearTutorialHint();
    this.ui.showStart();
    this.player.group.rotation.y = Math.PI - 0.58;
    this.rig.menu(this._elapsed);
    this.ui.btnStart.focus({ preventScroll: true });
  }

  pause() {
    if (!["playing", "countdown"].includes(this.state)) return;
    this.state = "paused";
    this.input.enabled = false;
    this.input.reset();
    this.ui.countdown(null);
    this.obstacles.clearAllTutorialHints();
    this.ui.clearTutorialHint();
    this.ui.showPause();
    this.audio.stopRushLoop();
  }

  resume() {
    if (this.state !== "paused") return;
    this.audio.ensure().catch(() => {});
    this.state = "countdown";
    this.clock.start();
    this._countdownT = 1.5;
    this._lastCount = 0;
    this.input.enabled = false;
    this.input.reset();
    this.ui.hidePause();
    this.ui.setState("countdown");
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  _applyMissionRewards(rewards) {
    for (const r of rewards) {
      this.score += r.score;
      const rushStarted = this.fizz.add(r.fizz);
      this.audio.missionComplete();
      this.ui.floatMission(r.label);
      if (rushStarted && !this._rushVisuals) {
        this._rushVisuals = true;
        this._startRush();
      }
    }
  }

  _scoreMult() {
    return this.fizz.isRush ? FIZZ.rushScoreMult : 1;
  }

  _addScore(pts) {
    const awarded = pts * this._scoreMult();
    this.score += awarded;
    return awarded;
  }

  _startRush() {
    this.audio.rushStinger();
    this.audio.startRushLoop();
    this.ui.announce("PEPSI RUSH!\nInvincible · Magnet · 2× points");
    this.collectibles.setRushActive(true);
    this.fx.setRushActive(true);
    this.player.setGhost(true);
    this.rig.punchFov(3);
  }

  _endRush() {
    this.audio.stopRushLoop();
    this.collectibles.setRushActive(false);
    this.fx.setRushActive(false);
    this.player.setGhost(false);
  }

  _resetCombo() {
    this.combo = 1;
    this.comboTimer = 0;
    this._streakCans = 0;
  }

  _collectPickup(c) {
    if (!this.fizz.isRush) this.comboTimer = SCORE.comboDecay;
    // Collectibles already guarantees one award per can. Count fast pickups too.
    if (!this.fizz.isRush) {
      const prev = this.combo;
      this._streakCans++;
      this.combo = Math.min(SCORE.comboMax, 1 + Math.floor(this._streakCans / SCORE.cansPerCombo));
      if (this.combo > prev) {
        if (this.combo >= SCORE.shoutNice) {
          this.ui.shoutCombo(this.combo);
          this.audio.comboShout(
            this.combo >= SCORE.shoutPerfect ? 3 : this.combo >= SCORE.shoutWow ? 2 : 1,
          );
        }
      }
    }
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const pts = SCORE.canBase * this.combo;
    const awarded = this._addScore(pts);
    this.coins += 1;

    this.fizz.onCanPickup();
    if (this.fizz.isRush && !this._rushVisuals) {
      this._rushVisuals = true;
      this._startRush();
    }

    this._applyMissionRewards(this.missions.bump("cans", 1));
    this._applyMissionRewards(this.missions.checkCombo(this.combo));

    this.audio.pickup(this.combo);
    this.fx.canPop(new THREE.Vector3(this.player.x, 0.12, this.player.z), this.combo);
    this.ui.flashPickup(this.combo);
    this.ui.popCan();
    this.ui.pulseScore();
    this.ui.floatPoints(awarded, this.combo);
  }

  _gameOver(finished = false, tip = null) {
    if (this.state !== "playing") return;
    this.state = "gameover";
    this._endTime = this._elapsed;
    this.obstacles.clearAllTutorialHints();
    this.ui.clearTutorialHint();
    this.hitStopT = DEATH.hitStopDuration;
    const diedDuringRush = this.fizz.isRush;
    this._endRush();
    this.fizz.endRush();
    if (!finished) this.player.kill();
    this.player.setGhost(false);
    if (!finished) this.audio.crash();
    if (!finished) {
      this.fx.crashBurst(this.player.group.position.clone(), true);
      this.ui.flashHit(this.fx.hitFlashIntensity());
      this.rig.deathShake(DEATH.shakeStrength, DEATH.shakeDuration);
      this.rig.punchFov(DEATH.fovPunch);
    }
    this.input.enabled = false;

    const floored = Math.floor(this.score);
    const distM = Math.floor(this.distance);
    const allTimeBestCombo = Math.max(this._persisted.bestCombo, this.bestCombo);
    const priorBest =
      this.mode === "timed" ? this._persisted.timedHighScore : this._persisted.highScore;
    const highScore = Math.max(priorBest, floored);
    const topScores = [...(this._persisted.topScores || []), floored]
      .sort((a, b) => b - a)
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .slice(0, 3);
    const soClose = this._persisted.highScore > 0 && floored >= this._persisted.highScore * 0.9;
    savePersisted({
      ...this._persisted,
      highScore: this.mode === "endless" ? highScore : this._persisted.highScore,
      timedHighScore: this.mode === "timed" ? highScore : this._persisted.timedHighScore,
      bestCombo: allTimeBestCombo,
      totalCans: this._persisted.totalCans + this.coins,
      topScores,
    });
    this._persisted = loadPersisted();

    const runId = this._runId;
    this._resultTimer = setTimeout(() => {
      if (runId === this._runId && this.state === "gameover") {
        this.audio.gameOver();
        this.ui.showGameOver(floored, this.coins, this.bestCombo, {
          highScore,
          finished,
          tip,
          isNewBest: floored > priorBest,
          allTimeBestCombo,
          soClose,
          diedDuringRush,
          distance: distM,
          topScores: this._persisted.topScores || topScores,
        });
      }
    }, 320);
  }

  _nearMiss(bonus) {
    this._addScore(bonus);
    this.fizz.onNearMiss();
    if (this.fizz.isRush && !this._rushVisuals) {
      this._rushVisuals = true;
      this._startRush();
    }
    this._applyMissionRewards(this.missions.bump("nearmiss", 1));
    this.hitStopT = Math.max(this.hitStopT, NEAR_MISS.hitStop);
    this.audio.nearMissWhoosh();
    this.fx.nearMissSpark(this.player.group.position.clone());
    this.ui.floatNearMiss(bonus);
  }

  _tutorialGrace(action) {
    if (action === "slide") {
      if (this._graceSlideFired) return;
      this._graceSlideFired = true;
    } else if (action === "jump") {
      if (this._graceJumpFired) return;
      this._graceJumpFired = true;
    }
    this._resetCombo();
    this.fizz.onHit();
    this.missions.update(0, true);
    this.ui.announce(
      action === "slide"
        ? "Slide under the striped gates. ↓ / S"
        : "Jump over low barriers. ↑ / SPACE",
    );
  }

  _loop(timestamp) {
    this._raf = requestAnimationFrame(this._loop);
    if (this._contextLost || document.hidden || this.state === "paused") return;
    // The slow menu animation needs fewer frames than a run. Let the
    // settled results screen and reduced-motion title reuse their last frame.
    if (this.state === "menu") {
      if (timestamp < this._nextMenuFrame - 1) return;
      const step = 1000 / (this.graphics.compact ? 30 : 60);
      this._nextMenuFrame = this.rig.reducedMotion
        ? Infinity
        : Math.max(this._nextMenuFrame + step, timestamp + step * 0.5);
    }
    if (this.state === "gameover" && this._elapsed - this._endTime > 1.25) return;
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.state === "playing" && this.graphics.sample(dt)) this._resize();
    this.update(dt);
    this.render();
  }

  update(dt) {
    this._elapsed += dt;
    if (this.state === "paused") return;
    if (this.state === "menu") {
      this.player.group.rotation.y = Math.PI - 0.58;
      const motion = this.rig.reducedMotion ? 0 : dt;
      this.player.update(motion, false);
      this.world.update(0, motion);
      this.rig.menu(this._elapsed);
      return;
    }
    if (this.state === "countdown") {
      this._countdownT -= dt;
      const count = Math.ceil(this._countdownT / 0.8);
      if (count !== this._lastCount) {
        this._lastCount = count;
        this.ui.countdown(Math.max(1, count));
        this.audio.countdown(count);
      }
      if (this._countdownT <= 0) {
        this.state = "playing";
        this.input.enabled = true;
        this.input.reset();
        this.ui.countdown(null);
        this.ui.setState("playing");
        this.audio.startSting();
        if (this.fizz.isRush) this.audio.startRushLoop();
      }
      this.ui.update(this._stats(), dt);
      return;
    }
    const playing = this.state === "playing";
    const gameover = this.state === "gameover";
    const stats = this._stats();

    if (this.hitStopT > 0) {
      this.hitStopT -= dt;
      this.player.update(dt);
      this.fx.update(dt, this.player, stats.speedNorm, playing);
      this.rig.update(dt, this.player.group.position, playing ? stats.speedNorm : 0, this.player.y);
      this.ui.update(this._stats(), dt);
      return;
    }

    if (playing) {
      this.invulnerableT = Math.max(0, this.invulnerableT - dt);
      this.player.setProtection(this.invulnerableT, this.rig.reducedMotion);
      this.audio.updateMusic(dt, this.fizz.isRush);
      this.fizz.update(dt);
      if (this.fizz.isRush) {
        if (!this._rushVisuals) {
          this._rushVisuals = true;
          this._startRush();
        }
      } else if (this._rushVisuals) {
        this._endRush();
        this._rushVisuals = false;
      }

      const zone = Math.floor(this.distance / 600) % 3;
      if (zone !== this._zoneLevel) {
        this._zoneLevel = zone;
        this.world.setZoneLevel(zone);
        this.ui.announce(["PACIFIC COAST", "DOWNTOWN", "SUNSET STRIP"][zone]);
      }
      this._runTime += dt;
      if (this.mode === "timed" && this._runTime >= 90) {
        this._gameOver(true);
        return;
      }

      const inp = this.input.consume(this.player.canQueueLane());
      if (inp.laneDelta) {
        if (this.player.tryLane(inp.laneDelta)) {
          this.audio.whoosh(inp.laneDelta * 0.6);
          this.rig.notifyLaneSwitch(inp.laneDelta);
        }
      }
      if (inp.jump) this._jumpBufferT = 0.16;
      this._jumpBufferT = Math.max(0, (this._jumpBufferT || 0) - dt);
      if (this._jumpBufferT > 0) {
        this._dismissTutorialCueOnInput("jump");
        const jumped = this.player.tryJump();
        if (jumped) {
          this._jumpBufferT = 0;
          this.audio.jump();
        }
      }
      if (inp.slide) {
        this._jumpBufferT = 0;
        this._dismissTutorialCueOnInput("slide");
        const slid = this.player.trySlide();
        if (slid) {
          this.audio.slide();
        }
      }

      this.player.speed = Math.min(PLAYER.runSpeedMax, this.player.speed + PLAYER.accelPerSec * dt);
      if (this._runTime < PLAYER.earlySpeedCapSec) {
        this.player.speed = Math.min(this.player.speed, PLAYER.earlySpeedCap);
      }
      this._previousZ = this.player.z;
      this.player.z += this.player.speed * dt;
      this.distance += this.player.speed * dt;
      this.score += this.player.speed * dt * SCORE.perMeter;

      this.player.update(dt);

      const box = this.player.getHitBox();
      box.previousZ = this._previousZ;
      if (this.obstacles.checkRamp(box, this.player.lane) && !this.player.jumping) {
        this.player.tryJump();
        this.audio.jump();
      }

      if (this.fizz.isRush) {
        const smashHit = this.obstacles.collide(box, this.player.jumping, this.player.sliding, {
          allowGrace: false,
          trackClears: false,
        });
        if (smashHit) {
          const pos = smashHit.mesh.position.clone();
          pos.y += smashHit.hit?.y ?? 0.8;
          this.obstacles.destroyObstacle(smashHit);
          this.fx.smashBurst(pos);
          this.audio.rushSmash();
          this._addScore(SCORE.smashBase);
        }
      }

      const poseDismiss = this.obstacles.checkTutorialPoseDismiss(
        this.player.sliding,
        this.player.jumping,
        this.player.z,
        this.player.speed,
      );
      if (poseDismiss) this._dismissTutorialCueOnInput(poseDismiss);
      if (this.player.justLanded) {
        this.audio.land();
        this.rig.landShake(0.041, 0.133);
        this.fx.landDust(this.player.group.position, stats.speedNorm);
      }

      this.world.update(this.player.z, dt);
      this.obstacles.update(dt, this.player.z, this.player.speed);

      this.collectibles.update(
        dt,
        this.player.z,
        this.player.x,
        this.player.y,
        this.player.speed,
        this.player.lane,
      );

      const hit =
        this.fizz.isRush || this.invulnerableT > 0
          ? null
          : this.obstacles.collide(box, this.player.jumping, this.player.sliding);
      if (hit) {
        this._resetCombo();
        this.fizz.onHit();
        this.health--;
        const tip =
          hit.hit.mode === "slide"
            ? "Slide under striped gates with ↓ or S. Start your slide just before the gate."
            : hit.hit.mode === "jump"
              ? "Jump over barriers with ↑, W, or Space. Aim to be in the air as you reach them."
              : "Trucks need a lane change. Use ← / → or A / D to find a clear path.";
        this.obstacles.destroyObstacle(hit);
        if (this.health <= 0) this._gameOver(false, tip);
        else {
          this.invulnerableT = PLAYER.invulnAfterHit;
          this.audio.crash();
          this.ui.flashHit(0.45);
          this.rig.deathShake(0.12, 0.22);
          this.ui.announce(
            `${this.health} ${this.health === 1 ? "life" : "lives"} left. Keep going!`,
          );
          this.fx.crashBurst(this.player.group.position.clone());
        }
      }
      this._applyMissionRewards(this.missions.update(dt, Boolean(hit)));
      const clears = this.obstacles.collectClears(
        box,
        Boolean(hit) || this.fizz.isRush || this.invulnerableT > 0,
      );
      for (const clear of clears) {
        this._addScore(SCORE.clearBase);
        this._applyMissionRewards(this.missions.bump(clear.action, 1));
        if (clear.closeCall) this._nearMiss(NEAR_MISS.scoreBonus);
      }

      if (this.state !== "playing") return;
      const got = this.collectibles.collect(box, this.player.lane);
      if (got.length) {
        const chainBonus = this.collectibles.chainBonus(got);
        if (chainBonus > 0) this._addScore(chainBonus);
      }
      for (const c of got) this._collectPickup(c);

      if (this.comboTimer > 0 && !this.fizz.isRush) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this._resetCombo();
      }
    } else if (gameover) {
      this.player.update(dt);
      this.world.update(this.player.z, dt);
    }

    const speedNorm = playing ? stats.speedNorm : 0.08;
    this.fx.update(dt, this.player, speedNorm, playing);
    this.rig.update(dt, this.player.group.position, playing ? stats.speedNorm : 0, this.player.y);

    this.ui.update(this._stats(), dt);
  }

  render() {
    if (this._contextLost) return;
    const gl = this.renderer.getContext();
    if (gl?.isContextLost?.()) {
      this._contextLost = true;
      console.warn("[Pepsiman] WebGL context is lost.");
      return;
    }
    this.spray.mesh.visible = this.state === "menu";
    this.spray.time.value = this.rig.reducedMotion ? 0 : this._elapsed;
    this.renderer.info.reset();
    if (this.world.reflection)
      this.world.reflection.active.value =
        this.state !== "menu" && !!this.world.daylight.sun.shadow.map;
    if (this.world.reflection?.active.value) {
      this.world.reflection.render(this.renderer, this.scene, this.camera);
    }
    const blur =
      this.rig.reducedMotion || this.state !== "playing"
        ? 0
        : 0.18 +
          (0.56 * (this.player.speed - PLAYER.runSpeedBase)) /
            (PLAYER.runSpeedMax - PLAYER.runSpeedBase) +
          (this.fizz.isRush ? 0.85 : 0);
    this.lens.render(
      this.renderer,
      this.scene,
      this.camera,
      this.state === "menu",
      blur,
      this.fizz.isRush,
    );
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    window.removeEventListener("resize", this._onResize);
    window.removeEventListener("keydown", this._onKey);
    window.removeEventListener("blur", this._onBlur);
    document.removeEventListener("visibilitychange", this._onVisibility);
    clearTimeout(this._resultTimer);
    this.audio.stopRushLoop();
    this.audio.ctx?.close().catch(() => {});
    this.obstacles.clearAllTutorialHints();
    this.ui.dispose();
    this.lens.dispose();
    this.world.dispose();
    disposeArt(this.scene, obstacleTemplates());
    this.input.detach();
    this.renderer.dispose();
  }
}
