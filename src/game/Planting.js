import * as THREE from "three";
import { canvasTexture, seeded } from "./Art.js";

function leafletMap() {
  const rand = seeded(171);
  return canvasTexture(512, 192, (ctx) => {
    // Each curved leaflet separates at the tip. Both the colour pass and
    // directional shadow use this cutout, including the gaps between leaves.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 52; i++) {
        const t = i / 52,
          x = 8 + t * 476,
          y = 96;
        const width =
          (0.74 + rand() * 0.23) * (14 + Math.sin(t * Math.PI) ** 0.64 * 76) * (1 - 0.36 * t);
        const reach = (0.78 + rand() * 0.24) * Math.min(502 - x, 33 + 58 * t);
        const shade = Math.floor(48 + rand() * 40);
        ctx.fillStyle =
          i < 3 || rand() < 0.05
            ? "#a1894c"
            : `rgb(${shade + 10},${shade + 62},${Math.round(shade * 0.57)})`;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(
          x + reach * 0.35,
          y + width * side * 0.82,
          x + reach,
          y + width * side,
        );
        ctx.quadraticCurveTo(x + reach * 0.54, y + width * side * 0.84, x + 12 + rand() * 5, y);
        ctx.fill();
        ctx.strokeStyle = "#c4db7a64";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(x + 6, y);
        ctx.quadraticCurveTo(
          x + reach * 0.49,
          y + width * side * 0.85,
          x + reach,
          y + width * side,
        );
        ctx.stroke();
      }
    }
    ctx.fillStyle = "#91a644";
    ctx.beginPath();
    ctx.moveTo(0, 91);
    ctx.lineTo(512, 96);
    ctx.lineTo(0, 101);
    ctx.fill();
  });
}

function barkMap() {
  const rand = seeded(271);
  const tex = canvasTexture(128, 512, (ctx, w, h) => {
    ctx.fillStyle = "#c0a383";
    ctx.fillRect(0, 0, w, h);
    for (let j = 0; j < 36; j++) {
      const y = (j / 36) * h;
      ctx.fillStyle = j % 2 ? "#35261d32" : "#67472955";
      ctx.fillRect(0, y, w, 11);
      for (let k = 0; k < 15; k++) {
        const x = k * 9;
        ctx.fillStyle = `rgba(41,33,21,${0.3 + rand() * 0.4})`;
        ctx.fillRect(x, y + rand() * 3, 10, 1 + rand() * 4);
        ctx.fillStyle = "#fff1bc66";
        ctx.fillRect(x, y + 6 + rand() * 2, 9, 1 + rand());
      }
    }
    for (let i = 0; i < 1700; i++) {
      ctx.fillStyle = rand() < 0.4 ? "#ffedc830" : "#261c1330";
      ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 3, rand() * 6);
    }
  });
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.y = 1.8;
  return tex;
}

export function palmMaterials(wind) {
  const bark = new THREE.MeshStandardMaterial({
    map: barkMap(),
    roughness: 0.96,
    vertexColors: true,
  });
  const foliage = leafletMap();
  const leaves = new THREE.MeshLambertMaterial({
    map: foliage,
    side: THREE.DoubleSide,
    alphaTest: 0.34,
    vertexColors: true,
    emissive: 0x35512a,
    emissiveMap: foliage,
  });
  // The ribs flex more towards the tip. Reuse the deformation in the shadow
  // pass to keep the shade on the tarmac attached to the moving fronds.
  const sway = (shader) => {
    shader.uniforms.wind = wind;
    shader.vertexShader =
      "uniform float wind;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        /* glsl */ `
      #include <begin_vertex>
      float phase=position.x*.64+position.z*.23;
      float breeze=sin(phase+wind*1.12)*.081+.04*cos(wind*2.7-position.z*.54);
      transformed.xz+=vec2(.83,.58)*breeze*uv.x*uv.x;
      transformed.y+=uv.x*(.4*abs(breeze)+.068*sin(phase*2.3+wind*2.2));
    `,
      );
  };
  leaves.onBeforeCompile = sway;
  const depth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: foliage,
    alphaTest: leaves.alphaTest,
    side: THREE.DoubleSide,
  });
  depth.onBeforeCompile = sway;
  leaves.userData.shadowMaterial = depth;
  const planting = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.75,
  });
  for (const m of [leaves, bark, planting]) m.userData.casts = true;
  return { leaves, bark, planting };
}

function blade(arch, curl, narrow = false) {
  const verts = [],
    colors = [],
    uv = [],
    indices = [];
  const steps = narrow ? 4 : 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      y = arch * t - curl * t * t;
    const width = narrow ? 0.1 * Math.sin(t * Math.PI) ** 0.7 : 0.2;
    for (let j = 0; j < 3; j++) {
      const ridge = j === 1;
      const dy = ridge ? 0 : width * (0.3 + 0.37 * t);
      verts.push(t, y - dy, (j - 1) * width);
      uv.push(t, j * 0.5);
      const c = (0.42 + t * 0.56) * (ridge ? 1 : 0.86);
      colors.push(c, c, c);
      if (i && j < 2) {
        const n = i * 3 + j;
        indices.push(n - 3, n - 2, n, n - 2, n + 1, n);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
const fronds = [blade(1.36, 0.68), blade(0.87, 0.72), blade(0.58, 0.91), blade(0.21, 1.23)];
const blades = [blade(2.5, 1, true), blade(1.2, 0.96, true)];
const crown = new THREE.IcosahedronGeometry(1, 0);
const stem = new THREE.CylinderGeometry(0.118, 0.214, 1, 9, 8);
for (let i = 0; i < stem.attributes.position.count; i++) {
  const p = stem.attributes.position,
    t = p.getY(i) + 0.5;
  const bulb = 1 + 0.47 * Math.exp(-t * 27) + 0.36 * Math.exp(-(1 - t) * 19);
  p.setXYZ(i, p.getX(i) * bulb + 0.64 * t * t, t, p.getZ(i) * bulb);
}
// The curved trunk is stored at adult height for correct normals.
stem.scale(1, 8, 1);
stem.computeVertexNormals();

export function palm(b, x, y, z, rand, height = 7) {
  const size = 0.78 + rand() * 0.42,
    yaw = rand() * Math.PI * 2;
  const xc = x + 0.64 * size * Math.cos(yaw),
    zc = z - 0.64 * size * Math.sin(yaw);
  b.add(stem, x, y, z, size, height / 8, size, 0xfff8ea, "bark", 0, yaw);
  b.add(crown, xc, y + height - 0.19, zc, 0.32, 0.61, 0.32, 0x644627, "planting");
  b.shade(x, y + 0.024, z, 1.88, 1.88);
  for (let i = 0; i < 18; i++) {
    const tier = i < 3 ? 0 : i < 8 ? 1 : i < 15 ? 2 : 3;
    const a = yaw + i * 2.39996 + rand() * 0.21;
    const length = (tier === 0 ? 1.3 : tier === 3 ? 1.57 : 2.93) * size * (0.8 + rand() * 0.35);
    const tint = tier === 3 ? 0xba984e : [0xfff5ab, 0xbed590, 0xd9eaaf, 0xb1ca77][i % 4];
    b.at(xc, y + height, zc, a, () => {
      b.add(
        fronds[tier],
        0,
        0,
        0,
        length,
        length,
        size * 3.44,
        tint,
        "leaves",
        (rand() - 0.5) * 1.33,
        0,
        (rand() - 0.5) * 0.34,
      );
    });
  }
}

export function agave(b, x, y, z, size, rand) {
  for (let i = 0; i < 12; i++) {
    const s = size * (i < 5 ? 0.52 : 1) * (0.65 + rand() * 0.4);
    b.add(
      blades[i < 5 ? 0 : 1],
      x,
      y,
      z,
      s,
      s,
      s,
      [0x497738, 0x597749, 0x87ae50, 0x6ca266][i % 4],
      "planting",
      0,
      i * 2.4 + rand() * 0.3,
      rand() * 0.4,
    );
  }
}
