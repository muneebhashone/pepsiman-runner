import assert from "node:assert/strict";
import * as THREE from "three";
import { loadRunner } from "./runner-fixture.mjs";
import { Player } from "../src/game/Player.js";
import { Collectibles } from "../src/game/Collectibles.js";
import { Obstacles } from "../src/game/Obstacles.js";
import { Graphics } from "../src/game/Graphics.js";
import { FX } from "../src/game/FX.js";

// Run all transforms, skinning and geometry generation. Only Canvas2D drawing
// is replaced here. WebGL rendering is checked separately in the browser.
const paint = new Proxy(
  {},
  {
    get: (_, key) => (String(key).includes("Gradient") ? () => ({ addColorStop() {} }) : () => {}),
  },
);
globalThis.document = { createElement: () => ({ getContext: () => paint }) };
const scene = new THREE.Scene();
const model = await loadRunner();
const body = model.getObjectByName("Suit");
assert.ok(body.isSkinnedMesh);
const { position, skinIndex, skinWeight } = body.geometry.attributes;
assert.equal(position.count, skinWeight.count);
assert.equal(position.count, skinIndex.count);
const weights = new THREE.Vector4();
for (let i = 0; i < position.count; i++) {
  weights.fromBufferAttribute(skinWeight, i);
  assert.ok(Math.abs(weights.manhattanLength() - 1) < 0.005, "skin weights must sum to one");
  for (let j = 0; j < skinIndex.itemSize; j++) {
    assert.ok(skinIndex.getComponent(i, j) < body.skeleton.bones.length, "invalid bone reference");
  }
}
const player = new Player(scene, model);
const bounds = new THREE.Box3();
function measure() {
  scene.updateMatrixWorld(true);
  body.skeleton.update();
  bounds.setFromObject(model, true);
  assert.ok(Number.isFinite(bounds.min.y + bounds.max.y));
  assert.ok(bounds.min.y > -0.035, "animation passed below the pavement at " + bounds.min.y);
  return bounds;
}
let contacts = 0;
for (let i = 0; i < 32; i++) {
  player.runPhase = (i * Math.PI) / 16;
  player.update(0);
  const { min, max } = measure();
  if (min.y < 0.06) contacts++;
  assert.ok(max.y > 2.1 && max.y < 2.57);
}
assert.ok(contacts >= 8 && contacts < 32, "stride needs both ground and flight phases");
for (const phase of [0, 0.79, 1.61, 2.45, 3.2, 4.4, 5.1, 6.19]) {
  player.reset();
  player.runPhase = phase;
  player.trySlide();
  for (let i = 0; i < 32; i++) {
    player.update(1 / 30);
    if (i > 6 && i < 18) continue;
    const { max } = measure();
    if (i === 6 || i === 18) assert.ok(max.y < 0.86, "slide height must clear the gate");
  }
}
player.reset();
player.tryJump();
for (let i = 0; i < 24; i++) {
  player.update(1 / 30);
  const { min } = measure();
  if (i === 10) assert.ok(min.y > 1.9, "jump must clear the barrier");
}
player.kill();
player.update(0.5);
assert.ok(measure().max.y < 1.1);
console.log("PASS skin weights, stride, slide, jump, and fall bounds on the bundled runner");

const obstacles = new Obstacles(scene);
const barrel = obstacles._acquire("barrel", 1, 16);
for (let i = 0; i < 20; i++) {
  barrel.mesh.children[0].rotation.x = i * 0.32;
  bounds.setFromObject(barrel.mesh, true);
  assert.ok(bounds.min.y > -0.01 && bounds.min.y < 0.02);
  assert.ok(bounds.max.y < 0.91);
}
// A recycled warning needs to lose the cross after a blocking truck.
obstacles.reset();
const truck = obstacles._acquire("truck", 1, 11);
obstacles.update(1 / 60, 0, 25);
assert.equal(truck.chevrons[0].geometry, obstacles._geo.closed);
assert.ok(truck.chevrons[0].visible);
obstacles.reset();
const rail = obstacles._acquire("rail", 1, 11);
obstacles.update(1 / 60, 0, 25);
assert.equal(rail.chevrons[0].geometry, obstacles._geo.chevron);
assert.ok(rail.chevrons[0].visible);
const down = rail.chevrons[0].rotation.z;
obstacles.reset();
const hurdle = obstacles._acquire("barrier", 1, 11);
obstacles.update(1 / 60, 0, 25);
assert.equal(hurdle.chevrons[0].geometry, obstacles._geo.chevron);
assert.equal(Math.abs(hurdle.chevrons[0].rotation.z - down), Math.PI);
console.log("PASS distinct jump, slide and blocked-lane cues on pooled warnings");

const pickups = new Collectibles(scene);
pickups.reset();
const can = pickups.items[0].mesh;
const other = pickups.items[1].mesh;
assert.equal(can.children[0].geometry, other.children[0].geometry);
pickups._setCanOpacity(can, 0.1);
assert.equal(other.children[0].material.opacity, 1);
pickups.reset(false);
assert.equal(pickups.items.length, 0);
assert.equal(pickups.pool.length, 64);
assert.equal(can.children[0].material.opacity, 1);
pickups.spawnGreedTrail(42, 1, "jump");
pickups.nextZ = 200;
pickups.update(1 / 60, 0, 0, 0, 20, 1);
assert.ok(
  Math.max(...pickups.items.map((it) => it.mesh.position.y)) > 2.7,
  "preserve the arc through a pickup update",
);
console.log("PASS rolling axle, pickup arcs and shared geometry with independent fades");

const fx = new FX(scene);
const original = fx.mesh.geometry;
const p = new THREE.Vector3(0, 0.08, 0);
player.reset();
for (let frame = 0; frame < 150; frame++) {
  fx.smashBurst(p);
  fx.canPop(p, 5);
  fx.update(1 / 120, player, 0.8, true);
  assert.ok(fx.count <= fx.pool.length);
  assert.equal(fx.count, fx.mesh.geometry.instanceCount);
  assert.equal(fx.mesh.geometry, original);
}
fx.update(1, player, 0.1, false);
assert.equal(fx.count, 0);
assert.equal(fx.mesh.visible, false);
fx.reset();
console.log("PASS fixed particle budget and expiry without GPU resource churn");
delete globalThis.document;

const desktop = { cores: 10, coarse: false };
const settings = new Graphics("auto", desktop);
assert.equal(settings.compact, false);
assert.ok(settings.pixelRatio(1280, 720, 2) === 1.5);
const ratio = settings.pixelRatio(3840, 2160, 2);
assert.ok(ratio * ratio * 3840 * 2160 <= 4200000.1);
const sample = (fps, seconds) => {
  let changes = 0;
  for (let i = 0; i < fps * seconds; i++) if (settings.sample(1 / fps)) changes++;
  return changes;
};
assert.equal(sample(30, 1), 0, "a short hitch must not resize the drawing buffer");
assert.equal(sample(30, 10), 2);
assert.equal(settings.scale, 0.7);
assert.equal(sample(60, 10), 0, "wait for sustained recovery");
assert.equal(sample(60, 24), 2);
assert.equal(settings.scale, 1);
settings.select("performance");
assert.ok(settings.compact);
assert.equal(settings.pixelRatio(1200, 800, 2), 1);
assert.equal(sample(20, 10), 0);
settings.select("quality");
assert.equal(settings.compact, false);
assert.equal(settings.pixelRatio(1280, 720, 3), 2);
assert.equal(sample(30, 10), 0);
for (const device of [
  { cores: 8, coarse: true },
  { cores: 4, coarse: false },
]) {
  const fallback = new Graphics("invalid", device);
  assert.equal(fallback.mode, "auto");
  assert.equal(fallback.compact, true);
}
console.log("PASS graphics presets, pixel limits, and adaptive resolution recovery");
