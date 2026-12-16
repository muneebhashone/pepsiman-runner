import * as THREE from "three";
import { WORLD } from "./constants.js";
import { seeded } from "./Art.js";
import { Daylight } from "./Daylight.js";
import { Reflection } from "./Reflection.js";
import { roadMaterial } from "./Road.js";
import { makePier } from "./Pier.js";
import { coast } from "./Coast.js";
import { citySurfaces } from "./CitySurfaces.js";
import { CityBatch } from "./CityBatch.js";
import { building, billboard, waterfront } from "./Architecture.js";
import { beach, streetscape, sideStreet } from "./Boulevard.js";

const LENGTH = WORLD.blockLength;
const VARIANTS = 6;
const VISIBLE = 5;
const styles = [
  [0, 2, 1, 4, 6, 5],
  [7, 3, 5, 1, 3, 7],
  [4, 6, 0, 3, 1, 2],
];

/** Sequential blocks wrap behind the camera. A district change appears in
 * the distance before its light and atmosphere reach the player. */
export class World {
  constructor(scene, art, renderer, compact) {
    this.scene = scene;
    this.roadTextures = { asphalt: art.asphalt, normal: art.normal };
    this.daylight = new Daylight(scene, art, compact);
    this.reflection = compact ? null : new Reflection();
    this.roadMat = roadMaterial(art, this.reflection);
    this.roads = [];
    this.roadGeo = new THREE.PlaneGeometry(WORLD.roadWidth, LENGTH);
    this.horizon = coast(this.daylight.dusk, this.daylight.direction);
    this.surfaces = citySurfaces(art, this.horizon.time);
    this.pier = makePier(this.surfaces);
    this.scene.add(this.horizon.root);
    this.segments = [];
    for (let zone = 0; zone < styles.length; zone++) {
      for (let i = 0; i < VARIANTS; i++) {
        const group = this._block(i, zone);
        scene.add(group);
        this.segments.push(group);
      }
    }
    this.reset();
    this.daylight.capture(renderer, () => {
      const hotel = 1410;
      this.setZoneLevel(2);
      this.daylight.update(hotel, 2, 1);
      this.update(hotel);
      return hotel;
    });
    this.reset();
    for (const road of this.roads) road.layers.set(1);
  }

  _block(i, zone) {
    const group = new THREE.Group();
    const rand = seeded(1917 + i * 59 + zone * 901);
    const b = new CityBatch(this.surfaces);
    const road = new THREE.Mesh(this.roadGeo, this.roadMat);
    road.receiveShadow = true;
    road.position.z = LENGTH / 2;
    road.rotation.x = -Math.PI / 2;
    group.add(road);
    this.roads.push(road);
    const coastal = zone === 0 ? i !== 3 : zone === 2 && i % 3 === 1;
    streetscape(b, i, zone, rand, LENGTH, coastal);
    for (const side of [-1, 1]) {
      if (side === 1 && coastal) {
        beach(b, i, rand, LENGTH);
        continue;
      }
      const downtown = zone === 1;
      const type = styles[zone][(i + (side > 0 ? 2 : 0)) % VARIANTS];
      const levels = () => 1 + Math.floor(rand() * (downtown ? 6 : 3)) + (downtown ? 3 : 0);
      // Side streets extend to a second, lower-detail row of buildings.
      b.box(side * 19, -0.094, LENGTH / 2, 24, 0.18, LENGTH, 0x686765);
      const facesBeach =
        side === 1 && (zone === 0 || (zone === 1 && i === 0) || (zone === 2 && i % 3 === 2));
      if (facesBeach) waterfront(b, (type + 2) % 8, seeded(219 + i + zone * 94));
      else b.box(side * 24, 5, 19.5, 6, 10, 37, 0xb9b6a9);
      building(b, side, 9.6, 16.1, levels(), type, rand);
      building(b, side, 27.9, 16.8, levels(), (type + 3) % 8, rand);
      if (i % 2) building(b, side, 42, 11.5, levels(), (type + 1) % 8, rand);
      else sideStreet(b, side, i, zone);
    }
    if (zone === 0 && i === 1) group.add(this.pier.group);
    if ((zone === 0 && (i === 2 || i === 5)) || (zone === 2 && i === 4)) billboard(b, 1, 12, i);
    return b.finish(group);
  }

  update(playerZ, dt = 1 / 60) {
    this.horizon.time.value += dt;
    this.horizon.root.position.z = playerZ;
    const start = Math.floor((playerZ - 18) / LENGTH);
    for (const section of this.segments) section.visible = false;
    for (let n = start; n < start + VISIBLE; n++) {
      const zone = Math.max(0, Math.floor(((n + 0.5) * LENGTH) / 600)) % styles.length;
      const group = this.segments[zone * VARIANTS + THREE.MathUtils.euclideanModulo(n, VARIANTS)];
      group.position.z = n * LENGTH;
      group.visible = true;
    }
    if (this.pier.group.parent.visible) this.pier.update(this.horizon.time.value);
    this.daylight.update(playerZ, this.zone, 1 - Math.exp(-dt * 0.54));
    const dusk = this.daylight.dusk.value;
    this.surfaces.pool.opacity = 0.13 * dusk * dusk;
    this.surfaces.pool.visible = dusk > 0.15;
    this.surfaces.lamp.color.setRGB(0.92 + 3 * dusk, 0.87 + 1.48 * dusk, 0.84 + 0.6 * dusk);
    this.surfaces.shop.emissiveIntensity = 0.33 + 1.07 * dusk;
    this.surfaces.glass.emissiveIntensity = 0.22 + 1.46 * dusk;
    this.surfaces.poster.emissiveIntensity = 0.24 + 0.65 * dusk;
    this.surfaces.sign.emissiveIntensity = 0.14 + 0.68 * dusk;
  }

  setZoneLevel(level) {
    this.zone = THREE.MathUtils.euclideanModulo(level, styles.length);
  }
  setCompact(compact) {
    this.daylight.setCompact(compact);
    this.reflection?.dispose();
    this.roadMat.dispose();
    this.reflection = compact ? null : new Reflection();
    this.roadMat = roadMaterial(this.roadTextures, this.reflection);
    for (const road of this.roads) road.material = this.roadMat;
  }
  reset() {
    this.zone = 0;
    this.horizon.time.value = 0;
    this.daylight.update(0, 0, 1);
    this.update(0);
  }
  dispose() {
    this.reflection?.dispose();
    this.daylight.dispose();
  }
}
