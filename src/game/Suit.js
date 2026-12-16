import * as THREE from "three";
import { batchStatic, logoMap } from "./Art.js";

// All the pattern pieces use bind-pose coordinates. They follow the skin through
// a stride, with one draw call and no separate decals hovering above the suit.
export function suitMaterial(lighting) {
  const mat = new THREE.MeshPhysicalMaterial({
    metalness: 0.91,
    roughness: 0.152,
    clearcoat: 0.36,
    clearcoatRoughness: 0.16,
  });
  mat.userData.showcase = { value: 0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.showcase = mat.userData.showcase;
    shader.uniforms.crest = { value: logoMap() };
    if (lighting) {
      shader.uniforms.twilight = lighting.dusk;
      shader.uniforms.nightMap = { value: lighting.evening.texture };
      // Keep Three's physical BRDF, clearcoat and roughness filtering. Change
      // only the lookup so the chrome reflects the surrounding district.
      const reflection = THREE.ShaderChunk.envmap_physical_pars_fragment.replaceAll(
        "textureCubeUV( envMap,",
        "sampleDistrict(",
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <envmap_physical_pars_fragment>",
        /* glsl */ `
        uniform sampler2D nightMap;
        uniform float twilight;
        vec4 sampleDistrict(vec3 ray, float roughness) {
          vec4 day=textureCubeUV(envMap,ray,roughness);
          if(twilight<.003) return day;
          vec4 dusk=textureCubeUV(nightMap,ray,roughness);
          return mix(day,dusk,twilight);
        }
        ${reflection}`,
      );
    }
    shader.vertexShader =
      "varying vec3 vSuit;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvSuit = position;",
      );
    shader.fragmentShader =
      /* glsl */ `
      varying vec3 vSuit;
      uniform sampler2D crest;
      uniform float showcase;
      float panel(float d) {
        float edge = max(0.0006, fwidth(d) * 0.55);
        return smoothstep(-edge, edge, d);
      }
      float seam(float d, float radius) {
        return panel(radius - abs(d));
      }
    ` +
      shader.fragmentShader
        .replace(
          "#include <metalnessmap_fragment>",
          /* glsl */ `
      #include <metalnessmap_fragment>
      vec3 p = vSuit;
      float x = abs(p.x);
      float y = p.y;
      float z = p.z;
      float back = 1.0 - step(0.02, z);

      vec3 silver = vec3(0.81, 0.87, 0.94);
      vec3 cobalt = vec3(0.002, 0.055, 0.67);
      vec3 midnight = vec3(0.003, 0.012, 0.055);
      vec3 red = vec3(0.94, 0.008, 0.026);

      // Neck binding, raglan sleeves and tapered side insets.
      float collar = 1.986 + x * 0.44 - y;
      float shoulder = 0.344 + (y - 1.85) * 0.30 - x
                       + 0.09 * (1.0 - smoothstep(1.42, 1.78, y));
      float chest = min(collar, shoulder);
      float insert = 0.197 - x + (y - 1.67) * 0.144 + abs(z - 0.02) * 0.16;
      float waist = y - 1.342 + 0.18 * x;
      float hem = y - 1.035 + 0.42 * abs(z - 0.034) - 0.19 * x;

      float jersey = panel(chest) * panel(waist);
      float shorts = panel(hem) * (1.0 - panel(waist)) * (1.0 - step(0.4, x));
      float wrist = dot(vec3(x,y,z)-vec3(0.7556,1.4696,0.2948),vec3(0.53,-0.46,0.715));
      float glove = panel(wrist + 0.073) * step(0.55,x);
      float ankle = 0.21 + 0.16 * (z - .02) - y;
      float sock = panel(ankle);
      float blue = saturate(jersey + shorts + glove + sock);
      float side = (1.0-panel(insert)) * jersey * panel(1.825-y);
      vec3 paint = mix(cobalt, midnight, max(shorts * 0.91, side * 0.86));
      paint = mix(paint, cobalt, shorts * panel(x-0.225));
      paint = mix(paint, midnight, glove * panel(wrist-.005) * .8);
      paint *= 1.0 - 0.44 * seam(waist + 0.009, 0.009) * shorts;
      // Sublimated shoulder panels meet the sleeve along a curved seam.
      float sleeve = x - .198 - (1.99-y)*.45 + .049*abs(z-.013);
      float band = panel(sleeve)*jersey;
      paint=mix(paint,midnight,band*.53);
      paint=mix(paint,vec3(.025,.28,.76),seam(sleeve-.011,.0018)*band);
      float stitched = seam(chest-.023,.0018)*jersey+seam(hem-.029,.002)*shorts;
      paint*=1.-.52*stitched;
      vec3 base = mix(silver, paint, blue);
      float piping = seam(chest-0.011, 0.004) * jersey +
                     seam(waist-0.017, 0.003) * jersey +
                     seam(wrist+0.058, 0.004) * glove + seam(ankle-0.012, 0.005) * sock;
      float accent = seam(insert+0.009, 0.008) * jersey * panel(1.755-y) +
                     seam(hem-0.014, 0.006) * shorts + seam(wrist+0.043, 0.006) * glove;
      base = mix(base, silver, saturate(piping));
      base = mix(base, red, saturate(accent));

      // Fine woven panels and ribbing dissolve before they can alias at distance.
      vec2 weave = vec2(x + z * .28, y) * 158.0;
      float detail = 1.0 - smoothstep(.28,.89,length(fwidth(weave)));
      float knit = sin(weave.x * 6.283) * sin(weave.y * 6.283) * detail;
      float topStitch=panel(sin((z+y)*778.))*detail*stitched;
      base *= 1.0 + knit * blue * .26 + topStitch*.91;
      float knuckle=glove*smoothstep(.012,.062,wrist);
      vec2 perforation=fract(vec2(x+y*.21,y-z*.4)*109.)-.5;
      float dimples=(1.-smoothstep(.09,.26,length(perforation)))*knuckle*detail;
      base*=1.-.73*dimples;
      vec2 badge = vec2(p.x * (1.0-2.0*back), (y-1.803+0.014*back)*mix(1.052,.98,back));
      float radius = mix(0.145,0.158,back);
      vec4 logo = texture2D(crest,badge/(radius*2.0)+.5);
      float rim = panel(radius+0.004-length(badge));
      float ink = logo.a * rim;
      base = mix(base, vec3(.84,.9,.96), rim);
      base = mix(base, logo.rgb, ink);
      diffuseColor.rgb = base;
      float mask=smoothstep(2.035,2.081,y);
      roughnessFactor = mix(roughness+.015*mask, .325 + .045 * knit + .105 * shorts + .032*band + .11*dimples, blue);
      metalnessFactor = mix(metalness, .52 - .23 * shorts, blue);
      roughnessFactor = mix(roughnessFactor, .22, rim);
      metalnessFactor = mix(metalnessFactor, .18, rim);
      totalEmissiveRadiance += logo.rgb * ink * .45;
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          /* glsl */ `
      // The highly polished shell picks up long edge highlights. A broad
      // cool bounce across the front keeps its silhouette in deep shadow.
      vec3 n = normal;
      float edge = pow(1.-saturate(dot(geometryViewDir,n)),4.13);
      float chrome = (1.-blue);
      float softKey = pow(saturate(dot(n,normalize(vec3(-.86,.41,.61)))),8.);
      float strip = pow(saturate(dot(n,normalize(vec3(.8,.5,.37)))),17.);
      vec3 bounce = mix(vec3(.05,.46,1.),vec3(1.,.66,.34),smoothstep(-.21,.18,n.x));
      outgoingLight += edge*bounce*(.38+chrome*.11);
      outgoingLight += (softKey*.27+strip*.48) * vec3(.87,.93,1.) * (.09+chrome*.81);
      outgoingLight += vec3(.014,.028,.064) * chrome + .071*base*blue;
      if(showcase>.5){
        vec3 r=reflect(-geometryViewDir,n);
        float softBox=pow(max(dot(r,normalize(vec3(-.89,.49,.46))),0.),19.);
        float stripe=pow(max(dot(r,normalize(vec3(.94,.19,-.1))),0.),52.);
        float top=pow(max(dot(r,normalize(vec3(-.3,.91,.31))),0.),18.);
        float blueFill=pow(max(dot(r,normalize(vec3(-.88,-.18,-.27))),0.),8.);
        vec3 coolLight=vec3(.72,.85,1.)*(softBox*1.35+top*.64);
        vec3 warmLight=vec3(1.,.9,.8)*stripe*1.3;
        outgoingLight+=(coolLight+warmLight)*(.076+.91*chrome);
        outgoingLight+=vec3(.024,.38,1.)*blueFill*(.23+.43*chrome);
        outgoingLight+=edge*vec3(.16,.43,.83);
        outgoingLight+=mask*vec3(.082,.097,.136)*smoothstep(.22,.85,n.z);
        outgoingLight+=base*.066*jersey;
      }
      #include <opaque_fragment>
    `,
        );
  };
  return mat;
}

// A swept last, compliant midsole, tread, heel clip and instep lacing.
// Coordinates are relative to the rig's ankle pivot.
export function makeTrainer() {
  const group = new THREE.Group();
  const rubber = new THREE.MeshStandardMaterial({ color: 0x101827, roughness: 0.75 });
  const fabric = new THREE.MeshStandardMaterial({ color: 0x0746b6, roughness: 0.42 });
  const foam = new THREE.MeshStandardMaterial({ color: 0xe7eff8, roughness: 0.55 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xeb1d39, roughness: 0.33 });
  const stations = [
    // depth, half-width, sole height, upper height
    [-0.108, 0.001, 0.026, 0.112],
    [-0.098, 0.055, 0.008, 0.159],
    [-0.069, 0.077, 0.003, 0.198],
    [-0.009, 0.079, 0, 0.215],
    [0.048, 0.074, 0.004, 0.201],
    [0.108, 0.078, 0.009, 0.169],
    [0.167, 0.089, 0.003, 0.136],
    [0.219, 0.091, 0, 0.116],
    [0.275, 0.073, 0.008, 0.089],
    [0.302, 0.043, 0.02, 0.075],
    [0.31, 0.001, 0.037, 0.059],
  ];
  function layer(material, lo, hi, scale) {
    const vertices = [],
      indices = [];
    const n = 18;
    for (const [i, [z, w, floor, top]] of stations.entries()) {
      for (let j = 0; j < n; j++) {
        const a = (j * 2 * Math.PI) / n;
        const c = Math.cos(a),
          s = Math.sin(a);
        const upper = hi ?? top - floor;
        const h = lo + ((upper - lo) * (Math.sign(c) * Math.abs(c) ** 0.59 + 1)) / 2;
        vertices.push(w * scale * Math.sign(s) * Math.abs(s) ** 0.72, floor + h - 0.13, z);
        if (!i) continue;
        const l = i * n + j,
          r = i * n + ((j + 1) % n);
        indices.push(l - n, l, r, l - n, r, r - n);
      }
    }
    const last = vertices.length / 3 - n;
    for (let i = 1; i < n - 1; i++) indices.push(0, i, i + 1, last, last + i + 1, last + i);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    group.add(mesh);
  }
  layer(rubber, 0, 0.026, 1.03);
  layer(foam, 0.016, 0.057, 1.055);
  layer(fabric, 0.037, null, 1);
  function cord(material, points, width) {
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 8, width, 5), material));
  }
  for (const s of [-1, 1]) {
    cord(
      trim,
      [
        [0, -0.04, -0.105],
        [s * 0.065, -0.026, -0.086],
        [s * 0.077, -0.016, -0.04],
        [s * 0.073, -0.043, 0.045],
        [s * 0.075, -0.052, 0.13],
      ],
      0.009,
    );
    for (let i = 0; i < 4; i++) {
      const z = 0.057 + i * 0.028,
        y = 0.076 - i * 0.016;
      cord(
        foam,
        [
          [s * 0.049, y - 0.028, z],
          [0, y - 0.004, z + 0.011],
          [-s * 0.051, y - 0.039, z + 0.022],
        ],
        0.004,
      );
    }
  }
  return batchStatic(group);
}
