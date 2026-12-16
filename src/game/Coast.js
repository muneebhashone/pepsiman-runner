import * as THREE from "three";
import { seeded, canvasTexture } from "./Art.js";
import { CityBatch } from "./CityBatch.js";

function ocean(clock, dusk, sun) {
  const rng = seeded(180);
  const bytes = new Uint8Array(256 * 256);
  for (let i = 0; i < bytes.length; i++) bytes[i] = rng() * 255;
  const surf = new THREE.DataTexture(bytes, 256, 256, THREE.RedFormat);
  surf.wrapS = surf.wrapT = THREE.RepeatWrapping;
  surf.minFilter = THREE.LinearMipmapLinearFilter;
  surf.magFilter = THREE.LinearFilter;
  surf.generateMipmaps = true;
  surf.needsUpdate = true;
  const water = new THREE.ShaderMaterial({
    uniforms: { time: clock, dusk, sun: { value: sun }, surf: { value: surf } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main(){
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform float dusk;
      uniform vec3 sun;
      uniform sampler2D surf;
      varying vec3 vWorld;
      float noise(vec2 p) {
        return texture2D(surf, p/256.).r;
      }
      void main() {
        vec2 p=vWorld.xz;
        float distanceToEye=length(vWorld-cameraPosition);
        vec3 viewDir=normalize(cameraPosition-vWorld);
        // Wind and the swell from the open ocean travel at different angles.
        vec2 current=vec2(time*.84,time*.21);
        float swell=noise(p*vec2(.71,.21)+current);
        float chop=noise(p*vec2(1.82,.64)-current.yx*1.68);
        float crosswind=noise(p*vec2(5.1,3.04)+current*3.3);
        float waves=(swell-.5)*1.24+(chop-.5)*.62+(crosswind-.5)*.42;
        float shore=p.x+waves*.73+sin(p.y*.56+time*.36)*.18;
        float ripple=sin(shore*2.22+time*1.8+swell*.82);
        vec3 horizon=mix(vec3(.40,.65,.88),vec3(.78,.27,.14),dusk);
        vec3 deep=mix(vec3(.009,.153,.27),vec3(.025,.055,.094),dusk);
        vec3 lagoon=mix(vec3(.027,.481,.51),vec3(.055,.107,.19),dusk);
        vec3 ocean=mix(lagoon,deep,smoothstep(29.,49.,shore+waves*1.9));
        float fresnel=pow(1.-max(viewDir.y+.135*waves,.0),4.);
        ocean=mix(ocean,horizon,.24*fresnel);
        float drift=waves*1.4+ripple*.17;
        ocean*=.98+.32*drift;
        float lightPath=pow(max(dot(normalize(-viewDir.xz),normalize(sun.xz)),0.),25.);
        vec3 sunlight=mix(vec3(1.,.97,.86),vec3(1.,.42,.16),dusk);
        float glint=smoothstep(.79,1.28,drift);
        ocean+=sunlight*lightPath*(.021+glint*1.65);
        float breaking=1.-smoothstep(28.,36.,shore);
        float foam=smoothstep(.56,1.09,ripple+chop*.63-.31)*breaking;
        foam+=1.-smoothstep(.1,1.28,shore-27.-sin(time*.85)*.45);
        ocean=mix(ocean,vec3(.79,.92,.93),clamp(foam*.81,0.,1.));
        gl_FragColor=vec4(mix(ocean,horizon,smoothstep(48.,245.,distanceToEye)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  water.addEventListener("dispose", () => surf.dispose());
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(440, 760), water);
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(246, -0.36, 40);
  return surface;
}

function skylineMap(rand) {
  const map = canvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = "#acbec9";
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      for (let x = 0; x < w; x += 12) {
        ctx.fillStyle = rand() < 0.4 ? "#668b9c" : "#547c93";
        ctx.fillRect(x, y, 10, 11);
        if (rand() < 0.12) {
          ctx.fillStyle = "#f6d6a8";
          ctx.fillRect(x, y, 10, 11);
        }
      }
    }
  });
  return map;
}

export function coast(dusk, sun) {
  const root = new THREE.Group(),
    rand = seeded(991);
  const time = { value: 0 };
  root.add(ocean(time, dusk, sun));
  const skyline = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: skylineMap(rand),
    roughness: 0.37,
    metalness: 0.25,
  });
  const roof = new THREE.MeshLambertMaterial({ vertexColors: true });
  const towers = new CityBatch({ skyline, roof });
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * 2.72 - 2.55;
    const distance = 116 + rand() * 59;
    const h = 10 + rand() ** 1.55 * 25;
    const w = 6 + rand() * 9;
    const color = [0xe9d4bf, 0xd5e9ef, 0xdddce3, 0xa4b0bd][i % 4];
    let x = Math.sin(angle) * distance;
    // Leave a clean sightline down the three lanes.
    if (Math.abs(x) < 15) x = Math.sign(x) * 16;
    towers.at(x, 0, Math.cos(angle) * distance, angle, () => {
      towers.box(0, h / 2, 0, w, h, 12, color, "skyline");
      towers.box(0, h, 0, w + 0.09, 0.71, 12.1, 0xe4deda, "roof");
      towers.box(0, h + 1.5, 0, w * 0.67, 3, 8, 0x84959d, "roof");
      if (i % 3 === 0) towers.box(0, h + 5, 0, 0.2, 9, 0.2, 0x6f7679, "roof");
    });
  }
  towers.finish(root);
  return { root, time };
}
