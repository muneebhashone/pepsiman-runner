import * as THREE from "three";
import { suitMaterial, makeTrainer } from "./Suit.js";

const { lerp } = THREE.MathUtils;
const TAU = Math.PI * 2;
// One left-foot cycle in radians. Columns are thigh, knee flexion, sole
// pitch, shoulder swing and elbow flexion. The other side is half a cycle on.
// Arm swing is contralateral to the same-side thigh (peaking forward as the
// leg pushes off and the opposite knee drives forward).
const stride = [
  [-0.42, 0.32, -0.04, 0.5, 1.54], // touch down
  [-0.04, 0.5, 0.02, -0.05, 1.58], // weight transfer
  [0.48, 0.24, 0.72, -0.7, 1.66], // push off
  [0.4, 1.18, 1.32, -0.8, 1.66], // early flight
  [-0.14, 1.92, 1.45, -0.46, 1.62], // opposite touch down
  [-0.82, 2.05, 0.98, 0.08, 1.56], // opposite mid-stance
  [-1.12, 1.52, 0.34, 0.78, 1.54], // knee drive
  [-0.86, 0.78, 0.0, 0.86, 1.56], // late flight
];

function sample(t, channel) {
  const cycle = (t % 1) * stride.length,
    i = Math.floor(cycle);
  const u = cycle - i;
  const a = stride[(i + 7) % 8][channel],
    b = stride[i][channel];
  const c = stride[(i + 1) % 8][channel],
    d = stride[(i + 2) % 8][channel];
  return b + u * 0.5 * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}

// Bend the knees and brace for a fall independent of the current stride.
const leftFall = [-0.72, 0.92, 0.17, -0.81, 0.77];
const rightFall = [-0.24, 1.13, 0.65, -0.57, 1.32];

class Side {
  constructor(skeleton, sign, shoe) {
    const bone = (name) => skeleton.getBoneByName(name + (sign === 1 ? "_l" : "_r"));
    this.sign = sign;
    this.thigh = bone("thigh");
    this.shin = bone("calf");
    this.foot = bone("foot");
    this.foot.add(shoe);
    this.arm = bone("upperarm");
    this.forearm = bone("lowerarm");
    this.hand = bone("hand");
    this.clavicle = bone("clavicle");
    // Correct for the spread of the bind pose so elbows and knees flex
    // in the sagittal plane even when the shoulders or hips are rotated.
    this.rest = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -sign * 0.78);
    this.inverse = this.rest.clone().invert();
    this.thighRest = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 0, 1),
      -sign * 0.1,
    );
    this.thighInverse = this.thighRest.clone().invert();
    this.shinRest = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 0, 1),
      -sign * 0.13,
    );
    this.shinInverse = this.shinRest.clone().invert();
  }

  pose(phase, jumping, slide, pose, lean, fall) {
    const s = this.sign;
    const t = phase + (s > 0 ? 0 : 0.5);
    const lead = s > 0;
    const strideAngle = (i, air, down, menu) => {
      const movement = lerp(lerp(lerp(sample(t, i), air, jumping), down, slide), menu, pose);
      return lerp(movement, (lead ? leftFall : rightFall)[i], fall);
    };
    const hip = strideAngle(0, lead ? -1.27 : 0.06, lead ? -1.632 : -2.18, lead ? -1.13 : 0.43);
    const knee = strideAngle(1, lead ? 1.08 : 1.94, lead ? 0.055 : 1.166, lead ? 1.19 : 1.06);
    const sole = strideAngle(2, lead ? 0.22 : 1.58, lead ? -1.18 : -0.27, lead ? 0.08 : 1.51);
    const swing = strideAngle(3, lead ? 0.84 : -0.94, lead ? 0.036 : 0.32, lead ? 1.13 : -0.96);
    const flex = strideAngle(4, lead ? 1.13 : 1.69, lead ? 0.21 : 0.22, lead ? 1.17 : 1.7);
    this.thigh.rotation.set(
      hip + 0.31 * slide,
      s * (slide * 0.24 + pose * 0.1),
      s * (0.02 + pose * 0.03 + slide * 0.12),
      "YZX",
    );
    this.thigh.quaternion.multiply(this.thighRest);
    this.shin.rotation.set(knee, 0, 0);
    this.shin.quaternion.premultiply(this.thighInverse).multiply(this.shinRest);
    this.foot.rotation.set(sole - hip - knee, s * 0.05, 0, "XYZ");
    this.foot.quaternion.premultiply(this.shinInverse);
    this.clavicle.rotation.set(0, s * swing * 0.12, s * (0.03 + 0.06 * pose));
    this.arm.rotation.set(
      swing,
      -s * (0.1 + 0.08 * fall + 0.22 * pose) * (1 - slide),
      s * (0.11 + slide * 0.41 + pose * 0.1) - lean * 0.13,
      "YZX",
    );
    this.arm.quaternion.multiply(this.rest);
    this.forearm.rotation.set(0.797 - flex, -s * (0.04 + 0.05 * Math.max(pose, fall)), -s * 0.014);
    this.forearm.quaternion.premultiply(this.inverse).multiply(this.rest);
    this.hand.rotation.set(0.08, s * 0.04, -s * 0.13);
  }
}

/** Pose the skinned suit independently of lane movement and collision volumes. */
export class RunnerRig {
  constructor(model, lighting) {
    this.root = model;
    const mesh = model.getObjectByName("Suit");
    mesh.geometry.computeVertexNormals();
    mesh.material.dispose();
    mesh.material = this.material = suitMaterial(lighting);
    this.material.envMapRotation.y = 0.28;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.skeleton = mesh.skeleton;
    const bone = (name) => this.skeleton.getBoneByName(name);
    this.spine = bone("spine_01");
    this.chest = bone("spine_03");
    this.head = bone("head");
    this.hips = bone("pelvis");
    const trainer = makeTrainer();
    this.sides = [
      new Side(this.skeleton, 1, trainer),
      new Side(this.skeleton, -1, trainer.clone()),
    ];
  }

  pose(player, menu) {
    const phase = player.runPhase / TAU;
    // Peaks at push-off / flight (right hip forward at +1, left hip forward at -1).
    const strideSwing = Math.sin(player.runPhase - 0.35);
    const jump = player.jumping ? Math.sin(player.jumpT * Math.PI) ** 0.45 : 0;
    const fall = player.deathT;
    const slide = player.slidePose * (1 - fall);
    const showcase = menu ? 1 : 0;
    this.material.userData.showcase.value = showcase;
    const lean = player.lean * (1 - fall);
    const runWeight = (1 - jump) * (1 - slide) * (1 - fall);
    // Pelvis rotates with the driving leg; upper torso counter-rotates with the opposite arm.
    const pelvisYaw = menu ? 0.21 : 0.12 * strideSwing * runWeight;
    const pelvisRoll = menu ? 0 : 0.042 * Math.sin(player.runPhase + Math.PI / 4) * runWeight;
    const twist = menu
      ? -0.38
      : lerp((-0.18 * strideSwing * (1 - jump) - 0.18 * jump) * (1 - slide) + slide * 0.083, 0.11, fall);
    const speedLean = Math.min(0.08, Math.max(0, (player.speed - 20) * 0.004));
    const pitch = menu ? 0.33 : lerp(0.21 + speedLean + jump * 0.05, -1.432, slide);
    this.root.rotation.set(0, 0, menu ? 0.127 : 0);
    this.root.position.set(menu ? 0.211 : 0, 0, 0);
    this.hips.rotation.set(-0.31 * slide, pelvisYaw, pelvisRoll);
    const spinePitch = pitch + 0.31 * slide;
    this.spine.rotation.set(spinePitch * 0.52, twist * 0.74, -lean * 0.25 - pelvisRoll * 0.65);
    this.chest.rotation.set(
      spinePitch * 0.48,
      twist * 0.71,
      menu ? -0.085 : -lean * 0.085 - pelvisRoll * 0.35,
    );
    const torsoWorldYaw = pelvisYaw + twist * 1.45;
    this.head.rotation.set(
      -pitch * 0.72 + 0.045 + slide * 0.23,
      menu ? -0.09 : -torsoWorldYaw * 0.85,
      lean * 0.09,
    );
    for (const side of this.sides) {
      side.pose(phase, jump, slide, showcase, lean, fall);
    }

    if (menu) {
      const breathing = Math.sin(player.runPhase);
      this.sides[1].arm.rotation.x += 0.095 + breathing * 0.015;
      this.sides[1].arm.rotation.y -= 0.39;
      this.sides[1].forearm.rotateX(-0.14);
      this.sides[0].arm.rotation.x += 0.2;
      this.sides[0].forearm.rotateX(-0.08);
      this.head.rotation.y += 0.39 + breathing * 0.025;
      this.head.rotation.z += 0.05;
      this.head.rotation.x += 0.043;
      this.chest.rotation.y += 0.13;
      this.spine.rotation.x += 0.105 + breathing * 0.009;
    }

    if (!player.alive) {
      this.root.rotation.z = -fall * fall * 1.42;
      this.chest.rotation.y += fall * 0.32;
      this.spine.rotation.x += 0.4 * fall;
      this.head.rotation.x -= 0.18 * fall;
      this.sides[0].arm.rotation.z -= 0.37 * fall;
      this.sides[1].arm.rotation.z -= 0.36 * fall;
    }

    // Plant the lowest part of the sole during stance. Allow air time for
    // the recovery half of a stride without forcing a planted foot.
    let low = Infinity;
    for (const { foot } of this.sides) {
      foot.updateWorldMatrix(true, false);
      const e = foot.matrixWorld.elements;
      const ankle = e[13] - player.group.position.y;
      const base = ankle - 0.066 * Math.abs(e[1]);
      low = Math.min(
        low,
        base - 0.122 * e[5] - 0.098 * e[9],
        base - 0.13 * e[5],
        base - 0.126 * e[5] + 0.219 * e[9],
        base - 0.112 * e[5] + 0.275 * e[9],
        base - 0.093 * e[5] + 0.31 * e[9],
      );
    }
    const bob = 0.02 - Math.sin(player.runPhase * 2) * 0.058;
    const y = Math.max(-low, bob - player.landT * 0.38);
    const target = lerp(lerp(y, 0.01, jump), -1.168, slide);
    this.root.position.y = menu ? -low : Math.max(-low, target);
    if (!player.alive) this.root.position.y = Math.max(-low, 0.23 * fall);
  }
}
