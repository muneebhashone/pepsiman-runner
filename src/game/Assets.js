import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export async function loadArt() {
  const loader = new THREE.TextureLoader();
  // The optional single-file build supplies data URLs for the same assets.
  const embedded = import.meta.env.RUNNER_EMBEDDED_ART;
  const url = (file) => embedded?.[file] ?? import.meta.env.BASE_URL + "art/" + file;
  const [model, asphalt, normal, pacific, sunset, plaster, plasterNormal] = await Promise.all([
    new GLTFLoader().loadAsync(url("runner.glb")),
    ...["asphalt", "asphalt-normal", "pacific", "sunset", "plaster", "plaster-normal"].map((name) =>
      loader.loadAsync(url(name + ".webp")),
    ),
    // Finish the typeface used by the texture painters before drawing signs.
    document.fonts?.load("800 32px Barlow").catch(() => {}),
  ]);
  for (const t of [asphalt, pacific, sunset, plaster]) t.colorSpace = THREE.SRGBColorSpace;
  for (const t of [asphalt, normal, plaster, plasterNormal]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
  }
  for (const t of [pacific, sunset]) t.wrapS = THREE.RepeatWrapping;
  return { runner: model.scene, asphalt, normal, pacific, sunset, plaster, plasterNormal };
}
