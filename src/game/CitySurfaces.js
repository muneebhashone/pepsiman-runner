import * as THREE from "three";
import { canvasTexture, globe, seeded } from "./Art.js";
import { shopWindows } from "./ShopWindows.js";
import { palmMaterials } from "./Planting.js";

// Texture sheets share one material across all storefronts or windows in a
// block. Each picture has its own border so lower mips stay inside the frame.
function windows() {
  const rand = seeded(1918);
  return canvasTexture(1024, 1024, (ctx) => {
    for (let n = 0; n < 16; n++) {
      ctx.save();
      ctx.translate((n % 4) * 256, Math.floor(n / 4) * 256);
      ctx.beginPath();
      ctx.rect(0, 0, 256, 256);
      ctx.clip();
      const warm = [1, 5, 6, 11, 13].includes(n);
      const wall = ctx.createLinearGradient(0, 0, 0, 229);
      wall.addColorStop(0, "#1a2127");
      wall.addColorStop(0.48, warm ? "#97664a" : "#485966");
      wall.addColorStop(1, "#1d2a31");
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, 256, 256);
      // Recessed soffit, interior partitions, warm shop lighting.
      ctx.fillStyle = "#181d24";
      ctx.fillRect(0, 0, 256, 32 + rand() * 27);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 3 === 0 ? "#293641" : "#222e37";
        ctx.fillRect(i * 41 + rand() * 9, 160 - rand() * 20, 8 + rand() * 29, 110);
      }
      for (let i = 0; i < (n % 3) + 1; i++) {
        const x = 36 + rand() * 164,
          y = 34 + rand() * 54;
        ctx.fillStyle = "#1c2124";
        ctx.fillRect(x - 1, 0, 2, y);
        ctx.fillStyle = warm ? "#ffcd87" : "#b4c9d3";
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 17;
        ctx.fillRect(x - 10, y, 20, 5);
        ctx.shadowBlur = 0;
      }
      if (n % 3 === 0) {
        const depth = 32 + rand() * 135;
        for (let i = 10; i < depth; i += 6) {
          ctx.fillStyle = "#9a9d9d";
          ctx.fillRect(0, i, 256, 3);
          ctx.fillStyle = "#555e64";
          ctx.fillRect(0, i + 3, 256, 3);
        }
      } else if (n % 3 === 1) {
        for (const side of [0, 1]) {
          const w = 20 + rand() * 48;
          for (let i = 0; i < w; i += 3) {
            ctx.fillStyle = `rgba(220,222,205,${0.28 + Math.sin(i * 0.56) * 0.13})`;
            ctx.fillRect(side ? 256 - i : i, 0, 3, 256);
          }
        }
      }
      const sheen = ctx.createLinearGradient(0, 0, 36, 256);
      sheen.addColorStop(0, "#7ab4d278");
      sheen.addColorStop(0.49, "#49738855");
      sheen.addColorStop(0.82, "#83b7ca25");
      sheen.addColorStop(1, "#0c193a38");
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#111d26";
      ctx.lineWidth = 13;
      ctx.strokeRect(0, 0, 256, 256);
      ctx.fillStyle = "#c2deec60";
      ctx.fillRect(6, 7, 245, 2);
      ctx.fillRect(7, 8, 2, 241);
      ctx.fillStyle = "#152632cf";
      ctx.fillRect(0, 58, 256, 5);
      ctx.fillRect(126, 0, 5, 256);
      ctx.fillStyle = "#bce0ee82";
      ctx.fillRect(0, 63, 256, 1);
      ctx.fillRect(131, 0, 1, 256);
      ctx.restore();
    }
  });
}

const shops = [
  ["PACIFIC", "COFFEE HOUSE", "#074745", "#fff3da"],
  ["Atlantic", "SEAFOOD   /   GRILL", "#154766", "#fceaca"],
  ["TIDE SUPPLY", "SPORTS   &   SURF", "#dcb65d", "#102536"],
  ["PALM COURT", "HOTEL    &    SUITES", "#234149", "#ffdc9e"],
  ["Buena Vista", "ICE CREAM", "#cc583b", "#fff1d4"],
  ["BOARDWALK", "RECORDS", "#282b31", "#ebc59f"],
  ["EL MAR", "MERCADO", "#143137", "#f7e6c6"],
  ["WESTSIDE", "ATHLETICS", "#134ca6", "#e5f1ff"],
];

function signs() {
  return canvasTexture(2048, 1024, (ctx) => {
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.translate((i % 2) * 1024, Math.floor(i / 2) * 128);
      ctx.beginPath();
      ctx.rect(0, 0, 1024, 128);
      ctx.clip();
      const [name, sub, bg, ink] = shops[i % 8];
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1024, 128);
      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (i < 8) {
        ctx.fillRect(32, 14, 960, 2);
        ctx.fillRect(32, 111, 960, 2);
        ctx.font = i === 1 || i === 4 ? "italic bold 85px Georgia" : "800 74px Barlow,Arial";
        ctx.fillText(name, 350, 67, 545);
        ctx.fillRect(677, 40, 2, 48);
        ctx.font = "800 29px Barlow,Arial";
        ctx.fillText(sub, 834, 67, 250);
      } else if (i < 12) {
        ctx.fillStyle = i === 9 ? "#075781" : "#103826";
        ctx.fillRect(0, 0, 1024, 128);
        ctx.strokeStyle = "#d9eae1";
        ctx.lineWidth = 5;
        ctx.strokeRect(7, 7, 1010, 114);
        ctx.fillStyle = "#ebf6f1";
        ctx.font = "800 80px Barlow,Arial";
        ctx.fillText(
          ["Ocean Ave", "Pacific Coast Hwy", "Sunset Blvd", "Downtown"][i - 8],
          512,
          68,
          871,
        );
      } else {
        ctx.fillStyle = ["#002766", "#04132b", "#562d26", "#aa221f"][i - 12];
        ctx.fillRect(0, 0, 1024, 128);
        ctx.strokeStyle = "#ffdb80";
        ctx.lineWidth = 5;
        ctx.strokeRect(11, 8, 1002, 112);
        ctx.fillStyle = "#fff6d7";
        ctx.font = "800 104px Barlow,Arial";
        const text = ["PACIFIC", "CINEMA", "HOTEL", "SUNSET"][i - 12];
        for (let j = 0; j < text.length; j++) {
          ctx.save();
          ctx.translate(56 + (912 * (j + 0.5)) / text.length, 64);
          ctx.rotate(-Math.PI / 2);
          ctx.fillText(text[j], 0, -6, 102);
          ctx.restore();
        }
      }
      ctx.restore();
    }
  });
}

function billboards() {
  return canvasTexture(1024, 1024, (ctx) => {
    for (let i = 0; i < 2; i++) {
      ctx.save();
      ctx.translate(0, i * 512);
      const grad = ctx.createLinearGradient(0, 512, 986, 0);
      grad.addColorStop(0, "#01163c");
      grad.addColorStop(0.62, i ? "#193183" : "#0037db");
      grad.addColorStop(1, i ? "#f01533" : "#00aff9");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 512);
      for (let j = 0; j < 17; j++) {
        ctx.beginPath();
        ctx.arc(780, 245, 202 + j * 13, 0, 2 * Math.PI);
        ctx.strokeStyle = "#ffffff39";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      globe(ctx, 768, 248, 168);
      ctx.fillStyle = "#fff";
      ctx.font = "italic 900 94px Arial";
      ctx.fillText(i ? "MAXIMUM" : "THIRSTY", 57, 199, 493);
      ctx.fillText(i ? "TASTE." : "FOR MORE?", 57, 304, 493);
      ctx.font = "900 43px Arial";
      ctx.fillText("PEPSI", 60, 432);
      ctx.restore();
    }
  });
}

function mineralNoise() {
  const rand = seeded(104);
  const map = canvasTexture(256, 256, (ctx, w, h) => {
    const data = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const value = 194 + rand() * 61;
      data.data.set([value, value, value, 255], i * 4);
    }
    ctx.putImageData(data, 0, 0);
    for (let k = 0; k < 64; k++) {
      ctx.fillStyle = rand() < 0.5 ? "#ffffff27" : "#08080813";
      ctx.fillRect(rand() * w, rand() * h, rand() * 14, rand() * 40);
    }
  });
  map.colorSpace = THREE.NoColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

// In a compiled city block, positions are already measured in metres. Tile
// by physical size so that trim and the wall behind it have the same grain.
function plasterSurface(make, art) {
  const stone = make(
    "stone",
    {
      map: art.plaster,
      normalMap: art.plasterNormal,
      normalScale: new THREE.Vector2(0.64, 0.64),
      roughness: 0.87,
    },
    { casts: true, groundAO: true },
  );
  stone.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 vMasonry;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        /* glsl */ `
      #include <uv_vertex>
      vMasonry=position;
      vec2 grid = abs(normal.y)>.7 ? position.xz : vec2(position.x+position.z,position.y);
      vMapUv = grid/4.;
      vNormalMapUv = grid/2.;
    `,
      );
    shader.fragmentShader =
      "varying vec3 vMasonry;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        /* glsl */ `
      vec3 pigment = texture2D(map,vMapUv).rgb;
      float grit=dot(pigment,vec3(.27,.61,.12));
      float stains=texture2D(map,vMapUv*.25+.371).g;
      float foot=1.-smoothstep(.1,2.6,vMasonry.y);
      float floor=1.-smoothstep(.26,.28,vMasonry.y);
      float wall=.57+grit*1.28+.089*stains;
      float walk=.21+grit*2.13+stains*.34;
      float ao = 1. - foot*(.1 + smoothstep(6.7,8.,abs(vMasonry.x))*.32);
      diffuseColor.rgb*=mix(wall,walk,floor)*ao;
      diffuseColor.rgb+=vec3(.012,.007,.003)*foot*(1.-grit);
    `,
      );
  };
}

function poolOfLight() {
  const map = canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
    g.addColorStop(0, "#fff1cafa");
    g.addColorStop(0.44, "#ffd39490");
    g.addColorStop(0.75, "#ffc37237");
    g.addColorStop(1, "#ffa65900");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  return new THREE.MeshBasicMaterial({
    map,
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    opacity: 0,
  });
}

export function citySurfaces(art, wind) {
  const noise = mineralNoise();
  const glass = windows(),
    shop = signs(),
    poster = billboards();
  const mats = {};
  const make = (name, params, data = {}) => {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, ...params });
    mat.userData = data;
    mats[name] = mat;
    return mat;
  };
  plasterSurface(make, art);
  mats.pool = poolOfLight();
  mats.shop = shopWindows();
  make("fabric", { roughness: 0.88, side: THREE.DoubleSide }, { casts: true });
  const sand = make("sand", { map: noise, roughness: 0.98 });
  sand.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
      #include <uv_vertex>
      vMapUv=position.xz*.18;
    `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      #include <map_fragment>
      float grain=texture2D(map,vMapUv*.21).r;
      float ridge=sin(vMapUv.x*139.+5.*sin(vMapUv.y*9.)+grain*4.);
      diffuseColor.rgb*=vec3(.93,.91,.82)*(.42+grain*.69+ridge*.037);
    `,
    );
  };
  make("metal", { roughness: 0.44, metalness: 0.53 }, { casts: true, groundAO: true });
  make("detail", { roughness: 0.6, metalness: 0.15 }, { groundAO: true });
  make(
    "glass",
    { map: glass, roughness: 0.175, metalness: 0.39, emissiveMap: glass, emissive: 0xffce97 },
    { cols: 4, rows: 4 },
  );
  make(
    "sign",
    { map: shop, roughness: 0.55, emissiveMap: shop, emissive: 0xffeedb },
    { cols: 2, rows: 8 },
  );
  make(
    "poster",
    { map: poster, roughness: 0.5, emissiveMap: poster, emissive: 0xffffff },
    { rows: 2 },
  );
  mats.lamp = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const contact = canvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 32);
    g.addColorStop(0, "rgba(0,0,0,.61)");
    g.addColorStop(0.44, "rgba(0,0,0,.28)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  mats.contact = new THREE.MeshBasicMaterial({
    map: contact,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  Object.assign(mats, palmMaterials(wind));
  for (const name in mats) mats[name].name = name;
  return mats;
}
