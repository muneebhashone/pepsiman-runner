import * as THREE from "three";
import { CityBatch } from "./CityBatch.js";

const red = 0xd3342e,
  ivory = 0xfff3d7,
  navy = 0x223e54;
const TAU = 2 * Math.PI;
const radius = 10.3,
  count = 20;
const node = new THREE.Object3D();

function deck(b) {
  const lumber = 0x826b52;
  b.box(0, -13.73, 0, 36, 0.61, 7.42, lumber, "detail");
  for (const s of [-1, 1]) {
    b.box(0, -13.31, s * 3.61, 36, 0.23, 0.2, ivory, "detail");
    b.box(0, -12.44, s * 3.61, 36, 0.072, 0.091, ivory, "detail");
    for (let i = 0; i < 12; i++) {
      const x = -16.25 + 3 * i;
      b.pole(x, -15.6, s * 3.25, 0.23, 4.8, lumber, "detail");
      b.pole(x, -12.88, s * 3.61, 0.048, 1.29, ivory, "detail");
      if (i < 11) b.box(x + 1.5, -15.74, s * 3.25, 0.11, 4.45, 0.18, lumber, "detail", 0, 0, 0.81);
    }
    // Triangular trusses carry the wheel independently of the pier railing.
    for (const x of [-1, 1]) {
      b.pole(x * 2.48, -6.61, s * 1.75, 0.237, 14.38, ivory, "detail", 0, x * 0.36);
      b.pole(x * 2.62, -12.83, s * 1.75, 0.18, 5.74, red, "detail", 0, Math.PI / 2);
    }
  }
  b.pole(0, 0, 0, 0.92, 3.97, red, "detail", Math.PI / 2);
  b.pole(0, 0, 0, 0.62, 4.07, ivory, "detail", Math.PI / 2);
  b.pole(0, 0, 0, 0.34, 4.19, navy, "detail", Math.PI / 2);
  for (const x of [-14, 14]) {
    b.box(x, -12.1, 0, 4.4, 2.65, 4.2, ivory, "detail");
    b.box(x, -11.97, 0, 4.45, 1.52, 4.25, navy, "detail");
    for (const s of [-1, 1]) b.box(x, -10.42, s * 1.18, 4.95, 0.21, 2.76, red, "detail", s * 0.43);
    b.pole(x, -8.96, 0, 0.034, 2.92, ivory, "detail");
    b.box(x + 0.59, -7.86, 0.01, 1.23, 0.66, 0.028, red, "detail");
  }
}

function rim(materials) {
  const b = new CityBatch(materials);
  for (const side of [-1, 1]) {
    for (const r of [radius, radius - 1.24, radius * 0.44]) {
      const ring = new THREE.TorusGeometry(r, r < 6 ? 0.06 : 0.104, 6, 64);
      b.add(ring, 0, 0, side * 1.11, 1, 1, 1, r === radius ? red : ivory, "detail");
      ring.dispose();
    }
    for (let i = 0; i < count; i++) {
      const theta = (i * TAU) / count;
      const x = Math.sin(theta),
        y = Math.cos(theta),
        z = side * 1.11;
      b.box(
        radius * 0.5 * x,
        radius * 0.5 * y,
        z,
        0.088,
        radius,
        0.091,
        ivory,
        "detail",
        0,
        0,
        -theta,
      );
      b.box(
        (radius - 0.62) * x,
        (radius - 0.62) * y,
        z,
        0.064,
        1.99,
        0.052,
        ivory,
        "detail",
        0,
        0,
        0.82 - theta,
      );
      b.box(radius * x, radius * y, z, 0.24, 0.24, 0.13, 0xffedaf, "lamp");
      if (side === 1) b.pole(radius * x, radius * y, 0, 0.068, 2.44, navy, "detail", Math.PI / 2);
    }
  }
  return b.finish(new THREE.Group());
}

function gondolas(materials) {
  const b = new CityBatch(materials);
  b.box(0, -1.23, 0, 1.53, 0.56, 1.67, 0xffffff, "detail");
  b.box(0, -0.647, 0, 1.39, 0.66, 1.53, 0x394657, "detail");
  b.box(0, -0.253, 0, 1.59, 0.16, 1.76, ivory, "detail");
  b.box(0, -0.1, 0, 0.19, 0.32, 1.01, navy, "detail");
  const cabin = b.finish(new THREE.Group()).children[0];
  const fleet = new THREE.InstancedMesh(cabin.geometry, cabin.material, count);
  fleet.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fleet.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius + 2.5);
  const paint = [0xff433a, 0xffca35, 0x0fc9e6, 0xffffff];
  for (let i = 0; i < count; i++) fleet.setColorAt(i, new THREE.Color(paint[i % paint.length]));
  return fleet;
}

export function makePier(materials) {
  const group = new THREE.Group();
  const b = new CityBatch(materials);
  deck(b);
  b.finish(group);
  const wheel = rim(materials),
    seats = gondolas(materials);
  group.add(wheel, seats);
  group.position.set(40.5, 16.9, 32);
  group.rotation.y = 0.24;
  function update(t) {
    wheel.rotation.z = -t * 0.106;
    for (let i = 0; i < count; i++) {
      const angle = (i * TAU) / count - wheel.rotation.z;
      node.position.set(Math.sin(angle) * radius, Math.cos(angle) * radius, 0);
      node.rotation.z = Math.sin(3 * angle + t * 0.62) * 0.045;
      node.updateMatrix();
      seats.setMatrixAt(i, node.matrix);
    }
    seats.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { group, update };
}
