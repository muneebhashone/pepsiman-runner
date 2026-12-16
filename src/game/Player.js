import * as THREE from "three";
import { PLAYER, LANES } from "./constants.js";
import { canvasTexture } from "./Art.js";
import { RunnerRig } from "./RunnerRig.js";

export class Player {
  constructor(scene, model, lighting) {
    this.group = new THREE.Group();
    this.rig = new RunnerRig(model, lighting);
    this.root = this.rig.root;
    this.group.add(this.root);
    scene.add(this.group);
    this.reset();
    const shadowMap = canvasTexture(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(16,32,48,.45)");
      g.addColorStop(1, "rgba(16,32,48,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.45),
      new THREE.MeshBasicMaterial({
        map: shadowMap,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.layers.set(1);
    scene.add(this.shadow);
  }
  tryLane(delta) {
    if (!this.alive) return false;
    const next = THREE.MathUtils.clamp(this.targetLane + delta, 0, 2);
    if (next === this.targetLane) return false;
    this.laneFromX = this.x;
    this.targetLane = next;
    this.laneToX = LANES[next];
    this.laneT = 0;
    this.lean = delta;
    return true;
  }
  canQueueLane() {
    return this.laneT > 0.62;
  }
  isLaneSwitching() {
    return this.laneT < 1;
  }
  getLaneProgress() {
    return this.laneT;
  }
  tryJump() {
    if (!this.alive || this.jumping) return false;
    this.sliding = false;
    this.jumping = true;
    this.jumpT = 0;
    return true;
  }
  trySlide() {
    if (!this.alive || this.sliding) return false;
    this.jumping = false;
    this.y = 0;
    this.sliding = true;
    this.slideT = 0;
    return true;
  }
  getHitBox() {
    const h = this.sliding ? 0.72 : 2.25;
    return { x: this.x, y: this.y + h / 2, z: this.z, w: 0.62, h, d: 0.64 };
  }
  setGhost(active) {
    this.ghost = active;
    this.rig.material.emissive.set(active ? 0x0077ff : 0x000000);
    this.rig.material.emissiveIntensity = active ? 0.65 : 0;
  }
  setProtection(seconds, reducedMotion) {
    if (this.ghost) return;
    const material = this.rig.material;
    // A fading highlight keeps the runner visible during recovery.
    material.emissive.setHex(0x86d9ff);
    const pulse = reducedMotion ? 0.19 : 0.22 + 0.12 * Math.sin(seconds * 14);
    material.emissiveIntensity = pulse * Math.min(1, seconds * 4);
  }
  update(dt, running = true) {
    this.justLanded = false;
    if (!this.alive) {
      this.deathT = Math.min(1, this.deathT + dt * 2.7);
      this.y = Math.max(0, this.y - 19 * this.deathT * dt);
      this.group.position.y = this.y;
      this.rig.pose(this, false);
      return;
    }
    if (this.laneT < 1) {
      this.laneT = Math.min(1, this.laneT + dt / PLAYER.laneSwitchDuration);
      const e = 1 - Math.pow(1 - this.laneT, 3);
      this.x = THREE.MathUtils.lerp(this.laneFromX, this.laneToX, e);
      if (this.laneT === 1) this.lane = this.targetLane;
    }
    this.lean = THREE.MathUtils.damp(this.lean, 0, 9, dt);
    if (this.jumping) {
      this.jumpT = Math.min(1, this.jumpT + dt / PLAYER.jumpDuration);
      this.y = Math.sin(this.jumpT * Math.PI) * PLAYER.jumpHeight;
      if (this.jumpT === 1) {
        this.jumping = false;
        this.y = 0;
        this.justLanded = true;
        this.landT = 0.18;
      }
    }
    if (this.sliding) {
      this.slideT += dt;
      if (this.slideT >= PLAYER.slideDuration) this.sliding = false;
    }
    this.landT = Math.max(0, this.landT - dt);
    this.runPhase += dt * (running ? 10.75 + this.speed * 0.127 : 1.45);
    const slide = this.sliding ? Math.min(1, (PLAYER.slideDuration - this.slideT) / 0.09) : 0;
    this.slidePose = THREE.MathUtils.damp(this.slidePose, slide, 34, dt);
    this.group.position.set(this.x, this.y, this.z);
    this.rig.pose(this, !running);
    if (this.shadow) {
      this.shadow.position.set(this.x, 0.035, this.z);
      this.shadow.scale.setScalar(1 - this.y * 0.12);
      this.shadow.material.opacity = this.jumping ? 0.55 : 1;
    }
  }
  reset() {
    this.lane = this.targetLane = 1;
    this.x = this.y = this.z = 0;
    this.speed = PLAYER.runSpeedBase;
    this.laneT = 1;
    this.laneToX = this.laneFromX = 0;
    this.jumping = this.sliding = false;
    this.jumpT =
      this.slideT =
      this.slidePose =
      this.runPhase =
      this.lean =
      this.landT =
      this.deathT =
        0;
    this.alive = true;
    this.setGhost(false);
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.root.scale.setScalar(1);
    this.group.position.set(0, 0, 0);
    this.group.rotation.set(0, 0, 0);
    this.root.visible = true;
  }
  kill() {
    this.alive = false;
    this.jumping = this.sliding = false;
    this.deathT = 0;
  }
}
