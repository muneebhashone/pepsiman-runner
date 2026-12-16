import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { canvasTexture, globe, seeded } from "./Art.js";
import { CityBatch } from "./CityBatch.js";

const templates = new Map();
const tire = new THREE.CylinderGeometry(1, 1, 1, 24);
const lens = new THREE.SphereGeometry(1, 12, 8);
const halfPI = Math.PI / 2;
const steel = 0xc7d0da,
  dark = 0x252c37,
  white = 0xffffff,
  blue = 0x0849cc;
let finishes;

function hazardSign(slide) {
  return canvasTexture(768, 256, (ctx, w, h) => {
    const yellow = slide ? "#ffad00" : "#ffcb24";
    ctx.fillStyle = yellow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#171e26";
    for (let i = -1; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 128, 0);
      ctx.lineTo(i * 128 + 65, 0);
      ctx.lineTo(i * 128 - 58, h);
      ctx.lineTo(i * 128 - 123, h);
      ctx.fill();
    }
    ctx.fillStyle = "#071423";
    ctx.beginPath();
    ctx.roundRect(138, 17, 492, 222, 20);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#fcfcf6";
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.font = "800 126px Barlow, Arial, sans-serif";
    ctx.fillText(slide ? "SLIDE" : "JUMP", 440, 119, 332);
    ctx.save();
    ctx.translate(219, 128);
    ctx.scale(1, slide ? -1 : 1);
    ctx.fillStyle = yellow;
    ctx.beginPath();
    ctx.moveTo(-53, 2);
    ctx.lineTo(0, -76);
    ctx.lineTo(53, 2);
    ctx.lineTo(19, 2);
    ctx.lineTo(19, 65);
    ctx.lineTo(-19, 65);
    ctx.lineTo(-19, 2);
    ctx.fill();
    ctx.restore();
    const rng = seeded(592);
    for (let i = 0; i < 1700; i++) {
      ctx.fillStyle = rng() > 0.35 ? "#090c171d" : "#ffffff42";
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 4, 1 + rng() * 2);
    }
  });
}

// The shutters and long sides have different aspect ratios. Paint the
// slats into the wrap so the logo picks up the same wear as the paint.
function truckWrap(wide) {
  return canvasTexture(wide ? 1024 : 512, 512, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, h, w, 0);
    gradient.addColorStop(0, "#00103d");
    gradient.addColorStop(0.62, "#0046ca");
    gradient.addColorStop(1, "#0083ef");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#acdcff26";
    for (let i = 0; i < 15; i++) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w * 0.23, 205, 185 + 19 * i, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.lineWidth = 20;
    ctx.strokeStyle = "#fe1236";
    ctx.beginPath();
    ctx.moveTo(0, h - 10);
    ctx.lineTo(w, h - 83);
    ctx.stroke();
    const x = wide ? 238 : 256,
      y = wide ? 248 : 172,
      r = wide ? 169 : 135;
    ctx.beginPath();
    ctx.arc(x, y, r + 4, 0, 2 * Math.PI);
    ctx.fillStyle = "#fff";
    ctx.fill();
    globe(ctx, x, y, r);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = wide ? "800 170px Barlow, Arial" : "800 93px Barlow, Arial";
    ctx.fillText("PEPSI", wide ? 703 : 256, wide ? 302 : 408, wide ? 508 : 343);
    if (!wide) {
      for (let i = 0; i <= h; i += 32) {
        ctx.fillStyle = "#010b22a3";
        ctx.fillRect(0, i, w, 2);
        ctx.fillStyle = "#ffffff56";
        ctx.fillRect(0, i + 2, w, 2);
      }
    }
  });
}

function materials() {
  const mats = {};
  const make = (key, settings, casts = true) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...settings });
    m.userData.casts = casts;
    m.name = key;
    mats[key] = m;
  };
  make("metal", { metalness: 0.64, roughness: 0.29 });
  make("rubber", { metalness: 0.06, roughness: 0.77 });
  make("enamel", { metalness: 0.36, roughness: 0.31 });
  for (const [key, map] of [
    ["slide", hazardSign(true)],
    ["jump", hazardSign(false)],
    ["door", truckWrap(false)],
    ["wrap", truckWrap(true)],
  ]) {
    make(
      key,
      {
        map,
        metalness: 0.24,
        roughness: 0.39,
        emissive: 0xffffff,
        emissiveMap: map,
        emissiveIntensity: key === "door" || key === "wrap" ? 0.24 : 0.55,
      },
      false,
    );
  }
  mats.light = new THREE.MeshBasicMaterial({
    vertexColors: true,
    color: new THREE.Color(3.5, 2.4, 1.6),
  });
  return mats;
}

function rounded(b, x, y, z, w, h, d, r, color, material = "metal") {
  const box = new RoundedBoxGeometry(w, h, d, 1, r);
  b.add(box, x, y, z, 1, 1, 1, color, material);
  box.dispose();
}

function gate(b, slide) {
  const w = slide ? 2.13 : 1.92,
    h = slide ? 0.67 : 0.58,
    y = slide ? 2.02 : 0.77;
  const x = slide ? 0.967 : 0.771;
  for (const sign of [-1, 1]) {
    const a = x * sign;
    rounded(b, a, 0.058, 0, 0.32, 0.116, 0.74, 0.036, dark, "rubber");
    b.box(a, 0.129, 0, 0.195, 0.038, 0.54, steel, "metal");
    b.box(a, (y + 0.16) / 2, 0, 0.114, y - 0.1, 0.13, steel, "metal");
    b.box(a, 0.28, 0, 0.155, 0.289, 0.16, 0xf08018, "enamel");
    b.box(a, 0.33, -0.083, 0.153, 0.049, 0.01, white, "light");
    for (const z of [-0.192, 0.192]) b.pole(a, 0.16, z, 0.037, 0.025, dark);
    if (slide) {
      b.box(a, 1.05, 0, 0.122, 0.62, 0.142, 0x172127, "rubber");
      for (let i = 0; i < 3; i++)
        b.box(a, 0.843 + i * 0.208, 0, 0.13, 0.1, 0.152, 0xffc538, "enamel");
    }
    const top = y + h / 2;
    b.pole(a, top + 0.052, 0, 0.078, 0.096, dark);
    b.pole(a, top + 0.107, 0, 0.074, 0.042, 0xf38a03);
    b.add(lens, a, top + 0.166, 0, 0.074, 0.088, 0.074, 0xff9014, "light");
  }
  rounded(b, 0, y, 0, w, h, 0.21, 0.03, dark, "enamel");
  b.plane(0, y, -0.106, w - 0.047, h - 0.045, white, slide ? "slide" : "jump", 0, Math.PI);
  for (const d of [-1, 1]) {
    b.box(0, y + d * (h / 2 - 0.005), -0.035, w, 0.027, 0.18, steel, "metal");
    for (const sign of [-1, 1]) {
      b.pole(
        sign * (w / 2 - 0.069),
        y + d * (h / 2 - 0.072),
        -0.114,
        0.024,
        0.018,
        steel,
        "metal",
        halfPI,
      );
    }
  }
}

function barrel(b) {
  // The complete drum rolls about its local axle, including rings and caps.
  b.add(tire, 0, 0, 0, 0.421, 1.14, 0.421, 0xdd2633, "enamel", 0, 0, halfPI);
  for (const s of [-1, 1]) {
    b.add(tire, s * 0.575, 0, 0, 0.402, 0.02, 0.402, 0x9b1822, "enamel", 0, 0, halfPI);
    b.pole(s * 0.59, 0.24, 0, 0.053, 0.017, steel, "metal", 0, halfPI);
    for (const x of [0.205, 0.563]) {
      b.add(tire, s * x, 0, 0, 0.445, 0.047, 0.445, steel, "metal", 0, 0, halfPI);
    }
    b.add(tire, s * 0.37, 0, 0, 0.425, 0.179, 0.425, 0xfdf4e5, "enamel", 0, 0, halfPI);
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    b.box(
      0,
      0.423 * Math.cos(a),
      0.423 * Math.sin(a),
      0.268,
      0.014,
      0.075,
      0xfabb25,
      "enamel",
      a,
      0,
      0,
    );
  }
}

function ramp(b) {
  const pitch = -0.219;
  b.box(0, 0.311, 0, 1.97, 0.096, 2.56, blue, "enamel", pitch);
  for (const s of [-1, 1]) {
    b.box(0.944 * s, 0.366, 0, 0.088, 0.081, 2.56, steel, "metal", pitch);
    for (let i = 0; i < 7; i++) {
      const z = -1.05 + i * 0.35,
        y = 0.417 + z * 0.222;
      b.box(0.944 * s, y, z, 0.094, 0.025, 0.18, 0xffac14, "light", pitch);
    }
    for (let i = 0; i < 3; i++) {
      const z = -0.77 + i * 0.67;
      b.box(s * 0.29, 0.373 + z * 0.222, z, 0.69, 0.016, 0.15, white, "light", pitch, s * 0.5);
    }
    b.box(0.92 * s, 0.25, 1.097, 0.11, 0.5, 0.135, dark, "rubber");
  }
  for (let j = 0; j < 20; j++) {
    const z = -1.16 + j * 0.122;
    b.box(0, 0.362 + z * 0.222, z, 1.8, 0.006, 0.02, 0x407ae9, "metal", pitch);
  }
}

function wheel(b, x, z, r) {
  const sign = Math.sign(x);
  b.add(tire, x, r, z, r, 0.236, r, 0x1d232c, "rubber", 0, 0, halfPI);
  for (const offset of [-0.049, 0.049]) {
    b.add(tire, x + offset, r, z, r + 0.004, 0.063, r + 0.004, 0x272930, "rubber", 0, 0, halfPI);
  }
  b.pole(x + sign * 0.118, r, z, r * 0.67, 0.047, steel, "metal", 0, halfPI);
  b.pole(x + sign * 0.143, r, z, r * 0.43, 0.017, dark, "metal", 0, halfPI);
  b.pole(x + sign * 0.157, r, z, r * 0.22, 0.045, steel, "metal", 0, halfPI);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    b.pole(
      x + sign * 0.147,
      r + 0.16 * Math.sin(a),
      z + 0.16 * Math.cos(a),
      0.021,
      0.024,
      0x415269,
      "metal",
      0,
      halfPI,
    );
  }
}

function truck(b, wide, mover) {
  const w = wide ? 2.94 : 1.87,
    depth = wide ? 1.32 : 3.02;
  const rear = wide ? -0.66 : -2.09,
    z = rear + depth / 2;
  const side = w / 2;
  // The short, wide load is a shuttered, wheeled road case.
  b.box(0, 0.474, wide ? 0 : -0.01, w - 0.16, 0.233, wide ? 1.16 : 3.74, dark, "rubber");
  rounded(b, 0, 1.526, z, w, 1.788, depth, 0.05, blue, "enamel");
  b.box(0, 2.431, z, w + 0.026, 0.071, depth + 0.02, steel, "metal");
  b.box(0, 0.656, z, w + 0.045, 0.14, depth + 0.04, steel, "metal");
  b.plane(0, 1.534, rear - 0.006, w - 0.148, 1.57, white, wide ? "wrap" : "door", 0, Math.PI);
  for (const s of [-1, 1]) {
    b.box(s * (side - 0.042), 1.53, rear, 0.085, 1.796, 0.095, steel, "metal");
    b.box(s * (side - 0.049), 1.49, rear + depth - 0.054, 0.101, 1.735, 0.121, steel, "metal");
    b.box(s * (side - 0.109), 1.528, rear - 0.035, 0.026, 1.573, 0.048, dark, "rubber");
    b.box(s * (side - 0.116), 1.528, rear - 0.062, 0.022, 1.56, 0.022, steel, "metal");
    if (!wide)
      b.plane(s * (side + 0.004), 1.533, z, depth - 0.15, 1.553, white, "wrap", 0, s * halfPI);
    for (let i = 0; i < 5; i++) {
      b.box(
        s * side,
        0.68,
        z + depth * (i - 2) * 0.173,
        0.059,
        0.075,
        depth * 0.086,
        i % 2 ? 0xec212d : white,
        "enamel",
      );
    }
    for (const y of [0.829, 1.55, 2.239]) {
      b.box(s * (side - 0.111), y, rear - 0.084, 0.171, 0.044, 0.028, steel, "metal");
      b.pole(s * (side - 0.045), y, rear - 0.105, 0.012, 0.021, dark, "metal", halfPI);
    }
    const a = s * (side - 0.191);
    b.box(a, 0.553, rear - 0.045, 0.356, 0.179, 0.12, dark, "rubber");
    b.box(a, 0.563, rear - 0.113, 0.294, 0.109, 0.03, 0xff1726, "light");
    b.box(a - s * 0.098, 0.563, rear - 0.13, 0.071, 0.108, 0.009, 0xff9714, "light");
    b.box(s * (side - 0.152), 2.435, rear - 0.022, 0.095, 0.04, 0.028, 0xff5221, "light");
    b.box(s * (side - 0.226), 0.255, rear + 0.24, 0.322, 0.365, 0.052, 0x171923, "rubber");
    wheel(b, s * (side - 0.102), rear + (wide ? 0.26 : 0.69), wide ? 0.237 : 0.328);
    wheel(b, s * (side - 0.102), wide ? 0.411 : 1.49, wide ? 0.237 : 0.328);
  }
  b.box(0, 0.375, rear - 0.04, w - 0.023, 0.11, 0.12, steel, "metal");
  b.box(0, 0.536, rear - 0.033, 0.435, 0.139, 0.04, 0x151617, "rubber");
  b.box(0, 0.532, rear - 0.056, 0.341, 0.091, 0.009, 0xf5edcd, "enamel");
  b.box(0, 0.722, rear - 0.073, 0.36, 0.083, 0.087, 0x182331, "metal");
  b.box(0, 0.712, rear - 0.117, 0.17, 0.022, 0.023, steel, "metal");
  if (mover) {
    b.box(0, 2.504, rear + 0.16, 0.71, 0.076, 0.158, dark, "metal");
    b.box(0, 2.575, rear + 0.16, 0.698, 0.071, 0.14, 0xffa416, "light");
  }
  if (wide) return;
  rounded(b, 0, 0.991, 1.567, 1.821, 0.855, 1.128, 0.101, blue, "enamel");
  rounded(b, 0, 1.67, 1.459, 1.78, 0.65, 1.015, 0.107, 0x20374e);
  rounded(b, 0, 2.019, 1.489, 1.887, 0.134, 1.141, 0.064, blue, "enamel");
  b.box(0, 0.551, 2.123, 1.806, 0.141, 0.097, steel, "metal");
  b.box(0, 0.901, 2.143, 0.771, 0.298, 0.024, dark, "rubber");
  for (const s of [-1, 1]) {
    b.box(s * 0.891, 1.634, 1.163, 0.045, 0.676, 0.294, blue, "enamel");
    b.box(s * 0.864, 1.656, 1.879, 0.073, 0.696, 0.093, blue, "enamel", -0.23);
    b.box(s * 0.948, 1.68, 1.735, 0.21, 0.041, 0.034, dark, "rubber");
    rounded(b, s * 1.029, 1.684, 1.712, 0.102, 0.249, 0.123, 0.036, dark, "rubber");
    b.box(s * 0.695, 0.859, 2.128, 0.263, 0.119, 0.042, 0xfff3ca, "light");
    b.box(s * 0.916, 1.227, 1.222, 0.025, 0.046, 0.163, dark, "rubber");
  }
}

// A pool may reuse the last mesh of a type, leaving its geometry referenced
// only by the prototype. Include those prototypes when releasing resources.
export function obstacleTemplates() {
  return templates.values();
}

export function buildObstacle(type) {
  if (templates.has(type)) return templates.get(type).clone();
  const group = new THREE.Group();
  const b = new CityBatch((finishes ??= materials()));
  let hit;
  let pivot = group;
  if (type === "rail") {
    gate(b, true);
    hit = { w: 1.96, h: 0.73, d: 0.45, y: 2.03, mode: "slide" };
  } else if (type === "barrier" || type === "sign") {
    gate(b, false);
    hit = { w: 1.78, h: 0.95, d: 0.43, y: 0.59, mode: "jump" };
  } else if (type === "barrel") {
    pivot = new THREE.Group();
    pivot.position.y = 0.45;
    group.add(pivot);
    barrel(b);
    hit = { w: 1.14, h: 0.86, d: 0.86, y: 0.45, mode: "jump" };
  } else if (type === "ramp") {
    ramp(b);
    hit = { w: 1.85, h: 0.4, d: 2.5, y: 0.25, mode: "ramp" };
  } else {
    const wide = type === "pepsiWide";
    truck(b, wide, type === "mover");
    hit = { w: wide ? 2.9 : 1.82, h: 2.33, d: wide ? 1.5 : 4.35, y: 1.25, mode: "block" };
  }
  b.finish(pivot);
  group.userData = { hit, type };
  templates.set(type, group);
  return group.clone();
}
