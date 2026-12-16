import * as THREE from "three";
import { canvasTexture, seeded } from "./Art.js";

// Two display styles per shop. Painted at boot so the whole street can use
// one texture and one material, including windows around the corners.
function interiors() {
  const random = seeded(4170);
  const shades = [
    "#b16e3e",
    "#6a8983",
    "#d1ae71",
    "#a5896b",
    "#d89972",
    "#ad754b",
    "#c4a677",
    "#788ba4",
  ];
  return canvasTexture(1024, 1024, (ctx) => {
    const rect = (x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, w, h);
    };
    const ellipse = (x, y, rx, ry, tint, rotation = 0) => {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
      ctx.fillStyle = tint;
      ctx.fill();
    };
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.translate((i % 4) * 256, Math.floor(i / 4) * 256);
      ctx.beginPath();
      ctx.rect(0, 0, 256, 256);
      ctx.clip();
      const shop = i >> 1;
      const accent = shades[shop];
      const shelf = shop === 0 || shop === 5 || shop === 6;
      const sport = shop === 2 || shop === 7;
      const wood = "#513526";
      const ink = "#221f20";
      const cream = "#ffe4b5";
      const sun = ctx.createLinearGradient(0, 0, 0, 256);
      sun.addColorStop(0, ink);
      sun.addColorStop(0.32, accent);
      sun.addColorStop(1, wood);
      rect(0, 0, 256, 256, sun);
      rect(0, 0, 256, 15, ink);
      rect(0, 16, 256, 3, cream);
      rect(0, 217, 256, 39, "#291d1a");
      for (let x = 8; x < 256; x += 14) rect(x, 19, 1, 198, "#291e1970");
      if ((shelf && !(i % 2)) || (!shelf && i % 2)) {
        // Recessed, backlit shelving.
        rect(21, 48, 214, 117, wood);
        for (let row = 0; row < 3; row++) {
          const y = 87 + row * 37;
          rect(26, y - 34, 204, 31, "#372721");
          rect(26, y - 34, 204, 4, "#ffaf62");
          rect(26, y - 3, 204, 2, accent);
          for (let x = 31; x < 218; x += 11 + random() * 6) {
            if (random() < 0.18) continue;
            const h = 7 + random() * 15;
            rect(
              x,
              y - 3 - h,
              8,
              h,
              [accent, "#cf9650", "#a8afa6", "#6c4435", cream][Math.floor(random() * 5)],
            );
            rect(x, y - h, 8, h * 0.27, wood);
            rect(x + 2, y - 6 - h, 4, 3, cream);
          }
        }
      } else {
        for (let j = 0; j < 3; j++) {
          const x = 24 + j * 74;
          rect(x, 65, 60, 75, ink);
          rect(x + 3, 68, 54, 69, "#edd6ae");
          rect(x + 7, 72, 46, 61, ["#244458", "#5d7969", "#d26843"][j]);
          ellipse(x + 30, 98, 14, 14, cream);
          rect(x + 7, 102, 46, 14, accent);
        }
      }
      if (sport && !(i % 2)) {
        for (let j = 0; j < 4; j++) {
          const x = 39 + j * 57;
          const hue = ["#d05c37", "#ffcc64", "#f0dbc2", "#468498"][j];
          ctx.save();
          ctx.translate(x, 151);
          ctx.rotate(-0.105);
          ellipse(0, 0, 18, 86, hue);
          rect(-2, -78, 4, 159, ink);
          rect(-16, -32, 32, 9, cream);
          ctx.restore();
        }
      } else {
        rect(13, 166, 231, 82, "#62412a");
        for (let x = 19; x < 242; x += 6) rect(x, 175, 3, 67, "#956347");
        rect(9, 166, 239, 10, ink);
        rect(9, 166, 239, 3, "#ffda86");
        for (let j = 0; j < 3; j++) {
          const x = 47 + 79 * j;
          rect(x - 3, 205, 6, 51, ink);
          ellipse(x, 205, 19, 5, ink);
          ellipse(x, 202, 19, 4, "#c08953");
        }
        rect(65, 145, 33, 20, ink);
        rect(67, 147, 29, 13, "#729898");
        for (let j = 0; j < 8; j++)
          ellipse(188, 153, 4 + random() * 3, 17 + random() * 15, "#495634", random() * 2.7 - 1.35);
        rect(179, 148, 18, 18, cream);
      }
      for (let x = 43; x < 256; x += 85) {
        let y = 42 + random() * 25;
        rect(x - 1, 0, 2, y, ink);
        ellipse(x, y, 15, 12, ink);
        rect(x - 15, y, 30, 11, ink);
        ctx.shadowBlur = 24;
        ctx.shadowColor = "#ffa94e";
        ellipse(x, y + 10, 14, 4, "#ffebbf");
        ctx.shadowBlur = 0;
      }
      const fade = ctx.createRadialGradient(128, 98, 37, 128, 120, 157);
      fade.addColorStop(0, "#38241400");
      fade.addColorStop(1, "#160f18bc");
      rect(0, 0, 256, 256, fade);
      ctx.restore();
    }
  });
}

export function shopWindows() {
  const glass = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: interiors(),
    roughness: 0.19,
    metalness: 0.18,
    emissive: 0xffe3ae,
  });
  glass.userData = { cols: 4, rows: 4 };
  // Trace the view through each pane to the nearest interior wall, floor or
  // ceiling. The virtual rooms sit behind real trim, doors and mullions.
  glass.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 vRoomRay;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        /* glsl */ `
      #include <begin_vertex>
      vec3 n = mat3(modelMatrix)*normal;
      vec3 eye = cameraPosition - (modelMatrix*vec4(position,1.)).xyz;
      vRoomRay = vec3(-dot(eye,cross(vec3(0,1,0),n))/3.5,-eye.y/2.75,dot(eye,n)/2.45);
    `,
      );
    shader.fragmentShader =
      "varying vec3 vRoomRay;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          /* glsl */ `
      vec2 p = fract(vMapUv*4.);
      vec3 origin=vec3(p,0.);
      vec3 direction = normalize(vRoomRay);
      vec3 d = mix(origin,1.-origin,step(vec3(0.),direction))/max(abs(direction),vec3(.0001));
      float travel=min(d.x,min(d.y,d.z));
      vec3 hit=clamp(origin+direction*travel,0.,1.);
      vec2 wallUV = d.x<d.z ? vec2(direction.x>0.?hit.z:1.-hit.z,hit.y) : hit.xy;
      vec2 tile=floor(vMapUv*4.);
      vec2 wall=(tile+mix(vec2(.016),vec2(.984),wallUV))*.25;
      vec3 room=texture2D(map,wall).rgb;
      if (d.x < d.z) room *= vec3(.54,.47,.46);
      float plank=hit.x*8.;
      float footprint=fwidth(plank);
      if (d.y < min(d.x,d.z)) {
        float grain=.74+.14*cos(floor(plank)*5.12);
        float joint=1.-smoothstep(.023,.08+footprint,abs(fract(plank+.5)-.5));
        room=vec3(.137,.083,.044)*grain*(1.-joint*.38);
        if(direction.y>0.) room=vec3(.092,.064,.047);
      }
      room *= .52 + .48*smoothstep(0.,.3,hit.z);
      float trim = min(min(p.x,1.-p.x),min(p.y,1.-p.y));
      float mask = smoothstep(.001,.022,trim);
      float angle=clamp(direction.z,.0,1.);
      float reflectance=pow(1.-angle,3.);
      vec3 outside=vec3(.066,.138,.203)*(.43+p.y*.74);
      float vis=mask*(1.-reflectance*.86);
      diffuseColor.rgb = mix(vec3(.016,.018,.02),outside*.42+room*.37,mask);
      diffuseColor.rgb += outside*reflectance*.73;
    `,
        )
        .replace(
          "#include <emissivemap_fragment>",
          /* glsl */ `
      totalEmissiveRadiance *= room * vis;
    `,
        );
  };
  return glass;
}
