import * as THREE from "three";
import { occlusion, resolveOcclusion } from "./Occlusion.js";

const screenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy,0.,1.);
  }
`;

// Downsample in linear space. In the menu, keep a premultiplied mask of
// distant geometry to prevent chrome and the red crest bleeding into the sky.
const prefilter = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D frame;
  uniform sampler2D depth;
  uniform vec2 texel;
  uniform bool portrait;
  vec4 gatherPixel(vec2 p) {
    vec3 c = texture2D(frame,p).rgb;
    if (portrait) {
      float background = step(.971,texture2D(depth,p).r);
      return vec4(min(c,vec3(3.)),1.) * background;
    }
    float level = max(max(c.r,c.g),c.b);
    return vec4(min(c,vec3(4.)) * smoothstep(.69,1.6,level),1.);
  }
  void main(){
    gl_FragColor=.25*(gatherPixel(vUv+texel*vec2(-1.,-1.))+
                       gatherPixel(vUv+texel*vec2(1.,-1.))+
                       gatherPixel(vUv+texel*vec2(1.,1.))+
                       gatherPixel(vUv+texel*vec2(-1.,1.)));
  }
`;

const composite = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D frame;
  uniform sampler2D depth;
  uniform sampler2D soft;
  uniform vec2 texel;
  uniform float speed;
  uniform float rush;
  uniform bool portrait;
  #ifdef SCREEN_AO
    ${resolveOcclusion}
  #endif
  #ifdef EDGE_AA
    float edgeLuma(vec3 c){
      return sqrt(max(dot(c, vec3(.21,.72,.07)),0.));
    }
    // Low-memory path for touch devices. Filter along the local edge,
    // rejecting high-contrast neighbors that would smudge narrow paint.
    vec3 edgeAA(vec2 uv,vec3 pixel) {
      vec2 t=texel*.72;
      float nw=edgeLuma(texture2D(frame,uv+vec2(-t.x, t.y)).rgb);
      float ne=edgeLuma(texture2D(frame,uv+t).rgb);
      float sw=edgeLuma(texture2D(frame,uv-t).rgb);
      float se=edgeLuma(texture2D(frame,uv+vec2(t.x,-t.y)).rgb);
      float l=edgeLuma(pixel);
      float lo=min(l,min(min(nw,ne),min(sw,se)));
      float hi=max(l,max(max(nw,ne),max(sw,se)));
      if(hi-lo < max(.04,.118*hi)) return pixel;
      vec2 dir=vec2(-(nw+ne-sw-se),nw+sw-ne-se);
      float reduce=max(.012,(nw+ne+sw+se)*.038);
      dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+reduce),vec2(-4.),vec2(4.))*texel;
      vec3 a=(texture2D(frame,uv-dir*.167).rgb+texture2D(frame,uv+dir*.167).rgb)*.5;
      vec3 b=a*.5+(texture2D(frame,uv-dir*.5).rgb+texture2D(frame,uv+dir*.5).rgb)*.25;
      float lb=edgeLuma(b);
      return mix(pixel,(lb<lo||lb>hi)?a:b,.8);
    }
  #endif
  vec4 blur(vec2 uv, vec2 radius, float level) {
    vec4 sum=textureLod(soft,uv,level)*2.;
    sum+=textureLod(soft,uv+radius,level);
    sum+=textureLod(soft,uv-radius,level);
    sum+=textureLod(soft,uv+vec2(-radius.x,radius.y),level);
    sum+=textureLod(soft,uv+vec2(radius.x,-radius.y),level);
    return sum/6.;
  }
  void main() {
    vec3 c=texture2D(frame,vUv).rgb;
    #ifdef EDGE_AA
      c=edgeAA(vUv,c);
    #endif
    #ifdef SCREEN_AO
      c*=visibility(vUv);
    #endif
    vec2 radial=vUv-vec2(.5,.63);
    vec2 scale=vec2(texel.x/texel.y,1.);
    if (portrait) {
      float z=texture2D(depth,vUv).r;
      if(z>.971){
        vec2 move=(vUv-vec2(.86,.50))*vec2(.016,.01);
        vec4 bokeh=blur(vUv,scale*.003,.85);
        bokeh+=textureLod(soft,vUv-move,1.05)+textureLod(soft,vUv+move,1.05);
        c=mix(c,bokeh.rgb/max(bokeh.a,.035),smoothstep(.971,.979,z));
      }
    } else {
      // Restrict peripheral motion blur to the pavement and shopfronts.
      // The middle of the road, the player and decision area stay sharp.
      float edge=smoothstep(.23,.53,abs(radial.x));
      float amount=edge*speed;
      if(amount>.005){
        vec2 stepUv=radial*(.008*amount);
        c=(c*2.+texture2D(frame,vUv-stepUv).rgb+texture2D(frame,vUv+stepUv).rgb+
          texture2D(frame,vUv-2.*stepUv).rgb+texture2D(frame,vUv+2.*stepUv).rgb)/6.;
      }
      vec3 glow=blur(vUv,scale*.007,1.6).rgb;
      c+=glow*.14+textureLod(soft,vUv,3.1).rgb*.053;
      c+=vec3(.018,.32,.86)*rush*edge*.24;
    }
    // Cool shadow toe and a subtle warm shoulder before the display transform.
    float light=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(light),c,1.09);
    c+=vec3(.001,.004,.009)*(1.-smoothstep(.0,.28,light));
    vec2 corner=vUv-.5;
    c*=1.-.44*dot(corner,corner);
    gl_FragColor=vec4(max(vec3(.0),c),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Static sub-LSB dither keeps the dawn gradient smooth without flicker.
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    gl_FragColor.rgb+=(noise-.5)/255.;
  }
`;

export class Lens {
  constructor(renderer, compact) {
    const hdr = renderer.extensions.has("EXT_color_buffer_float");
    const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.frame = new THREE.WebGLRenderTarget(1, 1, {
      type,
      samples: compact ? 0 : 4,
      depthTexture: new THREE.DepthTexture(1, 1),
    });
    this.ambient = compact ? null : new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.soft = new THREE.WebGLRenderTarget(1, 1, {
      type,
      depthBuffer: false,
      minFilter: THREE.LinearMipmapLinearFilter,
      generateMipmaps: true,
    });
    this.camera = new THREE.Camera();
    this.size = new THREE.Vector2();
    this.uniforms = {
      frame: { value: this.frame.texture },
      depth: { value: this.frame.depthTexture },
      soft: { value: this.soft.texture },
      ambient: { value: this.ambient?.texture },
      projection: { value: new THREE.Vector4() },
      clipping: { value: new THREE.Vector2() },
      texel: { value: new THREE.Vector2() },
      portrait: { value: false },
      speed: { value: 0 },
      rush: { value: 0 },
    };
    const pass = (fragmentShader) =>
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: screenVertex,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      });
    this.prefilter = pass(prefilter);
    this.composite = pass(composite);
    if (compact) this.composite.defines.EDGE_AA = 1;
    if (this.ambient) {
      this.occlusion = pass(occlusion);
      this.composite.defines.SCREEN_AO = 1;
    }
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.prefilter);
    this.quad.frustumCulled = false;
  }

  render(renderer, scene, view, menu, speed, rush) {
    const { x: w, y: h } = renderer.getDrawingBufferSize(this.size);
    this.frame.setSize(w, h);
    this.soft.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    this.uniforms.texel.value.set(1 / w, 1 / h);
    this.uniforms.portrait.value = menu;
    this.uniforms.speed.value = speed;
    this.uniforms.rush.value = rush ? 1 : 0;
    renderer.setRenderTarget(this.frame);
    renderer.render(scene, view);
    if (this.ambient) {
      this.ambient.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
      const proj = view.projectionMatrix.elements;
      this.uniforms.projection.value.set(proj[0], proj[5], proj[8], proj[9]);
      this.uniforms.clipping.value.set(1 / view.near, 1 / view.far - 1 / view.near);
      renderer.setRenderTarget(this.ambient);
      this.quad.material = this.occlusion;
      renderer.render(this.quad, this.camera);
    }
    renderer.setRenderTarget(this.soft);
    this.quad.material = this.prefilter;
    renderer.render(this.quad, this.camera);
    renderer.setRenderTarget(null);
    this.quad.material = this.composite;
    renderer.render(this.quad, this.camera);
  }

  dispose() {
    this.frame.depthTexture?.dispose();
    this.frame.dispose();
    this.ambient?.dispose();
    this.occlusion?.dispose();
    this.soft.dispose();
    this.quad.geometry.dispose();
    this.prefilter.dispose();
    this.composite.dispose();
  }
}
