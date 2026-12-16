import * as THREE from "three";
import { batchStatic, canvasTexture, globe, seeded } from "./Art.js";

// The label wraps the full circumference. The front meridian is UV .5, so
// reflections and lettering stay on the aluminum when the can tilts.
function label() {
  return canvasTexture(1024, 512, (ctx, w, h) => {
    const blue = ctx.createLinearGradient(0, 0, w * 0.22, h);
    blue.addColorStop(0, "#16aeff");
    blue.addColorStop(0.29, "#0076ee");
    blue.addColorStop(0.73, "#003ece");
    blue.addColorStop(1, "#002262");
    ctx.fillStyle = blue;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 3;
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      ctx.arc(512, 201, 148 + i * 9, 0, 2 * Math.PI);
      ctx.strokeStyle = "rgba(188,228,255,.12)";
      ctx.stroke();
    }
    ctx.fillStyle = "#fffffe";
    ctx.beginPath();
    ctx.arc(512, 204, 134, 0, Math.PI * 2);
    ctx.fill();
    globe(ctx, 512, 204, 128);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "900 71px Barlow, Arial, sans-serif";
    ctx.fillText("PEPSI", 512, 402, 240);
    ctx.font = "bold 14px Barlow, Arial, sans-serif";
    ctx.fillText("330 mL", 512, 436);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 47, w, 3);
    ctx.fillRect(0, 458, w, 5);
    ctx.fillStyle = "#fa1038";
    ctx.fillRect(0, 463, w, 9);
    const random = seeded(302);
    for (const x of [120, 805]) {
      ctx.fillStyle = "#ffffffa0";
      for (let line = 0; line < 37; line++) ctx.fillRect(x, 92 + line * 8, 54 + random() * 50, 3);
    }
    // Fine, directional glints from condensation.
    for (let i = 0; i < 500; i++) {
      const x = random() * w,
        y = 50 + random() * 400;
      const r = 0.6 + random() ** 4 * 4;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fillStyle = "#00234825";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y + 0.4 * r, r * 0.6, 0, Math.PI);
      ctx.fillStyle = "#eeffffab";
      ctx.fill();
    }
  });
}

function surface(points, material) {
  const geometry = new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    32,
  );
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, position.getY(i) / 0.78 + 0.5);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  return mesh;
}

let template;
export function makeCan() {
  if (template) return template.clone();
  const root = new THREE.Group();
  const ink = label();
  const blue = new THREE.MeshStandardMaterial({
    map: ink,
    metalness: 0.46,
    roughness: 0.26,
    emissiveMap: ink,
    emissive: 0xffffff,
    emissiveIntensity: 0.54,
  });
  const silver = new THREE.MeshStandardMaterial({
    color: 0xefefed,
    metalness: 0.83,
    roughness: 0.24,
    emissive: 0x8194a6,
    emissiveIntensity: 0.38,
  });
  root.add(
    surface(
      [
        [0.181, -0.36],
        [0.195, -0.352],
        [0.221, -0.327],
        [0.228, -0.311],
        [0.23, -0.298],
        [0.23, 0.28],
        [0.228, 0.3],
        [0.219, 0.321],
        [0.197, 0.345],
        [0.194, 0.361],
      ],
      blue,
    ),
  );
  root.add(
    surface(
      [
        [0, -0.35],
        [0.14, -0.35],
        [0.158, -0.378],
        [0.174, -0.386],
        [0.185, -0.38],
        [0.185, -0.358],
      ],
      silver,
    ),
  );
  root.add(
    surface(
      [
        [0.192, 0.356],
        [0.201, 0.36],
        [0.204, 0.372],
        [0.199, 0.386],
        [0.184, 0.387],
        [0.178, 0.375],
        [0.175, 0.348],
        [0.163, 0.343],
        [0.155, 0.363],
        [0, 0.363],
      ],
      silver,
    ),
  );
  const tab = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.012, 6, 16), silver);
  tab.position.set(0, 0.376, -0.02);
  tab.rotation.x = -Math.PI / 2;
  tab.scale.y = 1.58;
  root.add(tab);
  template = batchStatic(root);

  const light = canvasTexture(64, 128, (ctx, w, h) => {
    ctx.scale(1, 2);
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "#b7faff");
    gradient.addColorStop(0.42, "#63dfff8a");
    gradient.addColorStop(0.68, "#3fcaff29");
    gradient.addColorStop(1, "#2095ff00");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h / 2);
  });
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.62),
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      map: light,
      opacity: 0.78,
    }),
  );
  halo.rotation.y = Math.PI;
  halo.position.z = 0.1;
  template.add(halo);
  return template.clone();
}
