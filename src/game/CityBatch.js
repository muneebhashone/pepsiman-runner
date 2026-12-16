import * as THREE from "three";

// Static architecture is authored as dimensioned pieces. Write straight to a
// shared indexed buffer per surface and city block, without thousands of Mesh
// instances, duplicated materials, or per-frame local matrix updates.
const cube = new THREE.BoxGeometry();
const quad = new THREE.PlaneGeometry();
const unitPole = new THREE.CylinderGeometry(1, 1, 1, 10);
const color = new THREE.Color();
const matrix = new THREE.Matrix4();
const rotation = new THREE.Quaternion();
const angles = new THREE.Euler();
const v = new THREE.Vector3();
const scale = new THREE.Vector3();
const normalMatrix = new THREE.Matrix3();

export class CityBatch {
  constructor(surfaces) {
    this.surfaces = surfaces;
    this.batches = new Map();
    this.local = new THREE.Matrix4();
  }

  at(x, y, z, yaw, build) {
    const parent = this.local;
    this.local = new THREE.Matrix4().makeRotationY(yaw);
    this.local.setPosition(x, y, z).premultiply(parent);
    build();
    this.local = parent;
  }

  box(x, y, z, w, h, d, tint, surface = "stone", rx = 0, ry = 0, rz = 0) {
    this.add(cube, x, y, z, w, h, d, tint, surface, rx, ry, rz);
  }

  pole(x, y, z, r, h, tint, surface = "metal", rx = 0, rz = 0) {
    this.add(unitPole, x, y, z, r, h, r, tint, surface, rx, 0, rz);
  }

  plane(x, y, z, w, h, tint, surface, rx = 0, ry = 0, rz = 0, tile = 0) {
    this.add(quad, x, y, z, w, h, 1, tint, surface, rx, ry, rz, tile);
  }

  shade(x, y, z, w, d) {
    this.plane(x, y, z, w, d, 0x232022, "contact", -Math.PI / 2);
  }

  add(geometry, x, y, z, w, h, d, tint, surface, rx = 0, ry = 0, rz = 0, tile = 0) {
    const material = this.surfaces[surface];
    let batch = this.batches.get(material);
    if (!batch) {
      batch = { position: [], normal: [], color: [], uv: [], index: [] };
      this.batches.set(material, batch);
    }
    const base = batch.position.length / 3;
    const { position, normal, uv, color: paint } = geometry.attributes;
    const { cols = 1, rows = 1, groundAO = false } = material.userData;
    const u = tile % cols,
      t = rows - 1 - Math.floor(tile / cols);
    rotation.setFromEuler(angles.set(rx, ry, rz));
    matrix.compose(v.set(x, y, z), rotation, scale.set(w, h, d)).premultiply(this.local);
    normalMatrix.getNormalMatrix(matrix);
    color.set(tint);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix);
      batch.position.push(v.x, v.y, v.z);
      let ao = groundAO ? 0.54 + 0.46 * Math.min(1, Math.max(0, v.y - 0.12) * 0.67) : 1;
      v.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix);
      batch.normal.push(v.x, v.y, v.z);
      if (v.y < -0.2) ao *= 0.62;
      batch.color.push(
        Math.round(255 * color.r * ao * (paint ? paint.getX(i) : 1)),
        Math.round(255 * color.g * ao * (paint ? paint.getY(i) : 1)),
        Math.round(255 * color.b * ao * (paint ? paint.getZ(i) : 1)),
      );
      batch.uv.push((u + uv.getX(i)) / cols, (t + uv.getY(i)) / rows);
    }
    if (geometry.index) {
      const indices = geometry.index.array;
      for (let i = 0; i < indices.length; i++) batch.index.push(base + indices[i]);
    } else {
      for (let i = 0; i < position.count; i++) batch.index.push(base + i);
    }
  }

  finish(parent) {
    for (const [material, batch] of this.batches) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(batch.position, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(batch.normal, 3));
      geo.setAttribute("color", new THREE.Uint8BufferAttribute(batch.color, 3, true));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(batch.uv, 2));
      geo.setIndex(batch.index);
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = material.name;
      if (material === this.surfaces.pool) mesh.layers.set(1);
      mesh.castShadow = !!material.userData.casts;
      if (material.userData.shadowMaterial)
        mesh.customDepthMaterial = material.userData.shadowMaterial;
      mesh.receiveShadow = true;
      parent.add(mesh);
    }
    this.batches.clear();
    return parent;
  }
}
