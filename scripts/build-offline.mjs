/**
 * Make one portable file from the same entry point used by the web build.
 * Inline code, CSS, fonts and art so file:// never has to fetch a sibling.
 * Build in memory to leave an existing web build in dist/ intact.
 */
import { build } from "vite";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = fileURLToPath(new URL("../", import.meta.url));
const types = {
  ".glb": "model/gltf-binary",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
};
async function inline(path) {
  const bytes = await readFile(root + "public/" + path);
  return "data:" + types[extname(path)] + ";base64," + bytes.toString("base64");
}

const art = {};
for (const name of await readdir(root + "public/art")) {
  if (/\.(glb|webp)$/.test(name)) art[name] = await inline("art/" + name);
}

const { output } = await build({
  root,
  configFile: false,
  logLevel: "warn",
  define: { "import.meta.env.RUNNER_EMBEDDED_ART": JSON.stringify(art) },
  build: {
    write: false,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});

const code = output.filter((entry) => entry.type === "chunk");
assert.equal(code.length, 1, "Offline build requires one script");
const css = output.find((entry) => entry.fileName.endsWith(".css"));
let html = output.find((entry) => entry.fileName === "index.html").source;
html = html.replace(/<link\b[^>]*rel="preload"[^>]*>/g, "");
html = html.replace(
  /<link\b[^>]*rel="stylesheet"[^>]*>/,
  () => "<style>" + css.source + "</style>",
);
for (const name of await readdir(root + "public/fonts")) {
  if (name.endsWith(".woff2"))
    html = html.replaceAll("/fonts/" + name, await inline("fonts/" + name));
}
for (const name of ["favicon.svg", "art/title.svg"]) {
  html = html.replaceAll("/" + name, await inline(name));
}

const licenseFiles = ["node_modules/three/LICENSE", "public/fonts/OFL.txt"];
const credits = await Promise.all(licenseFiles.map((file) => readFile(root + file, "utf8")));
const script = code[0].code.replace(/<\/script/gi, "<\\/script");
html = html.replace(
  /<script\b[^>]*src="[^"]+"[^>]*><\/script>/,
  () =>
    '<script type="text/plain" id="licenses">' +
    credits.join("\n\n") +
    '</script>\n<script type="module">' +
    script +
    "</script>",
);
assert.ok(html.includes(script), "Entry script was not inlined");
assert.doesNotMatch(
  html,
  /(?:src|href)="\/|url\(["']?\//,
  "Offline build still has a root-relative asset",
);
await mkdir(root + "exports/", { recursive: true });
await writeFile(root + "exports/Pepsiman-Runner.html", html);
console.log(
  "Created exports/Pepsiman-Runner.html (" +
    (Buffer.byteLength(html) / 1048576).toFixed(2) +
    " MiB)",
);
