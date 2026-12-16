import { createRequire } from "node:module";
import { defineConfig } from "vite";

const require = createRequire(import.meta.url);

// Three's prebuilt module embeds every shader string. Use the same release's
// modular entry in production so the static GLSL can be cached separately.
export default defineConfig(({ command }) =>
  command === "build"
    ? {
        resolve: {
          alias: [{ find: /^three$/, replacement: require.resolve("three/src/Three.js") }],
        },
        build: {
          rollupOptions: {
            output: {
              manualChunks(id) {
                if (/\/three\/src\/renderers\/shaders\/(ShaderChunk|ShaderLib)\//.test(id))
                  return "shaders";
                if (id.includes("/three/src/")) return "three";
              },
            },
          },
        },
      }
    : {},
);
