import * as THREE from "three";
import { WORLD } from "./constants.js";
import { palm, agave } from "./Planting.js";

const iron = 0x394349,
  steel = 0x929998,
  stone = 0xc0b9ad;
const bulb = new THREE.SphereGeometry(1, 10, 6);

function lamp(b, side, z) {
  b.at(side * 4.93, 0.23, z, -side * Math.PI * 0.5, () => {
    b.shade(0, 0.005, 0, 1.32, 1.32);
    b.box(0, 0.055, 0, 0.44, 0.11, 0.44, iron, "metal");
    b.pole(0, 0.32, 0, 0.134, 0.56, iron);
    b.pole(0, 3.03, 0, 0.068, 5.83, iron);
    b.pole(0, 5.99, 0, 0.085, 0.23, iron);
    b.pole(0, 6.47, 0.33, 0.056, 1.19, iron, "metal", 0.64);
    b.pole(0, 6.98, 1.24, 0.056, 1.88, iron, "metal", 1.46);
    b.pole(0, 6.39, 0.69, 0.025, 1.68, iron, "metal", 0.93);
    b.add(bulb, 0, 7.03, 2.12, 0.24, 0.105, 0.56, iron, "metal");
    b.add(bulb, 0, 6.976, 2.13, 0.214, 0.078, 0.49, 0xffedca, "lamp");
    b.plane(0, -0.219, 2.55, 9.8, 6.38, 0xffffff, "pool", -Math.PI / 2);
  });
}

function signals(b, idx) {
  const z = WORLD.crosswalk - 2.5;
  b.pole(-4.83, 3.21, z, 0.089, 6.45, iron);
  b.pole(-4.83, 0.5, z, 0.16, 0.76, iron);
  b.pole(-0.91, 5.93, z, 0.072, 7.87, iron, "metal", 0, Math.PI / 2);
  b.pole(-2.64, 6.16, z, 0.022, 4.4, iron, "metal", 0, Math.PI / 2 - 0.107);
  b.box(0, 5.97, z - 0.042, 3.84, 0.713, 0.14, iron);
  b.plane(0, 5.98, z - 0.123, 3.74, 0.628, 0xffffff, "sign", 0, Math.PI, 0, 8 + (idx % 4));
  for (const x of [-2.68, 2.68]) {
    b.box(x, 5.57, z - 0.01, 0.49, 1.263, 0.31, iron, "metal");
    b.box(x, 5.57, z - 0.182, 0.445, 1.223, 0.079, 0xe6ba53, "detail");
    for (let i = 0; i < 3; i++) {
      const y = 5.91 - i * 0.345;
      b.pole(x, y, z - 0.25, 0.157, 0.127, 0x191e20, "detail", Math.PI * 0.5);
      b.pole(
        x,
        y,
        z - 0.312,
        0.106,
        0.042,
        i === 2 ? 0x49ffb9 : 0x343139,
        i === 2 ? "lamp" : "detail",
        Math.PI * 0.5,
      );
      b.box(x, y + 0.133, z - 0.339, 0.264, 0.038, 0.18, 0x181f21, "detail");
    }
  }
}

function bench(b, side, z) {
  b.at(side * 5.94, 0.23, z, -side * Math.PI * 0.5, () => {
    b.shade(0, 0.007, 0, 3.31, 1.38);
    for (let i = 0; i < 6; i++) {
      b.box(0, 0.409, i * 0.084 - 0.2, 1.89, 0.057, 0.078, 0x92532c, "detail");
      if (i < 4)
        b.box(0, 0.54 + i * 0.1, -0.27 - i * 0.02, 1.89, 0.086, 0.046, 0xa5663e, "detail", -0.18);
    }
    for (const x of [-0.76, 0.76]) {
      b.box(x, 0.29, -0.2, 0.072, 0.65, 0.08, iron, "metal");
      b.box(x, 0.2, 0.193, 0.072, 0.41, 0.08, iron, "metal");
      b.box(x, 0.4, 0, 0.08, 0.05, 0.56, iron, "metal");
      b.box(x, 0.611, -0.01, 0.08, 0.045, 0.56, iron, "metal");
      b.box(x, 0.532, 0.205, 0.08, 0.16, 0.08, iron, "metal");
    }
  });
}

function hydrant(b, side, z) {
  b.at(side * 4.92, 0.23, z, 0, () => {
    b.shade(0, 0.008, 0, 1.22, 0.88);
    const paint = 0xc73321;
    b.pole(0, 0.34, 0, 0.131, 0.67, paint);
    b.pole(0, 0.056, 0, 0.194, 0.104, paint);
    b.pole(0, 0.57, 0, 0.16, 0.075, paint);
    b.add(bulb, 0, 0.659, 0, 0.141, 0.114, 0.141, paint, "metal");
    b.pole(0, 0.79, 0, 0.05, 0.059, iron);
    b.pole(0, 0.368, 0, 0.079, 0.454, paint, "metal", 0, Math.PI / 2);
    for (const x of [-0.207, 0.207])
      b.pole(x, 0.367, 0, 0.094, 0.06, steel, "metal", 0, Math.PI / 2);
  });
}

function curb(b, side, length, rand, junction) {
  const edge = (side * WORLD.roadWidth) / 2;
  const openFrom = WORLD.crosswalk + 1;
  const openTo = length - 2;
  const paving = (from, to) => {
    b.box(edge + side * 2.25, 0.074, (from + to) / 2, 4.5, 0.284, to - from, 0x82786e);
    b.box(edge - side * 0.032, 0.002, (from + to) / 2, 0.064, 0.004, to - from, 0x3d3934, "detail");
  };
  if (junction) {
    paving(0, openFrom);
    paving(openTo, length);
  } else paving(0, length);
  for (let i = 0; i < length / 2; i++) {
    const z = i * 2 + 1;
    if (junction && z > openFrom && z < openTo) {
      // Consume the same sample per slab to keep the planting deterministic.
      rand();
      rand();
      continue;
    }
    const paint = i > 15 && i < 19 ? 0xb34c3e : 0xbdb6a8;
    b.box(edge + side * 0.087, 0.119, z, 0.174, 0.261, 1.993, paint);
    for (let k = 0; k < 2; k++)
      b.box(
        edge + side * (1.18 + 2 * k),
        0.204,
        z,
        1.989,
        0.051,
        1.986,
        rand() < 0.5 ? stone : 0xc9c1b5,
        "stone",
      );
  }
  for (const z of [11, 32]) {
    b.box(edge - side * 0.208, 0.003, z, 0.357, 0.006, 0.855, 0x20262a, "detail");
    for (let j = 0; j < 10; j++)
      b.box(edge - side * 0.208, 0.013, z - 0.383 + j * 0.085, 0.331, 0.012, 0.033, iron, "detail");
  }
}

export function streetscape(b, i, zone, rand, length, coastal) {
  for (const side of [-1, 1]) {
    curb(b, side, length, rand, i % 2 === 0 && (side < 0 || !coastal));
    lamp(b, side, side === 1 ? 18 : 5);
    if (i % 2) lamp(b, side, 31);
    if (i % 2 || side === -1) bench(b, side, 12.78);
    if ((i + side) % 3 === 0) hydrant(b, side, 30);
    for (const z of side > 0 ? [5, 24, 36] : [9, 27]) {
      const x = side * (5.24 + rand() * 0.39);
      b.box(x, 0.235, z, 1.17, 0.015, 1.33, 0x574f40, "detail");
      palm(b, x, 0.225, z, rand, 5.2 + rand() * 4.7);
      for (const dir of [-1, 1]) {
        agave(b, x + dir * 0.263, 0.247, z + 0.368, 0.512, rand);
        agave(b, x - dir * 0.219, 0.247, z - 0.387, 0.47, rand);
      }
    }
  }
  if (i % 2 === 0) signals(b, zone === 0 ? (i / 2) % 2 : zone === 1 ? 3 : 2);
}

// Each alternating canvas panel shares the same pole. Side braces, a folded
// rim and a pair of canvas loungers form one shaded group on the beach.
const canopy = new THREE.CylinderGeometry(0.048, 1.44, 0.59, 2, 1, true, 0, Math.PI / 6);
const hem = new THREE.CylinderGeometry(1.44, 1.43, 0.146, 2, 1, true, 0, Math.PI / 6);
const sail = new THREE.ConeGeometry(1, 1, 3, 1, true);
const hull = new THREE.CylinderGeometry(1, 0.67, 1, 10);

function cabana(b, x, z, tint, rand) {
  b.at(x, 0, z, rand() + 0.21, () => {
    b.pole(0, 1.226, 0, 0.037, 2.45, 0xf9eddb);
    b.pole(0, 2.478, 0, 0.069, 0.131, ivory);
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6;
      const color = i % 2 === 0 ? tint : ivory;
      b.add(canopy, 0, 2.183, 0, 1, 1, 1, color, "fabric", 0, angle);
      b.add(hem, 0, 1.83, 0, 1, 1, 1, color, "fabric", 0, angle);
    }
    b.shade(0, 0.014, 0, 4.1, 3.8);
    for (const s of [-1, 1]) {
      b.at(s * 0.579, 0, 0.117, s * 0.066, () => {
        b.box(0, 0.265, 0.27, 0.645, 0.066, 1.234, ivory, "detail");
        b.box(0, 0.56, -0.63, 0.65, 0.049, 0.849, tint, "detail", 0.782);
        b.box(0, 0.718, -0.771, 0.61, 0.093, 0.164, ivory, "detail", 0.782);
        for (const side of [-1, 1]) {
          b.box(side * 0.321, 0.182, 0.31, 0.043, 0.362, 0.702, lumber, "detail");
          b.box(side * 0.322, 0.531, -0.62, 0.039, 0.048, 0.973, ivory, "detail", 0.782);
        }
      });
    }
  });
}

const ivory = 0xfff2d8,
  lumber = 0x9a6849;
function sailboat(b, x, z, color) {
  b.at(x, -0.24, z, 0.68, () => {
    b.add(hull, 0, 0, 0, 3.44, 0.98, 1.29, ivory, "detail");
    b.add(hull, 0, 0.28, 0, 3.45, 0.22, 1.297, color, "detail");
    b.box(0, 0.683, 0, 2.2, 0.48, 1.3, ivory, "detail");
    b.pole(0, 4.73, 0, 0.05, 9.14, ivory, "detail");
    b.add(sail, -1.02, 5, 0, 1.44, 7.6, 0.162, ivory, "fabric", 0, 0, -0.227);
    b.add(sail, 1.32, 4.19, 0, 1.27, 6.09, 0.147, color, "fabric", 0, 0, 0.326);
    b.box(0.32, 9.03, 0, 0.67, 0.32, 0.04, color, "detail");
  });
}

function lifeguard(b, paint) {
  b.at(18, 0, 17, 0.21, () => {
    b.shade(0, 0.011, 0, 7.3, 6.7);
    for (const x of [-1.37, 1.37]) {
      for (const z of [-1.23, 1.23]) b.box(x, 0.82, z, 0.16, 1.68, 0.16, lumber, "stone");
      b.box(x, 0.813, 0, 0.08, 3.014, 0.088, ivory, "detail", 1.02);
    }
    b.box(0, 1.72, 0, 4.68, 0.22, 4.1, ivory);
    b.box(0.24, 2.83, 0, 2.82, 2.07, 2.74, paint);
    for (let j = 0; j < 6; j++) b.box(0.24, 1.95 + 0.157 * j, 0, 2.88, 0.04, 2.78, ivory, "detail");
    b.box(0.24, 3.21, 0, 2.91, 0.77, 2.81, 0x284253);
    for (const x of [-1.21, 1.69])
      for (const z of [-1.41, 0, 1.41]) b.box(x, 3.21, z, 0.07, 0.81, 0.07, ivory);
    b.box(0.24, 3.91, 0, 3.77, 0.169, 3.52, ivory);
    b.pole(-0.5, 4.68, 0.18, 0.039, 1.66, 0x7f8289, "metal");
    b.box(-0.08, 5.27, 0.18, 0.85, 0.44, 0.031, 0xe7472f, "detail");
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      b.pole(-2.26, 2.29, s * 1.94, 0.036, 0.97, ivory);
      b.box(-2.26, 2.746, s * 1.32, 0.068, 0.07, 1.29, ivory, "detail");
      b.box(-3.54, 0.86, s * 0.568, 0.12, 3.18, 0.09, lumber, "detail", 0, 0, -0.973);
    }
    for (let i = 0; i < 8; i++)
      b.box(-4.58 + i * 0.304, 0.187 + i * 0.21, 0, 0.332, 0.089, 1.19, ivory, "detail");
  });
}

export function beach(b, i, rand, length) {
  b.box(16.51, -0.255, length / 2, 17.02, 0.5, length, 0xf2d49e, "sand");
  b.box(26.54, -0.52, length / 2, 3.27, 0.53, length, 0xd9b881, "sand", 0, 0, -0.16);
  b.box(8.19, 0.31, length / 2, 0.34, 0.46, length, 0xc3b7a2);
  for (let z = 0; z < length; z += 2) {
    b.pole(8.17, 0.81, z, 0.047, 0.98, iron);
    b.box(8.17, 1.22, z + 1, 0.083, 0.072, 2.01, iron, "metal");
    b.box(8.17, 0.81, z + 1, 0.035, 0.035, 2.01, steel, "detail");
  }
  for (let j = 0; j < 6; j++) {
    if ((i % 2 === 0 && j === 2) || (i === 1 && j === 4)) continue;
    const z = 3 + j * 7.9 + rand() * 1.8;
    const tint = [0xd53626, 0x15919f, 0xeeab27, 0x244a9c][(i + j) % 4];
    cabana(b, 15 + rand() * 7.5, z, tint, rand);
  }
  for (let j = 0; j < 3; j++) {
    const z = j * 15 + rand() * 6 + 4;
    const x = 9.76 + rand() * 1.71;
    palm(b, x, 0, z, rand, 4 + rand() * 3);
    for (let k = 0; k < 3; k++) agave(b, x + 0.38 + rand(), 0.01, z + k * 0.54 - 0.47, 0.96, rand);
  }
  if (i % 2 === 0) lifeguard(b, i === 4 ? 0xe05835 : 0x438cb1);
  if (i % 2 === 0) sailboat(b, 47 + i * 5, 12 + i * 4, i % 4 === 0 ? 0xf25534 : 0x3b78af);
  if (i === 1) {
    // A ramp from the boardwalk to the pier deck.
    b.box(16.971, 1.617, 36.68, 13.44, 0.21, 3.77, lumber, "detail", 0, 0, 0.257);
    for (const z of [34.87, 38.49]) {
      b.box(16.971, 2.47, z, 13.44, 0.083, 0.12, ivory, "detail", 0, 0, 0.257);
      for (let j = 0; j < 9; j++)
        b.pole(11 + j * 1.47, 0.478 + j * 0.385, z, 0.048, 0.95, ivory, "detail");
    }
  }
}

// The parked cars are outside the play space. Loft the body and the glazed
// cabin through sections running from the rear bumper to the nose.
function carShell(sections) {
  const points = [],
    uv = [],
    indices = [];
  for (const [j, [z, w, base, top]] of sections.entries()) {
    const bevel = (top - base) * 0.17;
    const ring = [
      [-w * 0.91, base],
      [-w, base + bevel],
      [-w, top - bevel],
      [-w * 0.9, top],
      [w * 0.9, top],
      [w, top - bevel],
      [w, base + bevel],
      [w * 0.91, base],
    ];
    for (const [k, [x, y]] of ring.entries()) {
      points.push(x, y, z);
      uv.push(k / 8, j / sections.length);
      if (!j) continue;
      const i = j * 8 + k,
        next = j * 8 + ((k + 1) % 8);
      indices.push(i - 8, i, next, next, next - 8, i - 8);
    }
  }
  const end = points.length / 3 - 8;
  for (let i = 1; i < 7; i++) indices.push(0, i, i + 1, end, end + i + 1, end + i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
const chassis = carShell([
  [-2.15, 0.73, 0.32, 0.92],
  [-1.97, 0.92, 0.25, 1.02],
  [-1.32, 0.941, 0.24, 1.05],
  [1.04, 0.938, 0.24, 0.94],
  [1.92, 0.907, 0.26, 0.853],
  [2.18, 0.736, 0.31, 0.76],
]);
const windows = carShell([
  [-1.71, 0.817, 0.89, 1.01],
  [-0.97, 0.776, 0.92, 1.45],
  [-0.58, 0.764, 0.92, 1.51],
  [0.19, 0.746, 0.91, 1.48],
  [1.12, 0.814, 0.88, 0.934],
]);
const rim = new THREE.CylinderGeometry(1, 1, 1, 18);
function parkedCar(b, x, z, yaw, paint) {
  const rubber = 0x16191c;
  b.at(x, 0, z, yaw, () => {
    b.shade(0, 0.013, 0, 3.56, 6.6);
    b.shade(0, 0.012, 0, 2.42, 5.4);
    b.add(chassis, 0, 0, 0, 1, 1, 1, paint, "metal");
    b.add(windows, 0, 0, 0, 1, 1, 1, 0x27333c, "metal");
    b.box(0, 1.477, -0.372, 1.42, 0.066, 1.161, paint, "metal");
    b.box(0, 0.344, 2.156, 1.58, 0.074, 0.089, rubber, "detail");
    b.box(0, 0.721, -2.157, 1.42, 0.042, 0.06, steel, "detail");
    b.box(0, 0.49, 2.179, 1.16, 0.27, 0.046, rubber, "detail");
    b.box(0, 0.47, 2.215, 0.52, 0.14, 0.042, 0xdadcd8, "detail");
    b.box(0, 0.49, -2.15, 1.59, 0.08, 0.041, rubber, "detail");
    b.box(0, 0.724, -2.17, 0.52, 0.148, 0.04, 0xf4eccb, "detail");
    for (const s of [-1, 1]) {
      b.box(s * 0.75, 1.212, -0.394, 0.052, 0.58, 0.082, rubber, "detail");
      b.box(s * 0.742, 1.208, 0.652, 0.086, 1.09, 0.066, paint, "metal", -1.03);
      b.box(s * 0.769, 1.215, -1.33, 0.076, 0.879, 0.064, paint, "metal", 1.04);
      b.box(s * 0.924, 0.357, 0, 0.047, 0.102, 2.11, rubber, "detail");
      b.box(s * 0.891, 0.562, 1.978, 0.073, 0.061, 0.1, 0xf2bf64, "detail");
      b.box(s * 0.931, 1.045, 0.74, 0.23, 0.119, 0.171, paint, "metal");
      b.box(s * 0.613, 0.663, 2.151, 0.355, 0.12, 0.09, 0xffecce, "lamp");
      b.box(s * 0.594, 0.814, -2.151, 0.39, 0.144, 0.075, 0xb41216, "metal");
      for (const a of [-1, 1]) {
        const wheel = a * 1.375;
        b.add(
          rim,
          s * 0.849,
          0.335,
          wheel,
          0.342,
          0.249,
          0.342,
          rubber,
          "detail",
          0,
          0,
          Math.PI * 0.5,
        );
        b.add(
          rim,
          s * 0.976,
          0.335,
          wheel,
          0.232,
          0.016,
          0.232,
          0x4d565d,
          "metal",
          0,
          0,
          Math.PI * 0.5,
        );
        for (let spoke = 0; spoke < 4; spoke++) {
          b.box(
            s * 0.989,
            0.335,
            wheel,
            0.023,
            0.443,
            0.039,
            0xc0bfb7,
            "metal",
            spoke * Math.PI * 0.25,
          );
        }
        b.pole(s * 1.003, 0.335, wheel, 0.082, 0.016, steel, "detail", 0, Math.PI * 0.5);
        b.box(s * 0.944, 0.842, a * 0.649 - 0.23, 0.029, 0.046, 0.173, steel, "metal");
      }
    }
  });
}

export function sideStreet(b, side, i, zone) {
  const z = WORLD.crosswalk + 4,
    edge = WORLD.roadWidth / 2;
  const width = 20;
  b.box(side * (edge + width * 0.5), -0.059, z, width, 0.119, 6, 0x53525a, "detail");
  // Continue the paving around the corner behind the curb cut.
  b.box(side * 14.22, 0.114, z - 4.7, 11.45, 0.229, 3.4, stone);
  b.box(side * 14.22, 0.114, z + 4, 11.45, 0.229, 2, stone);
  for (const s of [-1, 1]) {
    b.box(side * 14.47, 0.123, z + s * 3.02, 11.6, 0.246, 0.14, 0xd2c9ba);
    for (const distance of [5.3, 7.3]) {
      b.pole(side * distance, 0.655, z + s * 3.54, 0.077, 0.856, iron);
      b.pole(side * distance, 0.939, z + s * 3.54, 0.081, 0.102, 0xbcbbb2, "detail");
    }
  }
  b.box(side * 5.7, 0.005, z, 0.163, 0.008, 5.49, 0xd0ccc0, "detail");
  for (let k = 0; k < 4; k++)
    b.box(side * (8 + k * 4.4), 0.007, z, 2.34, 0.004, 0.098, 0xb6a271, "detail");
  const paints = [0x4b7585, 0xb23628, 0xe4e1db, 0x33384a, 0xd29944, 0xa5b0b8];
  const index = (i + zone + (side > 0 ? 3 : 0)) % paints.length;
  parkedCar(b, side * (11.4 + zone), z + 1.75, (-side * Math.PI) / 2, paints[index]);
  if (zone !== 0)
    parkedCar(b, side * 17.2, z - 1.75, (side * Math.PI) / 2, paints[(index + 2) % paints.length]);
}
