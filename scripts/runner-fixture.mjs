import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Exercise the same mesh and skeleton as the browser without booting WebGL.
export async function loadRunner() {
  const bytes = await readFile(new URL("../public/art/runner.glb", import.meta.url));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return (await new GLTFLoader().parseAsync(buffer, "")).scene;
}
