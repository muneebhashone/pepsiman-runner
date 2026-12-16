import * as THREE from "three";
import { canvasTexture } from "./Art.js";
import { buildObstacle } from "./ObstacleArt.js";
import { ChallengeDirector, patternGap } from "./Difficulty.js";
import { COLORS, LANES, SPAWN, WORLD, PLAYER } from "./constants.js";

const WARMUP_TYPES = ["rail", "sign"];
const BLOCK_TYPES = ["truck", "pepsiWide", "mover"];
const POOL_SIZE = 48;
const white = new THREE.Color(0xffffff);

function actionMode(type) {
  if (type === "rail") return "slide";
  if (type === "ramp") return "ramp";
  if (BLOCK_TYPES.includes(type)) return "block";
  return "jump";
}

function speedNorm(speed) {
  return Math.min(1, (speed - PLAYER.runSpeedBase) / (PLAYER.runSpeedMax - PLAYER.runSpeedBase));
}

const TUTORIAL_LANE = 1;

// Pair each colour with a shape. Up and down chevrons cue a jump or slide.
// A cross identifies a closed lane without relying on colour alone.
function telegraphColorsFor(type) {
  if (type === "rail") return { core: 0xffa20d, glow: 0xff7600 };
  if (BLOCK_TYPES.includes(type)) return { core: 0xff2033, glow: 0xe81c38 };
  return { core: 0x008bee, glow: 0x1cdeff };
}

function laneMarker(glow) {
  return canvasTexture(128, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    const stops = glow
      ? [
          [0, 0],
          [0.1, 0.6],
          [0.28, 0.12],
          [0.5, 0.08],
        ]
      : [
          [0, 0],
          [0.027, 1],
          [0.059, 1],
          [0.063, 0.45],
          [0.34, 0.18],
          [0.5, 0.14],
        ];
    for (const [x, a] of stops) {
      for (const stop of [x, 1 - x]) grad.addColorStop(stop, `rgba(255,255,255,${a})`);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const fade = ctx.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, "#fff0");
    fade.addColorStop(0.25, "#ffff");
    fade.addColorStop(0.94, "#ffff");
    fade.addColorStop(1, "#fff0");
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
  });
}

function contactMap() {
  return canvasTexture(64, 64, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "#050c15ff");
    gradient.addColorStop(0.42, "#050c15bc");
    gradient.addColorStop(1, "#050c1500");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  });
}

function makeTelegraphMat(color, opacity = 0) {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
  });
  return mat;
}

function makeTelegraphGlowMat(color, opacity = 0) {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  return mat;
}

function layFlatOnRoad(mesh) {
  mesh.rotation.set(-Math.PI / 2, 0, 0);
}

function chevronGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.38, 0);
  shape.lineTo(0, 0.5);
  shape.lineTo(0.38, 0);
  shape.lineTo(0.2, 0);
  shape.lineTo(0, 0.24);
  shape.lineTo(-0.2, 0);
  shape.lineTo(-0.38, 0);
  return new THREE.ShapeGeometry(shape);
}

function crossGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.31, 0.12);
  for (const [x, y] of [
    [-0.19, 0],
    [0, 0.16],
    [0.19, 0],
    [0.31, 0.12],
    [0.11, 0.26],
    [0.31, 0.4],
    [0.19, 0.52],
    [0, 0.36],
    [-0.19, 0.52],
    [-0.31, 0.4],
    [-0.11, 0.26],
  ]) {
    shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

export class Obstacles {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.pool = [];
    this.telPool = [];
    this.telOuterPool = [];
    this.shadowPool = [];
    this.chevronPool = [];
    this.nextZ = SPAWN.runwayZ;
    this.patternsSpawned = 0;
    this.spawnHistory = [];
    this._pulseT = 0;
    this._rng = Math.random;
    this.director = new ChallengeDirector();
    this._hintSlideShown = false;
    this._hintJumpShown = false;
    this._getReadyRailShown = false;
    this._getReadySignShown = false;
    this._spawnedFirstTutorialRail = false;
    this._spawnedFirstTutorialSign = false;
    this._railHintState = "idle";
    this._signHintState = "idle";
    this._railReadyStartMs = 0;
    this._signReadyStartMs = 0;
    this._railVerbStartMs = 0;
    this._signVerbStartMs = 0;
    this._railVerbFading = false;
    this._signVerbFading = false;
    this._graceSlideUsed = false;
    this._graceJumpUsed = false;
    this._pendingGraceRetry = null;
    this._graceRetryTimer = null;
    this._lastPlayerZ = 0;
    this._lastSpeed = 0;
    this._wasInWarmup = true;
    this._onTutorialHint = null;
    this._onTutorialGrace = null;
    this._cueGate = null;

    this._line = laneMarker(false);
    this._glow = laneMarker(true);
    this._geo = {
      tel: new THREE.PlaneGeometry(SPAWN.telegraphStripWidth, SPAWN.telegraphStripLength),
      telOuter: new THREE.PlaneGeometry(
        SPAWN.telegraphStripWidth * 1.18,
        SPAWN.telegraphStripLength * 1.12,
      ),
      shadow: new THREE.PlaneGeometry(1, 1),
      chevron: chevronGeometry(),
      closed: crossGeometry(),
    };
    this._mats = {
      shadow: new THREE.MeshBasicMaterial({
        map: contactMap(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    };

    for (let i = 0; i < POOL_SIZE; i++) {
      const mesh = new THREE.Group();
      mesh.visible = false;
      this.scene.add(mesh);
      this.pool.push(mesh);

      const tel = new THREE.Mesh(this._geo.tel, makeTelegraphMat(COLORS.pepsiRed));
      layFlatOnRoad(tel);
      tel.visible = false;
      tel.frustumCulled = false;
      tel.renderOrder = 48;
      this.scene.add(tel);
      this.telPool.push(tel);

      const telOuter = new THREE.Mesh(
        this._geo.telOuter,
        makeTelegraphGlowMat(COLORS.telegraphGlow),
      );
      layFlatOnRoad(telOuter);
      telOuter.visible = false;
      telOuter.frustumCulled = false;
      telOuter.renderOrder = 47;
      this.scene.add(telOuter);
      this.telOuterPool.push(telOuter);

      const sh = new THREE.Mesh(this._geo.shadow, this._mats.shadow.clone());
      layFlatOnRoad(sh);
      sh.layers.set(1);
      sh.visible = false;
      sh.frustumCulled = false;
      this.scene.add(sh);
      this.shadowPool.push(sh);
    }

    const chevCount = POOL_SIZE * SPAWN.telegraphChevronCount;
    for (let i = 0; i < chevCount; i++) {
      const chev = new THREE.Mesh(this._geo.chevron, makeTelegraphMat(COLORS.pepsiRed));
      layFlatOnRoad(chev);
      chev.visible = false;
      chev.frustumCulled = false;
      chev.renderOrder = 49;
      this.scene.add(chev);
      this.chevronPool.push(chev);
    }
  }

  setTutorialHintCallback(fn) {
    this._onTutorialHint = fn;
  }

  setTutorialGraceCallback(fn) {
    this._onTutorialGrace = fn;
  }

  setTutorialCueGate(gate) {
    this._cueGate = gate;
  }

  /** Advance per-kind state when the UI cue queue finishes a beat. */
  onTutorialCueComplete(action, kind) {
    const isRail = kind === "rail";
    const stateKey = isRail ? "_railHintState" : "_signHintState";
    const fadeKey = isRail ? "_railVerbFading" : "_signVerbFading";

    if (action === "ready" && this[stateKey] === "ready") {
      this._enterTutorialVerb(isRail);
      if (isRail) this._hintSlideShown = true;
      else this._hintJumpShown = true;
      return;
    }
    if (action === "again" && this[stateKey] === "retryBeat") {
      this._enterTutorialVerb(isRail);
      return;
    }
    if (action === "slide" && isRail && this[stateKey] === "verb") {
      this[stateKey] = "done";
      this[fadeKey] = false;
      return;
    }
    if (action === "jump" && !isRail && this[stateKey] === "verb") {
      this[stateKey] = "done";
      this[fadeKey] = false;
    }
  }

  _emitTutorialHint(action, kind) {
    if (action != null && action !== "fade") {
      const isRail = kind === "rail";
      const isSign = kind === "sign";
      if (action === "slide" || (action === "ready" && isRail)) {
        if (this._railHintState === "done") return;
      }
      if (action === "jump" || (action === "ready" && isSign)) {
        if (this._signHintState === "done") return;
      }
      if (action === "again") {
        const forRail = isRail && this._railHintState === "retryBeat";
        const forSign = isSign && this._signHintState === "retryBeat";
        if (!forRail && !forSign) return;
      }
    }
    this._onTutorialHint?.(action, kind);
  }

  /** Re-flash verb hint after tutorial grace (bypasses one-shot shown guard). */
  _scheduleGraceRetry(kind) {
    const isRail = kind === "rail";
    const stateKey = isRail ? "_railHintState" : "_signHintState";
    const readyMsKey = isRail ? "_railReadyStartMs" : "_signReadyStartMs";
    const fadeKey = isRail ? "_railVerbFading" : "_signVerbFading";

    this[stateKey] = "retryBeat";
    this[readyMsKey] = performance.now();
    this[fadeKey] = false;
    this._emitTutorialHint("again", kind);
  }

  /** Let the current cue finish before showing AGAIN. */
  _queueGraceRetry(kind) {
    clearTimeout(this._graceRetryTimer);
    this._pendingGraceRetry = kind;
    if (this._cueGate?.isBusy?.()) {
      this._cueGate.whenIdle(() => this._flushGraceRetry());
      return;
    }
    this._flushGraceRetry();
  }

  _flushGraceRetry() {
    const kind = this._pendingGraceRetry;
    this._pendingGraceRetry = null;
    this._graceRetryTimer = null;
    if (!kind) return;
    this._scheduleGraceRetry(kind);
  }

  _firstTutorialTtc(isRail) {
    const playerZ = this._lastPlayerZ;
    const speed = this._lastSpeed;
    if (playerZ == null || speed <= 0.1) return null;
    for (const it of this.items) {
      if (!it.alive) continue;
      if (isRail ? it.isFirstTutorialRail : it.isFirstTutorialSign) {
        const dist = it.z - playerZ;
        if (dist > 0) return dist / speed;
        return 0;
      }
    }
    return null;
  }

  _markTutorialDone(isRail) {
    const stateKey = isRail ? "_railHintState" : "_signHintState";
    const fadeKey = isRail ? "_railVerbFading" : "_signVerbFading";
    this[stateKey] = "done";
    this[fadeKey] = false;
    return true;
  }

  /** True when correct input should dismiss the on-screen tutorial cue. */
  canDismissTutorialOnInput(kind) {
    const isRail = kind === "slide";
    const stateKey = isRail ? "_railHintState" : "_signHintState";
    const state = this[stateKey];
    return state === "verb" || state === "ready" || state === "retryBeat";
  }

  markTutorialDismissed(kind) {
    const isRail = kind === "slide";
    return this._markTutorialDone(isRail);
  }

  /** Dismiss when correct input or pose during any active first-tutorial window. */
  _tryDismissTutorial(kind) {
    const isRail = kind === "slide";
    const stateKey = isRail ? "_railHintState" : "_signHintState";
    const state = this[stateKey];
    if (state === "verb") return this._markTutorialDone(isRail);
    return false;
  }

  /** Timed GET READY → verb sequence for first tutorial rail/sign. */
  _updateFirstTutorialHint(kind, ttc) {
    const isRail = kind === "rail";
    const stateKey = isRail ? "_railHintState" : "_signHintState";
    const readyMsKey = isRail ? "_railReadyStartMs" : "_signReadyStartMs";
    let state = this[stateKey];

    if (state === "done") return;

    if (state === "idle") {
      if (ttc > this._tutorialHintStartTtc()) return;
      this[stateKey] = "ready";
      this[readyMsKey] = performance.now();
      if (isRail) this._getReadyRailShown = true;
      else this._getReadySignShown = true;
      this._emitTutorialHint("ready", kind);
      return;
    }

    // ready / retryBeat / verb lifecycles are driven by the UI cue queue callbacks.
  }

  _enterTutorialVerb(isRail) {
    const stateKey = isRail ? "_railHintState" : "_signHintState";
    const verbMsKey = isRail ? "_railVerbStartMs" : "_signVerbStartMs";
    const fadeKey = isRail ? "_railVerbFading" : "_signVerbFading";
    const kind = isRail ? "rail" : "sign";
    this[stateKey] = "verb";
    this[verbMsKey] = performance.now();
    this[fadeKey] = false;
    this._emitTutorialHint(isRail ? "slide" : "jump", kind);
  }

  /** Dismiss on consumed input — only correct verb while its beat is active. */
  onTutorialInputConsumed(kind) {
    return this.canDismissTutorialOnInput(kind);
  }

  onTutorialCorrectAction(kind) {
    this._tryDismissTutorial(kind);
  }

  /** Dismiss if player is already in the correct pose when verb appears. */
  checkTutorialPoseDismiss(sliding, jumping, playerZ, speed) {
    this._lastPlayerZ = playerZ;
    this._lastSpeed = speed;
    if (sliding && this._railHintState === "verb") return "slide";
    if (jumping && this._signHintState === "verb") return "jump";
    return null;
  }

  _tutorialHintStartTtc() {
    return SPAWN.tutorialHintReadyStartSec + 0.35;
  }

  _minTutorialSpawnZ(playerZ, speed) {
    return playerZ + speed * SPAWN.tutorialHintMinSpawnTtcSec;
  }

  _jumpClearY(item) {
    return item.hit.y + item.hit.h * 0.5 - 0.18;
  }

  _countActiveBlockers(playerZ, range = 90) {
    let n = 0;
    for (const it of this.items) {
      if (!it.alive) continue;
      if (it.z > playerZ - 8 && it.z < playerZ + range) n++;
    }
    return n;
  }

  _inWarmup(playerZ) {
    return playerZ < SPAWN.runwayZ || playerZ < SPAWN.obstacleWarmupZ;
  }

  /** Keep the two lessons; recycle the unused tutorial preview. */
  _recycleWarmupBand(playerZ) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.isFirstTutorialRail || it.isFirstTutorialSign || it.z <= playerZ) continue;
      this._release(it);
      this.items.splice(i, 1);
    }
  }

  _recordSpawn(z, type) {
    this.spawnHistory.push({ z, type, mode: actionMode(type) });
    while (this.spawnHistory.length > SPAWN.varietyHistorySize) {
      this.spawnHistory.shift();
    }
  }

  /** Lanes without an obstacle near z (for collectible placement). */
  openLanesNear(z, tolerance = 5) {
    const blocked = new Set();
    for (const it of this.items) {
      if (!it.alive) continue;
      if (Math.abs(it.z - z) < tolerance) blocked.add(it.lane);
    }
    const open = [];
    for (let i = 0; i < LANES.length; i++) {
      if (!blocked.has(i)) open.push(i);
    }
    return open;
  }

  _ensureTelMesh(pool, geo, color, renderOrder, glow = false) {
    let mesh = pool.pop();
    if (!mesh) {
      mesh = new THREE.Mesh(geo, glow ? makeTelegraphGlowMat(color) : makeTelegraphMat(color));
      layFlatOnRoad(mesh);
      mesh.frustumCulled = false;
      mesh.renderOrder = renderOrder;
      this.scene.add(mesh);
    }
    mesh.material.map = glow ? this._glow : this._line;
    mesh.layers.set(1);
    layFlatOnRoad(mesh);
    return mesh;
  }

  _ensureChevron(coreColor) {
    let chev = this.chevronPool.pop();
    if (!chev) {
      chev = new THREE.Mesh(this._geo.chevron, makeTelegraphMat(coreColor));
      layFlatOnRoad(chev);
      chev.frustumCulled = false;
      chev.renderOrder = 49;
      this.scene.add(chev);
    }
    chev.layers.set(1);
    layFlatOnRoad(chev);
    return chev;
  }

  _ensureItemTelegraphs(it) {
    const colors = it.telColors ?? telegraphColorsFor(it.type);
    it.telColors = colors;
    const laneX = LANES[it.lane];

    if (!it.tel) {
      it.tel = this._ensureTelMesh(this.telPool, this._geo.tel, colors.core, 48, false);
      it.tel.visible = false;
      this._applyTelColors(it.tel, colors);
    }
    if (!it.telOuter) {
      it.telOuter = this._ensureTelMesh(
        this.telOuterPool,
        this._geo.telOuter,
        colors.glow,
        47,
        true,
      );
      it.telOuter.visible = false;
      this._applyTelOuterColors(it.telOuter, colors);
    }
    if (!it.chevrons?.length) {
      it.chevrons = [];
      for (let ci = 0; ci < SPAWN.telegraphChevronCount; ci++) {
        const chev = this._ensureChevron(colors.core);
        chev.visible = false;
        chev.position.set(laneX, 0.09, it.z);
        this._applyTelColors(chev, colors);
        it.chevrons.push(chev);
      }
    }
  }

  _ensureMoverDestTelegraphs(it) {
    if (it.type !== "mover") return;
    const colors = it.telColors ?? telegraphColorsFor(it.type);
    const endLane = it.moverEndLane ?? it.lane;
    const destX = LANES[endLane];

    if (!it.destTel) {
      it.destTel = this._ensureTelMesh(this.telPool, this._geo.tel, colors.core, 48, false);
      it.destTel.visible = false;
      this._applyTelColors(it.destTel, colors);
    }
    if (!it.destTelOuter) {
      it.destTelOuter = this._ensureTelMesh(
        this.telOuterPool,
        this._geo.telOuter,
        colors.glow,
        47,
        true,
      );
      it.destTelOuter.visible = false;
      this._applyTelOuterColors(it.destTelOuter, colors);
    }
    if (!it.destChevrons?.length) {
      it.destChevrons = [];
      for (let ci = 0; ci < SPAWN.telegraphChevronCount; ci++) {
        const chev = this._ensureChevron(colors.core);
        chev.visible = false;
        chev.position.set(destX, 0.09, it.z);
        this._applyTelColors(chev, colors);
        it.destChevrons.push(chev);
      }
    }
  }

  _layoutTelegraphStrip(
    it,
    laneX,
    tel,
    telOuter,
    chevrons,
    dist,
    showStrip,
    alpha,
    colors,
    pulse,
    rampDist,
    minAlpha,
    stripLen,
    gap,
  ) {
    const stripEndZ = it.z - gap;
    const stripStartZ = stripEndZ - stripLen;
    const stripCenterZ = stripStartZ + stripLen * 0.5;

    layFlatOnRoad(tel);
    tel.visible = showStrip && alpha > 0.02;
    tel.material.opacity = alpha;
    tel.material.color.setHex(colors.core);
    tel.position.set(laneX, 0.024, stripCenterZ);
    tel.scale.set(1, 1, 1);

    layFlatOnRoad(telOuter);
    telOuter.visible = showStrip && alpha > 0.02;
    telOuter.material.opacity = showStrip ? Math.min(1, alpha * 0.32 * pulse) : 0;
    telOuter.material.color.setHex(colors.glow);
    telOuter.position.set(laneX, 0.018, stripCenterZ);
    telOuter.scale.set(1.02, 1.02, 1);

    for (let ci = 0; ci < chevrons.length; ci++) {
      const chev = chevrons[ci];
      chev.geometry = BLOCK_TYPES.includes(it.type) ? this._geo.closed : this._geo.chevron;
      layFlatOnRoad(chev);
      const t = (ci + 0.5) / chevrons.length;
      const chevZ = stripStartZ + stripLen * t;
      const chevDist = it.z - chevZ;
      const chevRamp = chevDist <= rampDist ? 1 - chevDist / rampDist : 0;
      const chevPulse = 0.75 + Math.sin(this._pulseT * 13 + ci * 0.85) * 0.25;
      const chevVisible = showStrip && chevZ >= stripStartZ && chevZ <= stripEndZ;
      chev.visible = chevVisible && alpha > 0.02;
      chev.material.opacity = chevVisible
        ? Math.min(1, (minAlpha + (1 - minAlpha) * chevRamp ** 0.5) * chevPulse)
        : 0;
      chev.material.color.setHex(colors.core).lerp(white, 0.31).multiplyScalar(2.2);
      chev.position.set(laneX, 0.034, chevZ);
      if (it.type !== "rail") chev.rotation.z = Math.PI;
      const s = 0.85 + Math.max(0, chevRamp) * 0.45;
      chev.scale.set(s, s, 1);
    }
  }

  _releaseMoverDestTelegraphs(item) {
    if (item.destTel) {
      item.destTel.visible = false;
      item.destTel.scale.set(1, 1, 1);
      this.telPool.push(item.destTel);
      item.destTel = null;
    }
    if (item.destTelOuter) {
      item.destTelOuter.visible = false;
      item.destTelOuter.scale.set(1, 1, 1);
      this.telOuterPool.push(item.destTelOuter);
      item.destTelOuter = null;
    }
    if (item.destChevrons) {
      for (const chev of item.destChevrons) {
        chev.visible = false;
        chev.scale.set(1, 1, 1);
        this.chevronPool.push(chev);
      }
      item.destChevrons = [];
    }
  }

  _applyTelColors(mesh, colors) {
    mesh.material.color.setHex(colors.core);
    mesh.material.opacity = 0;
  }

  _applyTelOuterColors(mesh, colors) {
    mesh.material.color.setHex(colors.glow);
    mesh.material.opacity = 0;
  }

  _buildMesh(type) {
    return buildObstacle(type);
  }

  _acquire(type, lane, z) {
    try {
      let mesh = this.pool.pop();
      if (!mesh) {
        mesh = this._buildMesh(type);
        this.scene.add(mesh);
      } else {
        mesh.clear();
        const built = this._buildMesh(type);
        [...built.children].forEach((c) => mesh.add(c));
        mesh.userData = built.userData;
      }

      const colors = telegraphColorsFor(type);

      const tel = this._ensureTelMesh(this.telPool, this._geo.tel, colors.core, 48, false);
      tel.visible = false;
      layFlatOnRoad(tel);
      tel.position.set(LANES[lane], 0.08, z);
      tel.scale.set(1, 1, 1);
      this._applyTelColors(tel, colors);

      const telOuter = this._ensureTelMesh(
        this.telOuterPool,
        this._geo.telOuter,
        colors.glow,
        47,
        true,
      );
      telOuter.visible = false;
      layFlatOnRoad(telOuter);
      telOuter.position.set(LANES[lane], 0.07, z);
      telOuter.scale.set(1, 1, 1);
      this._applyTelOuterColors(telOuter, colors);

      const shadow = this.shadowPool.pop();
      if (shadow) {
        // A soft, stationary contact patch grounds the wheels, including when
        // the vehicle is inside the shadow of a building.
        const { w, d, mode } = mesh.userData.hit;
        shadow.visible = true;
        shadow.layers.set(1);
        shadow.material.opacity = mode === "slide" ? 0.22 : 0.76;
        shadow.position.set(LANES[lane], 0.013, z);
        shadow.scale.set(w * 1.67, d * 1.12 + 0.95, 1);
      }

      const chevrons = [];
      for (let ci = 0; ci < SPAWN.telegraphChevronCount; ci++) {
        const chev = this._ensureChevron(colors.core);
        chev.visible = false;
        layFlatOnRoad(chev);
        chev.position.set(LANES[lane], 0.09, z);
        chev.scale.set(1, 1, 1);
        this._applyTelColors(chev, colors);
        chevrons.push(chev);
      }

      mesh.position.set(LANES[lane], 0, z);
      mesh.visible = true;
      const hit = mesh.userData.hit;

      const item = {
        type,
        lane,
        z,
        mesh,
        hit,
        alive: true,
        collisionDisabled: false,
        tel,
        telOuter,
        shadow,
        chevrons,
        telColors: colors,
        moverPhase: type === "mover" ? 0 : 0,
        moverStartLane: type === "mover" ? lane : undefined,
        moverEndLane: undefined,
        moverLane: lane,
      };
      this.items.push(item);
      return item;
    } catch (e) {
      console.error("_acquire failed", type, lane, z, e);
      return null;
    }
  }

  _release(item) {
    item.alive = false;
    item.mesh.visible = false;
    this.pool.push(item.mesh);
    if (item.tel) {
      item.tel.visible = false;
      item.tel.scale.set(1, 1, 1);
      this.telPool.push(item.tel);
      item.tel = null;
    }
    if (item.telOuter) {
      item.telOuter.visible = false;
      item.telOuter.scale.set(1, 1, 1);
      this.telOuterPool.push(item.telOuter);
      item.telOuter = null;
    }
    if (item.shadow) {
      item.shadow.visible = false;
      item.shadow.scale.set(1, 1, 1);
      this.shadowPool.push(item.shadow);
      item.shadow = null;
    }
    if (item.chevrons) {
      for (const chev of item.chevrons) {
        chev.visible = false;
        chev.scale.set(1, 1, 1);
        this.chevronPool.push(chev);
      }
      item.chevrons = [];
    }
    this._releaseMoverDestTelegraphs(item);
  }

  _spawnPattern(z, playerZ, speed) {
    if (!this._inWarmup(playerZ)) {
      const row = this.director.next(speed, this._rng);
      for (const hazard of row.hazards) {
        const placed = this._acquire(hazard.type, hazard.lane, z);
        if (!placed) continue;
        if (hazard.type === "mover") {
          placed.moverStartLane = hazard.lane;
          placed.moverEndLane = hazard.endLane;
        }
        this._recordSpawn(z, hazard.type);
      }
      this.patternsSpawned++;
      return z;
    }

    const type = WARMUP_TYPES[this.patternsSpawned % WARMUP_TYPES.length];
    const spawnZ = Math.max(z, this._minTutorialSpawnZ(playerZ, speed));
    const placed = this._acquire(type, TUTORIAL_LANE, spawnZ);
    if (placed) {
      if (type === "rail" && !this._spawnedFirstTutorialRail) {
        placed.isFirstTutorialRail = true;
        this._spawnedFirstTutorialRail = true;
      } else if (type === "sign" && !this._spawnedFirstTutorialSign) {
        placed.isFirstTutorialSign = true;
        this._spawnedFirstTutorialSign = true;
      }
      this._recordSpawn(spawnZ, type);
    }
    this.patternsSpawned++;
    return spawnZ;
  }

  _gapForSpeed(speed, playerZ) {
    if (this._inWarmup(playerZ)) {
      return (
        SPAWN.obstacleWarmupGapMin +
        this._rng() * (SPAWN.obstacleWarmupGapMax - SPAWN.obstacleWarmupGapMin)
      );
    }
    return patternGap(speed, this._rng);
  }

  _minAhead(speed) {
    const diff = speedNorm(speed);
    const leadDist = speed * SPAWN.telegraphLead;
    const reaction = SPAWN.telegraphReactionMargin + diff * 6;
    return Math.max(SPAWN.minSpawnAhead + diff * 12, leadDist + reaction);
  }

  /** Preview upcoming decisions independently of the scenery pool. */
  _spawnHorizon(speed) {
    const diff = speedNorm(speed);
    const segmentLead = WORLD.segmentLength * SPAWN.patternLookahead;
    return THREE.MathUtils.clamp(
      segmentLead + diff * 8,
      SPAWN.obstacleSpawnAheadMin,
      SPAWN.obstacleSpawnAheadMax,
    );
  }

  /** Warning distance before the first challenge row. */
  _spawnAheadLead(speed) {
    const diff = speedNorm(speed);
    return THREE.MathUtils.clamp(
      SPAWN.obstacleSpawnAheadMin + diff * 10,
      SPAWN.obstacleSpawnAheadMin,
      70,
    );
  }

  update(dt, playerZ, speed) {
    this._lastPlayerZ = playerZ;
    this._lastSpeed = speed;
    this._pulseT += dt;
    const horizonDist = this._spawnHorizon(speed);
    const minAhead = this._minAhead(speed);
    const runwayZ = SPAWN.runwayZ;
    const inWarmup = this._inWarmup(playerZ);

    // Start challenge rows after the two teaching obstacles.
    if (this._wasInWarmup && !inWarmup) {
      this._recycleWarmupBand(playerZ);
      this.nextZ = playerZ + this._spawnAheadLead(speed);
    }
    this._wasInWarmup = inWarmup;

    // Pre-seed the teaching runway, then maintain a readable preview distance.
    this.nextZ = Math.max(
      this.nextZ,
      playerZ < runwayZ - 5 ? runwayZ : Math.max(runwayZ, playerZ + minAhead),
    );

    // Fill only the contact-time horizon (~80–140m), not the full world pool (~360m).
    while (this.nextZ < playerZ + horizonDist) {
      if (this._countActiveBlockers(playerZ) >= SPAWN.maxConcurrentBlockers) {
        break;
      }
      if (this.nextZ < runwayZ) {
        this.nextZ = runwayZ;
        if (this.nextZ >= playerZ + horizonDist) break;
      }
      try {
        const placedZ = this._spawnPattern(this.nextZ, playerZ, speed);
        this.nextZ = placedZ + this._gapForSpeed(speed, playerZ);
      } catch (e) {
        console.error(e);
        this.nextZ += 20;
      }
    }

    // Safety: if somehow empty past runway, force visible blockers ahead
    if (playerZ > runwayZ + 10 && this.items.filter((i) => i.alive).length === 0) {
      try {
        this._acquire("barrier", 1, playerZ + 25);
        this._acquire("rail", 0, playerZ + 40);
        this._acquire("sign", 2, playerZ + 55);
        this.nextZ = Math.max(this.nextZ, playerZ + 75);
      } catch (e) {
        console.error(e);
      }
    }

    const leadDist = speed * SPAWN.telegraphLead;
    const gap = SPAWN.telegraphObstacleGap;
    const minAlpha = SPAWN.telegraphMinAlpha;
    const rampDist = speed * SPAWN.telegraphRampSec;
    const pulse = 0.82 + Math.sin(this._pulseT * 11) * 0.18;
    const blink = 0.9 + Math.sin(this._pulseT * 14) * 0.1;
    const stripLen = SPAWN.telegraphStripLength;

    for (const it of this.items) {
      if (!it.alive) continue;
      this._ensureItemTelegraphs(it);

      const dist = it.z - playerZ;
      const inWarn = dist > 0 && dist <= leadDist + 2;
      let laneX = LANES[it.lane];
      const colors = it.telColors;

      // Lane-sweeping truck — telegraphed cross-lane hazard
      if (it.type === "mover") {
        it.moverPhase += dt * 0.92;
        const start = it.moverStartLane ?? it.lane;
        const end = it.moverEndLane ?? (start === 0 ? 2 : 0);
        const u = (Math.sin(it.moverPhase) + 1) * 0.5;
        const lx = THREE.MathUtils.lerp(LANES[start], LANES[end], u);
        it.mesh.position.set(lx, 0, it.z);
        laneX = lx;
        let nearest = 0;
        let best = Math.abs(LANES[0] - lx);
        for (let li = 1; li < LANES.length; li++) {
          const d = Math.abs(LANES[li] - lx);
          if (d < best) {
            best = d;
            nearest = li;
          }
        }
        it.lane = nearest;
      } else {
        it.mesh.position.set(laneX, 0, it.z);
      }

      if (it.type === "barrel") {
        it.mesh.children[0].rotation.x += dt * 7;
      }

      if (dist > 0 && speed > 0.1) {
        const ttc = dist / speed;
        if (it.isFirstTutorialRail) this._updateFirstTutorialHint("rail", ttc);
        if (it.isFirstTutorialSign) this._updateFirstTutorialHint("sign", ttc);
      } else {
        if (
          it.isFirstTutorialRail &&
          this._railHintState !== "idle" &&
          this._railHintState !== "done"
        ) {
          this._updateFirstTutorialHint("rail", 0);
        }
        if (
          it.isFirstTutorialSign &&
          this._signHintState !== "idle" &&
          this._signHintState !== "done"
        ) {
          this._updateFirstTutorialHint("sign", 0);
        }
      }

      const showStrip = inWarn;

      let alpha = 0;
      if (showStrip) {
        if (dist <= rampDist) {
          const rampUrg = 1 - dist / rampDist;
          alpha = minAlpha + (1 - minAlpha) * rampUrg ** 0.65;
        } else {
          alpha = minAlpha;
        }
        alpha = Math.min(1, alpha * blink);
      }

      this._layoutTelegraphStrip(
        it,
        laneX,
        it.tel,
        it.telOuter,
        it.chevrons,
        dist,
        showStrip,
        alpha,
        colors,
        pulse,
        rampDist,
        minAlpha,
        stripLen,
        gap,
      );

      if (it.shadow) it.shadow.position.set(laneX, 0.013, it.z);

      if (it.type === "mover") {
        const start = it.moverStartLane ?? it.lane;
        const end = it.moverEndLane ?? (start === 0 ? 2 : 0);
        if (start !== end) {
          this._ensureMoverDestTelegraphs(it);
          const destLeadDist = THREE.MathUtils.clamp(
            speed * SPAWN.moverDestTelegraphLeadSec,
            SPAWN.moverDestTelegraphMinDist,
            SPAWN.moverDestTelegraphMaxDist,
          );
          const showDestStrip = dist > 0 && dist <= destLeadDist;
          let destAlpha = 0;
          if (showDestStrip) {
            const nearDist = Math.min(rampDist, destLeadDist * 0.28);
            if (dist <= nearDist) {
              const rampUrg = nearDist > 0.01 ? 1 - dist / nearDist : 1;
              destAlpha = minAlpha + (1 - minAlpha) * rampUrg ** 0.65;
            } else {
              const span = destLeadDist - nearDist;
              const farU = span > 0.01 ? (destLeadDist - dist) / span : 1;
              destAlpha = minAlpha * (0.38 + 0.62 * farU);
            }
            destAlpha = Math.min(1, destAlpha * blink);
          }
          this._layoutTelegraphStrip(
            it,
            LANES[end],
            it.destTel,
            it.destTelOuter,
            it.destChevrons,
            dist,
            showDestStrip,
            destAlpha,
            colors,
            pulse,
            rampDist,
            minAlpha,
            stripLen,
            gap,
          );
        }
      }
    }

    while (this.items.length && this.items[0].z < playerZ - 14) {
      this._release(this.items.shift());
    }
  }

  checkRamp(playerBox, playerLane) {
    for (const it of this.items) {
      if (!it.alive || it.type !== "ramp") continue;
      const hx = it.mesh.position.x;
      const dx = Math.abs(playerBox.x - hx);
      const dz = Math.abs(playerBox.z - it.z);
      if (it.lane !== playerLane) continue;
      if (dx < 1.05 && dz < 1.6 && playerBox.z < it.z + 0.8) return true;
    }
    return false;
  }

  destroyObstacle(it) {
    if (!it?.alive) return;
    const idx = this.items.indexOf(it);
    this._release(it);
    if (idx >= 0) this.items.splice(idx, 1);
  }

  collide(playerBox, jumping, sliding, { allowGrace = true, trackClears = true } = {}) {
    const shrink = SPAWN.hitboxShrink;
    const pw = playerBox.w * shrink;
    const ph = playerBox.h * shrink;
    const pd = playerBox.d * shrink;
    const pyMin = playerBox.y - ph * 0.5;
    const pyMax = playerBox.y + ph * 0.5;

    for (const it of this.items) {
      if (!it.alive || it.collisionDisabled) continue;
      const hx = it.mesh.position.x;
      const hz = it.z;
      const hy = it.hit.y;
      const hw = it.hit.w * shrink;
      const hh = it.hit.h * shrink;
      const hd = it.hit.d * shrink;
      const dx = Math.abs(playerBox.x - hx);
      const sweptZ = THREE.MathUtils.clamp(hz, playerBox.previousZ ?? playerBox.z, playerBox.z);
      const dz = Math.abs(sweptZ - hz);
      if (dx >= (pw + hw) * 0.5 || dz >= (pd + hd) * 0.5) continue;

      if (it.hit.mode === "slide") {
        if (sliding) {
          if (trackClears) it.pendingClear = { action: "slides", closeCall: true };
          continue;
        }
        if (allowGrace && it.isFirstTutorialRail === true && !this._graceSlideUsed) {
          this._graceSlideUsed = true;
          it.collisionDisabled = true;
          this._queueGraceRetry("rail");
          this._onTutorialGrace?.("slide");
          continue;
        }
        return it;
      }

      if (it.hit.mode === "ramp") continue;

      if (it.hit.mode === "jump") {
        const clearY = this._jumpClearY(it);
        const feetY = playerBox.y - playerBox.h * 0.5;
        if (jumping && feetY >= clearY) {
          if (trackClears)
            it.pendingClear = {
              action: "jumps",
              closeCall: it.pendingClear?.closeCall || feetY < clearY + 0.4,
            };
          continue;
        }
        if (allowGrace && it.isFirstTutorialSign === true && !this._graceJumpUsed) {
          this._graceJumpUsed = true;
          it.collisionDisabled = true;
          this._queueGraceRetry("sign");
          this._onTutorialGrace?.("jump");
          continue;
        }
        return it;
      }

      const oyMin = hy - hh * 0.5;
      const oyMax = hy + hh * 0.5;
      if (pyMax > oyMin && pyMin < oyMax) return it;
    }
    return null;
  }

  /** Pay once, only after the player has completely passed a cleared hazard. */
  collectClears(playerBox, protectedRun = false) {
    const clears = [];
    for (const it of this.items) {
      if (!it.alive || it.clearChecked) continue;
      const rear = it.z + (it.hit.d + playerBox.d) * SPAWN.hitboxShrink * 0.5;
      if (playerBox.z <= rear) continue;
      it.clearChecked = true;
      if (!protectedRun && !it.collisionDisabled && it.pendingClear) {
        clears.push(it.pendingClear);
      }
      it.pendingClear = null;
    }
    return clears;
  }

  clearAllTutorialHints() {
    clearTimeout(this._graceRetryTimer);
    this._graceRetryTimer = null;
    this._pendingGraceRetry = null;
    this._railHintState = "idle";
    this._signHintState = "idle";
    this._railVerbFading = false;
    this._signVerbFading = false;
    this._onTutorialHint?.(null);
  }

  reset() {
    while (this.items.length) this._release(this.items.shift());
    this.nextZ = SPAWN.runwayZ;
    this.patternsSpawned = 0;
    this.spawnHistory = [];
    this._pulseT = 0;
    this._rng = Math.random;
    this.director = new ChallengeDirector();
    this._hintSlideShown = false;
    this._hintJumpShown = false;
    this._getReadyRailShown = false;
    this._getReadySignShown = false;
    this._spawnedFirstTutorialRail = false;
    this._spawnedFirstTutorialSign = false;
    this._railHintState = "idle";
    this._signHintState = "idle";
    this._railReadyStartMs = 0;
    this._signReadyStartMs = 0;
    this._railVerbStartMs = 0;
    this._signVerbStartMs = 0;
    this._railVerbFading = false;
    this._signVerbFading = false;
    this._graceSlideUsed = false;
    this._graceJumpUsed = false;
    this._pendingGraceRetry = null;
    clearTimeout(this._graceRetryTimer);
    this._graceRetryTimer = null;
    this._wasInWarmup = true;
    this._onTutorialHint?.(null);
  }
}
