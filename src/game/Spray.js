import * as THREE from "three";
import { seeded } from "./Art.js";

// Frozen droplets sit just behind the runner for the opening tracking shot.
// Animate them in world space so the lens and the body can occlude them.
export function spray() {
  const random = seeded(734);
  const time = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      uniform float time;
      varying vec3 n;
      varying float glint;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        float phase=instanceMatrix[3].x*28.+instanceMatrix[3].y*6.;
        p.y+=.035*sin(phase+time*.61);
        p.x+=.024*cos(phase+time*.89);
        glint=.8+.2*cos(phase*58.+time*1.37);
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 n;
      varying float glint;
      void main(){
        vec3 normal=normalize(n);
        float edge=pow(1.-clamp(normal.z,0.,1.),1.62);
        float sparkle=pow(max(0.,dot(normal,normalize(vec3(-.48,.55,.68)))),13.);
        float caustic=pow(max(0.,dot(normal,normalize(vec3(.41,-.71,.39)))),5.);
        vec3 tint=mix(vec3(.012,.12,.41),vec3(.66,.94,1.),edge);
        tint+=vec3(.45,.87,1.)*caustic*1.63+vec3(3.2)*sparkle;
        gl_FragColor=vec4(tint,glint*min(1.,.37+.69*edge+caustic+sparkle));
      }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material, 346);
  const transform = new THREE.Matrix4();
  for (let i = 0; i < mesh.count; i++) {
    const side = i % 2 ? 1 : -1;
    const t = random();
    const spread = 0.39 + random() * 0.92;
    const x = side * (0.26 + spread * t);
    const y = 0.62 + 1.1 * t + (random() - 0.5) * (0.26 + 0.87 * t) + (side === 1 ? 0.23 : 0);
    const z = 0.13 + random() * 0.48;
    const r = 0.0015 + random() ** 3 * 0.012;
    transform.makeScale(r, r * (1 + random() * 0.5), r);
    transform.setPosition(x, y, z);
    mesh.setMatrixAt(i, transform);
  }
  mesh.name = "Opening spray";
  mesh.frustumCulled = false;
  return { mesh, time };
}
