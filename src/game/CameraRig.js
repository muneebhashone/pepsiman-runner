import * as THREE from "three";

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.shakeTime = 0;
    this.shakeAmp = 0;
    this.fovPunch = 0;
    this.steer = 0;
    this.reducedMotion = false;
    this._look = new THREE.Vector3();
  }
  snapTo(pos) {
    this.camera.position.set(0, 3.97, pos.z - 7.6);
    this.camera.fov = this.camera.aspect < 0.75 ? 67 : 55;
    this.camera.lookAt(0, 1.16, pos.z + 11);
    this.camera.updateProjectionMatrix();
    this.shakeTime = 0;
    this.fovPunch = this.steer = 0;
  }
  update(dt, pos, speedNorm, playerY = 0) {
    const c = this.camera,
      blend = 1 - Math.exp(-dt * 10);
    c.position.x = THREE.MathUtils.lerp(
      c.position.x,
      pos.x * (c.aspect < 0.75 ? 0.62 : 0.13),
      blend,
    );
    c.position.y = THREE.MathUtils.lerp(c.position.y, 3.97 + playerY * 0.15, blend);
    c.position.z = pos.z - 7.6 - speedNorm * 0.5;
    this._look.set(pos.x * (c.aspect < 0.75 ? 0.28 : 0.035), 1.16 + playerY * 0.1, pos.z + 11);
    c.lookAt(this._look);
    this.steer = THREE.MathUtils.damp(this.steer, 0, 10, dt);
    if (!this.reducedMotion) c.rotateZ(this.steer * 0.014);
    if (this.shakeTime > 0 && !this.reducedMotion) {
      this.shakeTime -= dt;
      const a = this.shakeAmp * Math.max(0, this.shakeTime / 0.3);
      c.position.x += Math.sin(this.shakeTime * 97) * a;
      c.position.y += Math.cos(this.shakeTime * 71) * a * 0.5;
    }
    this.fovPunch = Math.max(0, this.fovPunch - dt * 12);
    const target =
      (c.aspect < 0.75 ? 67 : 55) + (this.reducedMotion ? 0 : speedNorm * 4 + this.fovPunch);
    c.fov = THREE.MathUtils.lerp(c.fov, target, blend);
    c.updateProjectionMatrix();
  }
  menu(time) {
    const c = this.camera;
    const portrait = c.aspect <= 1;
    const breathe = this.reducedMotion ? 0 : Math.sin(time * 0.48);
    c.position.set(0.35 + breathe * 0.024, 1.25, -2.73 + breathe * 0.035);
    c.lookAt(0, 1.25, 0);
    const narrow = Math.max(1, 1.61 / c.aspect);
    const compact = window.innerHeight <= 560;
    c.fov = portrait
      ? Math.max(52, Math.min(86, 30 / c.aspect))
      : THREE.MathUtils.radToDeg(
          2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(compact ? 20 : 18.5)) * narrow),
        );
    c.updateProjectionMatrix();
    // Move the optical centre without turning the subject away from the lens.
    c.projectionMatrix.elements[8] = portrait
      ? -0.03
      : -THREE.MathUtils.clamp(0.445 - (c.aspect - 1.82) * 0.23, 0.23, 0.445);
    c.projectionMatrix.elements[9] = portrait ? -0.32 : compact ? 0.102 : 0;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  landShake(strength = 0.04, duration = 0.12) {
    this.shakeAmp = strength;
    this.shakeTime = duration;
  }
  deathShake(strength, duration) {
    this.landShake(Math.min(0.19, strength), duration);
  }
  punchFov(amount = 1) {
    this.fovPunch = Math.max(this.fovPunch, amount);
  }
  notifyLaneSwitch(direction) {
    this.steer = direction;
  }
}
