// Compute local ambient occlusion from the existing opaque depth buffer. This
// uses no geometry pass. Project a small physical radius at half resolution,
// then resolve with a depth-aware filter so silhouettes don't grow gray rims.
export const occlusion = /* glsl */ `
  uniform sampler2D depth;
  uniform vec2 texel;
  uniform vec4 projection;
  uniform vec2 clipping;
  varying vec2 vUv;

  vec3 positionAt(vec2 uv) {
    float z = 1.0 / dot(vec2(1., texture2D(depth,uv).r), clipping);
    vec2 ray = (2. * uv - 1. + projection.zw) / projection.xy;
    return vec3(z * ray, -z);
  }
  vec3 tangentAt(vec2 uv, vec3 p, vec2 axis) {
    vec3 a = p - positionAt(uv-axis);
    vec3 b = positionAt(uv+axis) - p;
    return abs(a.z)<abs(b.z) ? a : b;
  }
  void main() {
    vec2 here=(floor(vUv/texel)+.5)*texel;
    vec3 p=positionAt(here);
    if (-p.z>50.) {
      gl_FragColor=vec4(0.,1.,0.,1.);
      return;
    }
    vec3 dx=tangentAt(here,p,vec2(texel.x,0.));
    vec3 dy=tangentAt(here,p,vec2(0.,texel.y));
    vec3 normal=normalize(cross(dx,dy));
    float radius=clamp(-p.z*.052,.16,.78);
    vec2 span=.5*radius*projection.xy/-p.z;
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    float angle=6.283185*noise;
    vec2 dir=vec2(cos(angle),sin(angle));
    mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
    float occ=0.;
    for (int i=0;i<12;i++) {
      float d=(float(i)+.64)/12.;
      vec3 delta=positionAt(here+span*dir*(.03+d*d)) - p;
      float len=length(delta);
      float facing=dot(normal,delta)/max(.0001,len);
      occ+=max(facing-.095,0.)*(1.-smoothstep(.08*radius,radius,len));
      dir=turn*dir;
    }
    float fade=1.-smoothstep(27.,50.,-p.z);
    gl_FragColor=vec4(clamp(occ*.23*fade,0.,.73),sqrt(-p.z*.02),0.,1.);
  }
`;

export const resolveOcclusion = /* glsl */ `
  uniform vec2 clipping;
  uniform sampler2D ambient;
  vec2 readAO(vec2 uv,float z) {
    vec2 sampleAO=texture2D(ambient,uv).rg;
    float weight=1.-smoothstep(.003,.016,abs(sampleAO.g-z));
    return vec2(sampleAO.r,1.)*weight;
  }
  float visibility(vec2 uv) {
    float viewZ=1.0 / dot(vec2(1.,texture2D(depth,uv).r),clipping);
    if (viewZ>50.) return 1.;
    float z=sqrt(viewZ*.02);
    vec2 r=texel*2.1;
    vec2 accum=readAO(uv,z)*2.
              +readAO(uv+r,z)+readAO(uv-r,z)
              +readAO(uv+vec2(-r.x,r.y),z)+readAO(uv+vec2(r.x,-r.y),z);
    return 1.-.98*accum.x/max(accum.y,.1);
  }
`;
