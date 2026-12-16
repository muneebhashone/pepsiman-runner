import * as THREE from "three";
import { seeded } from "./Art.js";

// One instanced draw for every short-lived effect. The CPU integrates the
// trajectories. The shader aligns each drop with its camera-space velocity.
const LIMIT = 112;
const DROP = 0,
  MIST = 1,
  RING = 2,
  STREAK = 3;
const COLORS = [0x00acff, 0xf4ffff, 0xff2536, 0x66eeff].map((n) => new THREE.Color(n));
const orange = new THREE.Color(0xffa132);
const dust = new THREE.Color(0xffddb5);
const shoe = new THREE.Vector3();

function emitter() {
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry());
  for (const name of ["origin", "motion", "hue"]) {
    const data = new THREE.InstancedBufferAttribute(new Float32Array(4 * LIMIT), 4);
    data.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, data);
  }
  geometry.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 origin;
      attribute vec4 motion;
      attribute vec4 hue;
      varying vec2 local;
      varying vec4 tint;
      varying float mode;
      void main() {
        local=position.xy*2.;
        mode=motion.w;
        tint=hue;
        vec4 center=modelViewMatrix*vec4(origin.xyz,1.);
        float size=origin.w;
        if(mode==2.){
          center.xyz+=mat3(modelViewMatrix)*vec3(position.x,0.,position.y)*size;
        } else if (mode==3.){
          center.xyz+=mat3(modelViewMatrix)*vec3(position.x*.032,0.,position.y*size);
        } else {
          vec2 v=(mat3(modelViewMatrix)*motion.xyz).xy;
          vec2 dir=v/max(length(v),.001);
          if(mode==0.) {
            vec2 crossSection=vec2(-dir.y,dir.x);
            center.xy+=position.x*dir*(size+min(.33,length(v)*.018))+position.y*crossSection*size;
          } else center.xy+=position.xy*size;
        }
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 local;
      varying vec4 tint;
      varying float mode;
      void main(){
        float r=length(local);
        float alpha;
        if(mode==0.) {
          alpha=exp(-4.6*r*r)+1.75*exp(-36.*r*r);
        } else if(mode==1.) {
          alpha=exp(-3.4*r*r);
        } else if(mode==2.) {
          float edge=abs(r-.79);
          alpha=.13*exp(-8.*edge)+.72*(1.-smoothstep(.0,.038+fwidth(r),edge));
        } else {
          alpha=(1.-abs(local.y))*(1.-abs(local.x));
        }
        gl_FragColor=vec4(tint.rgb,alpha*tint.a);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "Spray and road trails";
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  mesh.renderOrder = 51;
  return mesh;
}

export class FX {
  constructor(scene) {
    this.mesh = emitter();
    scene.add(this.mesh);
    this.random = seeded(1147);
    this.pool = Array.from({ length: LIMIT }, () => ({
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
    }));
    this.reducedMotion = false;
    this.reset();
  }

  reset() {
    this.rushActive = false;
    this.count = this.streakTime = this.slideTime = this.hitFlashT = 0;
    this.lastStep = -1;
    this.mesh.visible = false;
    this.mesh.geometry.instanceCount = 0;
  }

  setRushActive(active) {
    this.rushActive = active;
  }

  _emit(mode, pos, color, size, alpha, life, vx = 0, vy = 0, vz = 0, gravity = 0) {
    if (this.count === LIMIT) return;
    const p = this.pool[this.count++];
    p.mode = mode;
    p.position.copy(pos);
    p.velocity.set(vx, vy, vz);
    p.life = p.ttl = life;
    p.size = size;
    p.alpha = alpha;
    p.color = color;
    p.gravity = gravity;
  }

  _burst(pos, count, spread, height, forward, life, palette) {
    const random = this.random;
    if (this.reducedMotion) count = Math.ceil(count * 0.3);
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996;
      const speed = (0.3 + random() * 0.7) * spread;
      this._emit(
        DROP,
        pos,
        palette[i % palette.length],
        0.061 + random() * 0.094,
        1.42,
        life * (0.64 + random() * 0.48),
        Math.cos(a) * speed,
        random() * height + 0.45,
        forward + Math.sin(a) * speed,
        13,
      );
    }
  }

  canPop(pos, combo = 1) {
    this._burst(pos, 7 + Math.min(7, combo), 5, 3.8, 7, 0.272, COLORS);
    if (!this.reducedMotion) this._emit(RING, pos, COLORS[3], 2.4, 0.72, 0.229);
  }

  landDust(pos, speedNorm) {
    if (this.reducedMotion) return;
    const random = this.random;
    for (let i = 0; i < 12; i++) {
      const angle = random() * Math.PI * 2;
      const speed = 1.7 + random() * (2 + speedNorm);
      this._emit(
        MIST,
        pos,
        dust,
        0.64,
        0.138,
        0.247,
        Math.cos(angle) * speed,
        0.91 + random(),
        Math.sin(angle) * speed,
        5,
      );
    }
  }

  crashBurst(pos, heavy = false) {
    this.hitFlashT = heavy ? 0.42 : 0.35;
    shoe.copy(pos);
    shoe.y += 0.84;
    this._burst(shoe, heavy ? 41 : 27, 8, 6.1, heavy ? 0 : 6, 0.57, [orange, COLORS[1], COLORS[2]]);
    if (!this.reducedMotion) {
      shoe.y = 0.061;
      this._emit(RING, shoe, COLORS[2], 4.6, 0.84, 0.326);
    }
  }

  nearMissSpark(pos) {
    shoe.copy(pos);
    shoe.y += 0.31;
    this._burst(shoe, 9, 3.5, 3, 2, 0.3, [COLORS[1], COLORS[3]]);
  }

  smashBurst(pos) {
    this.hitFlashT = 0.22;
    this._burst(pos, 39, 11, 7, 5, 0.49, COLORS);
    if (!this.reducedMotion) {
      shoe.copy(pos);
      shoe.y = 0.057;
      this._emit(RING, shoe, COLORS[0], 6.3, 1.6, 0.355);
    }
  }

  hitFlashIntensity() {
    return Math.max(0, this.hitFlashT / 0.35) ** 0.6;
  }

  _motion(dt, player, speedNorm) {
    const random = this.random;
    const step = Math.floor(player.runPhase / Math.PI);
    // Emit once per foot strike regardless of refresh rate. Smoke drifts
    // behind the shoes, leaving the space above the lane clear.
    if (!player.jumping && !player.sliding && step !== this.lastStep) {
      const side = player.rig.sides[step % 2];
      side.foot.getWorldPosition(shoe);
      shoe.y = 0.04;
      this._emit(MIST, shoe, dust, 0.37, 0.105, 0.19, 0, 0.48, -1.2);
      if (this.rushActive || speedNorm > 0.45) {
        this._burst(shoe, this.rushActive ? 8 : 3, 1.35, 0.95, -1.6, 0.148, COLORS);
      }
    }
    this.lastStep = step;
    this.slideTime -= dt;
    if ((player.sliding || this.rushActive) && this.slideTime <= 0) {
      this.slideTime = 0.029;
      for (const s of [-1, 1]) {
        shoe.set(player.x + s * 0.24, player.y + 0.098, player.z - 0.11);
        this._emit(
          DROP,
          shoe,
          player.sliding ? orange : COLORS[s + 1],
          0.097,
          0.897,
          0.218,
          s * (1 + random()),
          random() * 2.28,
          -2.2,
          12,
        );
        if (this.rushActive) this._emit(STREAK, shoe, COLORS[s + 1], 2.15, 1.27, 0.198);
      }
    }
    this.streakTime -= dt;
    if (speedNorm < 0.25 || this.streakTime > 0) return;
    this.streakTime = 0.028 + random() * 0.07;
    const s = random() > 0.5 ? 1 : -1;
    shoe.set(player.x + s * (2.79 + random() * 1.48), random() * 1.44, player.z + 4 + random() * 9);
    this._emit(
      STREAK,
      shoe,
      COLORS[s + 1],
      1.31 + speedNorm * 1.65,
      0.39 * speedNorm,
      0.25,
      0,
      0,
      -28,
    );
  }

  update(dt, player, speedNorm, playing = true) {
    if (playing && !this.reducedMotion) this._motion(dt, player, speedNorm);
    this.hitFlashT = Math.max(0, this.hitFlashT - dt);
    const geometry = this.mesh.geometry;
    const { origin, motion, hue } = geometry.attributes;
    for (let i = 0; i < this.count; ) {
      const p = this.pool[i],
        x = p.position,
        v = p.velocity;
      p.life -= dt;
      if (p.life <= 0 || x.z < player.z - 6.8) {
        // Keep the active prefix of the pool contiguous for one GPU upload.
        this.pool[i] = this.pool[--this.count];
        this.pool[this.count] = p;
        continue;
      }
      v.y -= p.gravity * dt;
      x.addScaledVector(v, dt);
      if (x.y < 0.035) {
        x.y = 0.035;
        v.y = Math.abs(v.y) * 0.28;
      }
      const t = Math.max(0, p.life / p.ttl);
      const scale =
        p.mode === RING ? 1 - t * t : p.mode === MIST ? 1.5 - t * 0.87 : 0.52 + 0.48 * t;
      origin.setXYZW(i, x.x, x.y, x.z, p.size * scale);
      motion.setXYZW(i, v.x, v.y, v.z, p.mode);
      hue.setXYZW(i, p.color.r, p.color.g, p.color.b, t * p.alpha);
      i++;
    }
    geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count) origin.needsUpdate = motion.needsUpdate = hue.needsUpdate = true;
  }
}
