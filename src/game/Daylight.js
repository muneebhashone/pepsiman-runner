import * as THREE from "three";

// Linear light values. The same clock drives the sky, building lights, sun,
// atmospheric extinction and specular highlights through each 600 m district.
const weather = [
  {
    fog: 0xcbdeee,
    light: 0xffe4bc,
    sky: 0xa3ccff,
    bounce: 0xc0a187,
    key: 4.4,
    fill: 1.17,
    density: 0.0093,
    dusk: 0,
  },
  {
    fog: 0xaeccdf,
    light: 0xfff1dc,
    sky: 0x96c5fc,
    bounce: 0xbca99b,
    key: 4.0,
    fill: 1.18,
    density: 0.0106,
    dusk: 0.08,
  },
  {
    fog: 0xffb490,
    light: 0xffa366,
    sky: 0x9cb2f6,
    bounce: 0xb46e58,
    key: 4.0,
    fill: 0.91,
    density: 0.0106,
    dusk: 1,
  },
].map((p) => ({
  ...p,
  fog: new THREE.Color(p.fog),
  light: new THREE.Color(p.light),
  sky: new THREE.Color(p.sky),
  bounce: new THREE.Color(p.bounce),
}));

function skyDome(art, dusk, direction) {
  // Sample by direction, so the horizon never follows jumps or lateral motion.
  const material = new THREE.ShaderMaterial({
    uniforms: {
      daySky: { value: art.pacific },
      eveningSky: { value: art.sunset },
      dusk,
      sunDirection: { value: direction },
    },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix)*position,1.0);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D daySky;
      uniform sampler2D eveningSky;
      uniform vec3 sunDirection;
      uniform float dusk;
      varying vec3 vDir;
      void main() {
        vec3 ray = normalize(vDir);
        float azimuth = atan(ray.x,ray.z) * .15915494;
        float elevation = asin(max(0.001, ray.y)) * .31830989;
        vec3 morning = texture2D(daySky, vec2(azimuth+.454, .503+elevation)).rgb;
        vec3 sunset = texture2D(eveningSky, vec2(azimuth+.545, .505+elevation)).rgb;
        // Lift the rolls of cloud while keeping a deep blue at the zenith.
        float cloud = smoothstep(.28,.84,morning.r);
        morning *= mix(vec3(.58,1.07,1.46), vec3(1.7,1.72,1.78), cloud);
        sunset *= vec3(1.36, .87, .85);
        vec3 sky = mix(morning, sunset, dusk);
        float sun = max(dot(sunDirection,ray), 0.0);
        vec3 glow = mix(vec3(1.0,.86,.62),vec3(1.,.42,.14),dusk);
        sky += glow * (.27 * pow(sun,10.) + 1.7 * pow(sun,240.) + 14.0 * pow(sun,3700.));
        sky += vec3(.12,.17,.21) * exp(-max(0.,ray.y)*6.) * (1.0-dusk);
        gl_FragColor = vec4(sky,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), material);
  dome.frustumCulled = false;
  dome.renderOrder = 10;
  return dome;
}

export class Daylight {
  constructor(scene, art, compact) {
    this.scene = scene;
    this.probeSize = compact ? 128 : 256;
    this.dusk = { value: 0 };
    this.direction = new THREE.Vector3();
    this.sun = new THREE.DirectionalLight();
    this.fill = new THREE.HemisphereLight();
    this.sky = skyDome(art, this.dusk, this.direction);
    this.fog = scene.fog = new THREE.FogExp2();
    const shadow = this.sun.shadow;
    this.sun.castShadow = true;
    this.setCompact(compact);
    Object.assign(shadow.camera, { left: -26, right: 26, top: 20, bottom: -16, near: 2, far: 130 });
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = 0.022;
    shadow.bias = -0.00012;
    scene.add(this.sky, this.sun, this.sun.target, this.fill);
    this.update(0, 0, 1);
  }

  setCompact(compact) {
    const shadow = this.sun.shadow;
    shadow.map?.dispose();
    shadow.map = null;
    shadow.mapSize.setScalar(compact ? 1024 : 2048);
  }

  // Capture both times of day before the player or traffic are added. Use
  // the same size so one roughness lookup works for both filtered cubemaps.
  capture(renderer, showEvening) {
    const probe = new THREE.WebGLCubeRenderTarget(this.probeSize, {
      type: renderer.extensions.has("EXT_color_buffer_float")
        ? THREE.HalfFloatType
        : THREE.UnsignedByteType,
    });
    const camera = new THREE.CubeCamera(0.12, 310, probe);
    camera.position.set(0, 1.57, 0);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const shadows = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = false;
    try {
      camera.update(renderer, this.scene);
      this.environment = pmrem.fromCubemap(probe.texture);
      camera.position.z = showEvening();
      camera.update(renderer, this.scene);
      this.evening = pmrem.fromCubemap(probe.texture);
      this.scene.environment = this.environment.texture;
    } finally {
      renderer.shadowMap.enabled = shadows;
      pmrem.dispose();
      probe.dispose();
    }
  }

  dispose() {
    this.environment.dispose();
    this.evening.dispose();
    this.sun.shadow.dispose();
    this.sky.material.uniforms.daySky.value.dispose();
    this.sky.material.uniforms.eveningSky.value.dispose();
  }

  update(z, zone, blend) {
    const p = weather[zone];
    const { lerp } = THREE.MathUtils;
    this.fog.color.lerp(p.fog, blend);
    this.fog.density = lerp(this.fog.density, p.density, blend);
    this.sun.color.lerp(p.light, blend);
    this.sun.intensity = lerp(this.sun.intensity, p.key, blend);
    this.fill.color.lerp(p.sky, blend);
    this.fill.groundColor.lerp(p.bounce, blend);
    this.fill.intensity = lerp(this.fill.intensity, p.fill, blend);
    const dusk = (this.dusk.value = lerp(this.dusk.value, p.dusk, blend));
    this.scene.environmentIntensity = lerp(0.49, 0.23, dusk);
    this.direction
      .set(lerp(0.82, 0.061, dusk), lerp(0.91, 0.178, dusk), lerp(0.62, 1, dusk))
      .normalize();
    this.sun.target.position.set(0, 1, z + 15);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.direction, 72);
  }
}
