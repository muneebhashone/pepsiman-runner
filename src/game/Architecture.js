import * as THREE from "three";
import { agave } from "./Planting.js";

const cream = 0xf1eadb,
  dark = 0x233337,
  frame = 0x7e8d8a;
const facades = [
  // plaster, accents, trim
  [0xf7efdf, 0x167e87, 0xf8f3eb],
  [0xdba185, 0x863c32, 0xffedd7],
  [0xe4d1a4, 0x245854, 0xfceacc],
  [0xb6cbcd, 0x336176, 0xe7eff2],
  [0xe2b4a3, 0xb34e35, 0xffeecc],
  [0xafaca8, 0x293637, 0xe2dccc],
  [0xe3e6dc, 0x568a8f, 0xfffae4],
  [0xc9d9df, 0x305069, 0xf7f8f1],
];

function awning(b, w, tint) {
  const n = Math.ceil(w / 0.47);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n;
    const paint = i % 2 === 0 ? tint : cream;
    b.box(x, 3.03, 0.74, w / n, 0.061, 1.54, paint, "stone", 0.335);
    b.box(x, 2.72, 1.46, w / n, 0.18, 0.052, paint, "detail");
  }
}

function balcony(b, x, y, width, trim) {
  b.box(x, y - 0.15, 0.41, width + 0.19, 0.16, 1.11, trim);
  b.box(x, y + 0.71, 0.94, width + 0.13, 0.047, 0.057, dark, "metal");
  b.box(x, y + 0.12, 0.94, width + 0.09, 0.035, 0.045, dark, "detail");
  const n = Math.ceil(width / 0.3);
  for (let i = 0; i <= n; i++) {
    b.box(x - width / 2 + (i * width) / n, y + 0.31, 0.94, 0.026, 0.8, 0.034, dark, "detail");
  }
  for (const s of [-1, 1])
    b.box(x + (s * width) / 2, y + 0.71, 0.47, 0.05, 0.05, 0.93, dark, "detail");
}

function bistro(b, trim) {
  const wood = 0xb97b4c;
  b.shade(0, 0.237, 0, 2.95, 1.49);
  b.pole(0, 0.258, 0, 0.24, 0.053, dark);
  b.pole(0, 0.58, 0, 0.053, 0.692, dark);
  b.pole(0, 0.949, 0, 0.434, 0.067, wood, "detail");
  b.pole(0, 0.907, 0, 0.415, 0.024, dark);
  // A pair of cups and saucers at the window.
  for (const s of [-1, 1]) {
    b.pole(s * 0.251, 0.994, s * 0.137, 0.088, 0.017, cream, "detail");
    b.pole(s * 0.251, 1.058, s * 0.137, 0.051, 0.112, cream, "detail");
    b.pole(s * 0.251, 1.116, s * 0.137, 0.044, 0.005, 0x61432e, "detail");
    b.at(s * 0.676, 0, 0, -s * 1.331, () => {
      for (const x of [-0.188, 0.188]) {
        b.box(x, 0.678, -0.21, 0.033, 0.893, 0.033, dark, "metal", -0.058);
        b.box(x, 0.451, 0.182, 0.033, 0.463, 0.033, dark, "metal", -0.07);
        b.box(x, 0.622, 0, 0.03, 0.038, 0.456, dark, "metal");
      }
      for (let j = 0; j < 4; j++)
        b.box(0, 0.681, j * 0.105 - 0.157, 0.441, 0.049, 0.096, wood, "detail");
      b.box(0, 1.043, -0.232, 0.451, 0.163, 0.048, trim, "detail");
    });
  }
}

const tire = new THREE.TorusGeometry(0.332, 0.023, 5, 22);
const rim = new THREE.TorusGeometry(0.307, 0.009, 3, 22);
function cycle(b, paint) {
  b.shade(0, 0.236, 0, 2.61, 0.717);
  // Tubes in the plane of a parked bicycle.
  const tube = ([x, y], [u, v], r = 0.018, tint = paint) => {
    b.pole(
      (x + u) * 0.5,
      (y + v) * 0.5,
      0,
      r,
      Math.hypot(u - x, v - y),
      tint,
      "detail",
      0,
      -Math.atan2(u - x, v - y),
    );
  };
  const rear = [-0.552, 0.59],
    front = [0.552, 0.59],
    seat = [-0.236, 1.086];
  const pedal = [-0.125, 0.559],
    fork = [0.372, 1.11],
    bar = [0.323, 1.269];
  for (const [x, y] of [rear, front]) {
    b.add(tire, x, y, 0, 1, 1, 1, 0x1d2228, "detail");
    b.add(rim, x, y, 0, 1, 1, 1, 0xc1c6bf, "detail");
    for (let i = 0; i < 7; i++)
      b.box(x, y, 0, 0.006, 0.615, 0.006, 0x858e8f, "detail", 0, 0, (Math.PI * i) / 7);
  }
  tube(front, fork, 0.016);
  tube(fork, seat, 0.021);
  tube(fork, pedal, 0.026);
  tube(seat, pedal, 0.019);
  tube(rear, seat, 0.013);
  tube(rear, pedal, 0.014);
  tube(fork, bar, 0.014, dark);
  tube(seat, [-0.258, 1.194], 0.014, dark);
  b.box(-0.23, 1.206, 0, 0.223, 0.066, 0.138, 0x683620, "detail");
  b.box(0.354, 1.277, 0, 0.031, 0.032, 0.487, dark, "detail");
  b.pole(pedal[0], pedal[1], 0, 0.082, 0.056, dark, "detail", Math.PI / 2);
}

function retail(b, width, type, accent, trim, rand) {
  const bays = Math.round(width / 3.6);
  const step = (width - 0.54) / bays;
  b.box(0, 0.44, -0.065, width, 0.39, 0.21, dark);
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5 - bays / 2) * step;
    const door = i === Math.floor(bays / 2);
    b.plane(
      x,
      door ? 1.69 : 1.85,
      -0.08,
      step - 0.09,
      door ? 2.93 : 2.56,
      0xdee8ee,
      "shop",
      0,
      0,
      0,
      type * 2 + Math.floor(rand() * 2),
    );
    b.box(x - step * 0.5, 1.72, 0, 0.131, 2.96, 0.22, dark, "metal");
    b.box(x, 1.87, 0, 0.05, 2.61, 0.17, frame, "detail");
    if (door) {
      for (const s of [-1, 1]) b.pole(x + s * 0.095, 1.4, 0.11, 0.023, 0.47, cream, "metal");
    } else {
      b.box(x, 0.54, 0.06, step, 0.1, 0.43, trim);
    }
  }
  b.box(0, 3.72, 0, width, 0.98, 0.63, accent);
  b.box(0, 4.29, 0.14, width + 0.26, 0.16, 0.87, trim);
  b.plane(0, 3.74, 0.33, Math.min(width - 0.68, 8), 0.84, 0xffffff, "sign", 0, 0, 0, type);
  if (type % 2 === 0) {
    for (let i = 0; i < 2; i++)
      awningSection(b, (i - 0.5) * width * 0.5, width * 0.5 - 0.56, accent);
  } else {
    b.box(0, 3.11, 0.84, width - 0.6, 0.18, 2.1, trim);
    b.box(0, 3.09, 1.9, width - 0.6, 0.11, 0.03, accent, "detail");
    for (let x = 1; x < width - 1; x += 2.6) {
      b.box(x - width * 0.5, 2.992, 1.46, 0.47, 0.035, 0.15, 0xffe5af, "lamp");
    }
  }
  if (width > 14) {
    if (type === 0 || type === 1 || type === 4) {
      for (const s of [-1, 1]) b.at(s * 3.01, 0, 0.819, 0, () => bistro(b, accent));
    }
    if (type === 2 || type === 6 || type === 7)
      b.at(-3.176, 0, 0.56, 0.075, () => cycle(b, type === 7 ? 0xe88e27 : 0x31b5ac));
  }
  for (const s of [-1, 1]) {
    b.box(s * (width * 0.5 - 0.19), 2.23, 0, 0.38, 4.01, 0.57, trim);
    b.box(s * (width * 0.5 - 0.19), 0.52, 0, 0.43, 0.54, 0.65, accent);
  }
}

function awningSection(b, x, w, tint) {
  b.at(x, 0, 0, 0, () => awning(b, w, tint));
}

function facade(b, w, levels, type, front, rand) {
  const [wall, accent, trim] = facades[type];
  const modern = type === 3 || type === 5 || type === 7;
  const columns = Math.max(2, Math.round(w / (modern ? 3.25 : 3.05)));
  const bay = w / columns;
  b.box(0, 2.19, -0.48, w, 4.38, 0.7, front ? dark : wall);
  if (front) retail(b, w, type, accent, trim, rand);
  else {
    for (let col = 0; col < columns; col++) {
      const x = (col + 0.5 - columns / 2) * bay;
      b.plane(
        x,
        1.94,
        -0.116,
        bay - 0.58,
        2.52,
        0xdadfe2,
        "shop",
        0,
        0,
        0,
        type * 2 + Math.floor(rand() * 2),
      );
      b.box(x, 3.54, 0, bay - 0.26, 0.15, 0.54, accent);
    }
    b.box(0, 4.1, 0, w, 0.18, 0.61, trim);
  }
  const floorH = 3;
  const height = floorH * levels;
  b.box(0, 4.31 + height * 0.5, -0.22, w, height, 0.33, wall);
  // Alternating deep vertical piers and spandrel bands give the street
  // a coherent rhythm even beyond the distance at which frames are visible.
  for (let i = 0; i <= columns; i++) {
    const x = (i - columns * 0.5) * bay;
    const edge = i === 0 || i === columns;
    const width = edge ? 0.39 : modern ? 0.23 : 0.36;
    b.box(
      edge ? x - Math.sign(x) * 0.18 : x,
      4.31 + height * 0.5,
      0.018,
      width,
      height,
      0.25,
      edge ? trim : wall,
    );
  }
  for (let row = 0; row < levels; row++) {
    const y = 4.3 + row * floorH;
    b.box(0, y + 0.19, 0.048, w, 0.31, 0.27, modern ? accent : wall);
    if (modern || row === 0 || type === 0) b.box(0, y + 0.37, 0.055, w + 0.13, 0.11, 0.47, trim);
    for (let col = 0; col < columns; col++) {
      const x = (col + 0.5 - columns * 0.5) * bay;
      const balconyHere = front && !modern && row < 4 && (col + type) % 2 === 0;
      const winW = modern ? bay - 0.24 : bay * 0.6;
      const winH = modern ? 2.46 : balconyHere ? 2.14 : 1.82;
      const winY = y + (modern ? 1.67 : balconyHere ? 1.57 : 1.68);
      b.box(x, winY, 0.012, winW + 0.15, winH + 0.18, 0.15, modern ? dark : accent, "detail");
      b.plane(
        x,
        winY,
        0.099,
        winW,
        winH,
        modern ? 0xc8ebfd : 0xece4dc,
        "glass",
        0,
        0,
        0,
        Math.floor(rand() * 16),
      );
      if (!modern) {
        b.box(x, y + 2.72, 0.15, winW + 0.33, 0.12, 0.49, trim);
        b.box(x, winY - winH * 0.5 - 0.11, 0.15, winW + 0.25, 0.12, 0.45, trim);
      }
      if (balconyHere) balcony(b, x, y + 0.54, winW + 0.48, trim);
    }
  }
  b.box(0, 4.36 + height, 0.019, w, 0.34, 0.32, wall);
  b.box(0, 4.65 + height, 0.13, w + 0.31, 0.21, 0.65, trim);
  if (type === 0 || type === 4) {
    for (let j = 0; j < 3; j++)
      b.box(0, 4.78 + height + j * 0.163, 0.2, w + 0.16 - j * 0.08, 0.092, 0.4, accent);
  }
}

/** The shopfront is local +Z. Wrap the corners into both side streets. */
export function building(b, side, z, width, levels, type, rand) {
  const depth = 10 + rand() * 4;
  const offset = 7.67 + rand() * 0.8;
  const h = 4.36 + levels * 3;
  b.at(side * offset, 0, z, -side * Math.PI * 0.5, () => {
    b.box(0, h * 0.5, -depth * 0.5, width - 0.56, h, depth - 0.54, facades[type][0]);
    facade(b, width, levels, type, true, rand);
    // The road only approaches the near end. Continue the shop around the
    // corner and keep the far wall simpler inside the block.
    b.at(-side * width * 0.5, 0, -depth * 0.5, -side * Math.PI * 0.5, () => {
      facade(b, depth, levels, type, false, rand);
    });
    b.box(0, h + 0.08, -depth * 0.5, width + 0.28, 0.29, depth + 0.45, facades[type][2]);
    b.box(-width * 0.18, h + 1.09, -depth * 0.56, 3.35, 2.15, 3.83, 0xa0968c);
    b.box(-width * 0.18, h + 2.2, -depth * 0.56, 3.67, 0.2, 4.03, cream);
    b.box(width * 0.23, h + 0.45, -depth * 0.3, 2.28, 0.9, 1.28, frame, "metal");
    if (levels > 3) {
      b.pole(width * 0.18, h + 2.37, -depth * 0.44, 0.032, 4.8, frame, "metal");
      for (let i = 0; i < 4; i++)
        b.box(
          width * 0.18,
          h + 4 - i * 0.21,
          -depth * 0.44,
          1.82 - i * 0.3,
          0.025,
          0.03,
          dark,
          "detail",
        );
    }
    if (type === 3 || type === 5 || type === 4) {
      // An edge-on blade sign stays legible along the road.
      const x = -side * (width * 0.5 - 0.56),
        y = 7.32;
      for (const dy of [-1.58, 1.58]) b.box(x, y + dy, 1.07, 0.073, 0.087, 2.06, frame, "metal");
      b.box(x, y, 1.97, 0.285, 5.24, 0.936, dark);
      for (const s of [-1, 1]) {
        b.plane(
          x + 0.151 * s,
          y,
          1.97,
          5.15,
          0.91,
          0xffffff,
          "sign",
          0,
          (s * Math.PI) / 2,
          -Math.PI / 2,
          type === 3 ? 14 : type === 5 ? 13 : 15,
        );
        b.box(x, y, 1.97 + s * 0.48, 0.301, 5.22, 0.027, 0xffbd63, "lamp");
      }
    }
    // Stone planter beds run along the front of the shops.
    for (const s of [-1, 1]) {
      const x = s * (width * 0.5 - 1.9);
      b.shade(x, 0.234, 1.27, 4.6, 1.44);
      b.box(x, 0.49, 1.27, 2.92, 0.53, 0.72, facades[type][2]);
      b.box(x, 0.76, 1.27, 2.79, 0.044, 0.59, 0x483127, "detail");
      for (let i = -2; i <= 2; i++) agave(b, x + i * 0.546, 0.78, 1.27, 0.79 + rand() * 0.2, rand);
    }
  });
}

// At the end of a beach the backs of the next block are visible all the
// way to the water, especially from the top of a jump.
export function waterfront(b, type, rand) {
  const [wall, accent, trim] = facades[type];
  const width = 7.84;
  const levels = type % 2 ? 1 : 2;
  const h = 4.38 + levels * 3;
  b.at(24.96, 0, 2.63, Math.PI, () => {
    b.box(0, h * 0.5, -17.7, width - 0.42, h, 34.9, wall);
    facade(b, width, levels, type, true, rand);
    b.box(0, h + 0.09, -17.6, width + 0.16, 0.21, 35.39, trim);
    b.box(-0.51, h + 0.65, -3.5, 3.24, 1.22, 4.12, accent);
    b.box(-0.51, h + 1.27, -3.5, 3.51, 0.16, 4.28, trim);
    b.box(0, 0.115, 1.3, width + 0.19, 0.23, 2.58, trim);
  });
  b.box(19.5, 0.14, 0.15, 21.8, 0.28, 0.3, 0xcaba9c);
  for (let j = 0; j <= 12; j++) b.pole(8.61 + j * 1.81, 0.72, 0.178, 0.042, 0.92, dark);
  for (const height of [0.62, 1.16])
    b.box(19.46, height, 0.178, 21.84, 0.055, 0.068, dark, "metal");
  b.box(30.07, -0.26, 24, 0.51, 1, 48, 0xa79a83);
}

export function billboard(b, side, z, idx) {
  b.at(side * 8.69, 0, z, Math.PI + side * 0.37, () => {
    const steel = 0x4b585d;
    b.pole(0, 3.6, 0, 0.226, 7.2, steel);
    b.shade(0, 0.235, 0, 1.4, 1.4);
    for (const x of [-2.7, -1.35, 0, 1.35, 2.7])
      b.box(x, 7.84, 0, 0.084, 4.01, 0.17, steel, "metal");
    b.box(0, 6.17, 0, 7.22, 0.27, 0.33, steel, "metal");
    b.box(0, 8.02, 0.15, 7.59, 3.88, 0.2, dark);
    b.plane(0, 8.02, 0.261, 7.36, 3.68, 0xffffff, "poster", 0, 0, 0, idx % 2);
    b.box(0, 6.03, 0.55, 7.68, 0.082, 1.04, frame, "metal");
    for (const x of [-2.51, 0, 2.51]) {
      b.box(x, 6.17, 1.07, 0.49, 0.2, 0.12, dark, "metal", -0.48);
      b.box(x, 6.19, 0.992, 0.41, 0.15, 0.037, 0xffecc4, "lamp", -0.48);
    }
  });
}
