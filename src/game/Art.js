import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function seeded(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTexture(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function globe(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.fillStyle = "#ec2337";
  ctx.beginPath();
  ctx.moveTo(-r, -r);
  ctx.lineTo(r, -r);
  ctx.lineTo(r, -r * 0.3);
  ctx.bezierCurveTo(r * 0.15, r * 0.3, -r * 0.25, -r * 0.15, -r, r * 0.1);
  ctx.fill();
  ctx.fillStyle = "#0054d6";
  ctx.beginPath();
  ctx.moveTo(-r, r * 0.42);
  ctx.bezierCurveTo(-r * 0.1, r * 0.06, r * 0.24, r * 0.58, r, r * 0.02);
  ctx.lineTo(r, r);
  ctx.lineTo(-r, r);
  ctx.fill();
  ctx.restore();
}

let logoTexture;
export function logoMap() {
  return (logoTexture ??= canvasTexture(256, 256, (ctx) => globe(ctx, 128, 128, 125)));
}

/** Batch static props by material while preserving their shadow behavior. */
export function batchStatic(root) {
  root.updateMatrixWorld(true);
  const batches = new Map(),
    sources = [];
  root.traverse((mesh) => {
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const key = mesh.material.uuid + mesh.castShadow;
    if (!batches.has(key))
      batches.set(key, {
        material: mesh.material,
        shadow: mesh.castShadow,
        geometries: [],
      });
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    if (!geo.attributes.uv)
      geo.setAttribute(
        "uv",
        new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2),
      );
    batches.get(key).geometries.push(geo);
    sources.push(mesh);
  });
  for (const mesh of sources) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  for (const { material, shadow, geometries } of batches.values()) {
    const geometry = mergeGeometries(geometries);
    if (!geometry) throw new Error("Unable to batch geometry");
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    root.add(mesh);
    geometries.forEach((g) => g.dispose());
  }
  return root;
}

// Pool entries and repeated city blocks share GPU objects. Walk invisible
// children as well, and release each shared resource once on game teardown.
// Render targets and private uniforms belong to the passes that created them.
export function disposeArt(scene, templates) {
  const resources = new Set();
  function surface(material) {
    if (!material || resources.has(material)) return;
    resources.add(material);
    for (const value of Object.values(material)) {
      if (value?.isTexture && !value.isRenderTargetTexture) resources.add(value);
    }
  }
  for (const root of [scene, ...templates]) {
    root.traverse((node) => {
      if (node.skeleton) resources.add(node.skeleton);
      if (node.geometry) resources.add(node.geometry);
      if (Array.isArray(node.material)) node.material.forEach(surface);
      else surface(node.material);
      surface(node.customDepthMaterial);
    });
  }
  if (logoTexture) resources.add(logoTexture);
  for (const resource of resources) resource.dispose();
  scene.environment = null;
  scene.clear();
}
