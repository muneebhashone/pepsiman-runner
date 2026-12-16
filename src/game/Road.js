import * as THREE from "three";
import { seeded, canvasTexture } from "./Art.js";
import { WORLD } from "./constants.js";

// A repeating survey of tyre marks, grit, resurfacing and sealed cracks.
// Keep this separate from the high frequency scanned aggregate and normals.
function wearMap() {
  const rand = seeded(89);
  const map = canvasTexture(512, 2048, (ctx, w, h) => {
    ctx.fillStyle = "#bcbcbc";
    ctx.fillRect(0, 0, w, h);
    const scratch = (x, y, length, width, drift) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let i = 0; i < length; i++) {
        x += drift + (rand() - 0.5) * 6;
        y += rand() * 4;
        ctx.lineTo(x, y);
      }
      ctx.lineWidth = width;
      ctx.strokeStyle = "rgba(23,24,26,.45)";
      ctx.stroke();
      ctx.lineWidth = width * 3;
      ctx.strokeStyle = "rgba(40,49,45,.15)";
      ctx.stroke();
    };
    for (let i = 0; i < 36; i++) {
      scratch(rand() * w, rand() * (h - 160) + 12, 8 + rand() * 42, 0.4 + rand(), rand() * 3 - 1.5);
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = rand() < 0.5 ? "#1010100a" : "#ffffff0d";
      ctx.fillRect(rand() * w, rand() * (h - 300) + 10, 28 + rand() * 120, 50 + rand() * 239);
    }
    for (let lane = -1; lane <= 1; lane++) {
      for (const side of [-1, 1]) {
        const x = w * (0.5 + (lane * 2.2 + side * 0.69) / WORLD.roadWidth);
        for (let i = 0; i < 28; i++) {
          const start = x + (rand() - 0.5) * 21,
            y = rand() * (h - 400) + 10;
          const smudge = ctx.createLinearGradient(start, y, start, y + 330);
          smudge.addColorStop(0, "#17182100");
          smudge.addColorStop(0.5, "#19192110");
          smudge.addColorStop(1, "#17182100");
          ctx.fillStyle = smudge;
          ctx.fillRect(start - 4, y, 4 + rand() * 14, 330);
        }
      }
    }
  });
  map.colorSpace = THREE.NoColorSpace;
  map.wrapT = THREE.RepeatWrapping;
  return map;
}

function patchMap() {
  const rand = seeded(146);
  const bytes = new Uint8Array(128 * 128);
  for (let i = 0; i < bytes.length; i++) bytes[i] = rand() * 255;
  const map = new THREE.DataTexture(bytes, 128, 128, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function roadMaterial({ asphalt, normal }, reflection) {
  asphalt.repeat.set(3, 16);
  normal.repeat.copy(asphalt.repeat);
  const mat = new THREE.MeshStandardMaterial({
    map: asphalt,
    normalMap: normal,
    normalScale: new THREE.Vector2(0.44, 0.44),
    roughness: 0.72,
  });
  const wear = wearMap(),
    patches = patchMap();
  mat.addEventListener("dispose", () => {
    wear.dispose();
    patches.dispose();
  });
  mat.customProgramCacheKey = () => (reflection ? "asphalt-mirror" : "asphalt");
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.tireWear = { value: wear };
    if (reflection) {
      shader.defines.WET_ROAD = 1;
      shader.uniforms.patches = { value: patches };
      shader.uniforms.mirrorActive = reflection.active;
      shader.uniforms.mirror = { value: reflection.target.texture };
      shader.uniforms.mirrorProjection = { value: reflection.matrix };
    }
    shader.vertexShader =
      "varying vec2 vStreet;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvStreet = (modelMatrix*vec4(position,1.)).xz;",
      );
    shader.fragmentShader =
      /* glsl */ `
      varying vec2 vStreet;
      uniform sampler2D tireWear;
      #ifdef WET_ROAD
        uniform bool mirrorActive;
        uniform sampler2D mirror;
        uniform sampler2D patches;
        uniform mat4 mirrorProjection;
      #endif
      float stroke(float d, float radius) {
        float aa = max(fwidth(d)*.54, .001);
        return 1.0 - smoothstep(radius-aa,radius+aa,abs(d));
      }
      float repeatStroke(float p,float stepSize,float radius) {
        float d = abs(mod(p+stepSize*.5,stepSize)-stepSize*.5);
        float aa = max(fwidth(p)*.54,.001);
        return 1.0 - smoothstep(radius-aa,radius+aa,d);
      }
    ` +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          /* glsl */ `
      #include <map_fragment>
      float lateral = abs(vStreet.x);
      float along = vStreet.y;
      float wear = texture2D(tireWear, vec2(vStreet.x/8.5+.5,along/48.0)).r;
      float grit = diffuseColor.g;
      float grain = smoothstep(.021,.22,grit);
      float tar = texture2D(map,vStreet*.039+vec2(.4,.73)).r;
      float shoulder = smoothstep(3.65,4.24,lateral);
      float stone = smoothstep(.055,.22,tar);
      float tracks = exp(-28.0*pow(abs(abs(lateral-2.2)-.69),2.0))
                   + exp(-28.0*pow(abs(lateral-.69),2.0));
      float occlusion = 1.0 - .68*pow(shoulder,3.);
      vec3 road = diffuseColor.rgb * vec3(.54,.69,.86)
                  * (.63+.52*wear) * (.78+.32*stone) * (1.0-.13*tracks);
      const float block = ${(WORLD.blockLength * 2).toFixed(1)};
      float intersection = along - ${WORLD.crosswalk.toFixed(1)};
      float crossing = repeatStroke(intersection,block,1.48);
      float crossingZone = repeatStroke(intersection-3.,block,6.);
      float stripe = stroke(lateral-1.1,.056)*repeatStroke(along-1.,7.4,1.68)*(1.-crossingZone);
      float driveway = repeatStroke(intersection-4.,block,3.);
      float border = stroke(lateral-3.86,.059)*(1.-driveway);
      float zebra = repeatStroke(vStreet.x,.98,.26) * crossing;
      float stopLine = repeatStroke(intersection+2.55,block,.12);
      float paint = max(stripe,max(zebra,stopLine)*stroke(lateral,3.8));
      paint = max(paint,border) * (.62 + .28*grain) * smoothstep(.17,.67,wear);
      vec3 lime = mix(vec3(.84,.84,.75),vec3(1.,.61,.09),border);
      diffuseColor.rgb = mix(road,lime,paint)*occlusion;
    `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          /* glsl */ `
      float roughnessFactor = clamp(.43 + grain*.26 + stone*.16 + paint*.08
                                   - tracks*.12 - shoulder*.24, .23, .95);
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          /* glsl */ `
      // Compress the reflected sun at low angles. Keep texture and lane
      // markings visible when the evening sun is nearly parallel to the road.
      float glare = max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      float knee = max(glare-.48,0.);
      outgoingLight *= (.48+knee/(1.+knee*1.35))/max(.48,glare);
      #ifdef WET_ROAD
        if (mirrorActive) {
        vec4 mirrorClip = mirrorProjection * vec4(vStreet.x,.0,vStreet.y,1.0);
        vec2 st = mirrorClip.xy/max(.01,mirrorClip.w)*.5+.5;
        vec2 tc = vStreet*vec2(.008,.004);
        float patchesMask = texture2D(patches,tc).r*.54 + texture2D(patches,tc*3.4).r*.27
                          + texture2D(patches,tc*8.2).r*.13 + .06*(1.-stone);
        float pools = smoothstep(.54,.69,patchesMask+tracks*.055+shoulder*.14);
        float water = .082 + pools*.34 + tracks*.073 + shoulder*.22;
        float grazing = pow(1.-clamp(dot(geometryViewDir,normal),0.,1.),3.);
        vec2 ripple = texture2D(normalMap, vNormalMapUv).xy-.5;
        st += ripple * vec2(.039,.117) * (1.-water*.55);
        vec3 reflection = textureLod(mirror,clamp(st,vec2(.001),vec2(.999)), 2.9-water*2.7).rgb;
        float strength = water*(.12+.61*grazing)*(1.-paint*.83)*(1.-smoothstep(45.,76.,vViewPosition.z));
        outgoingLight = mix(outgoingLight*(1.-water*.13),reflection,strength);
        }
      #endif
      #include <opaque_fragment>
    `,
        );
  };
  return mat;
}
