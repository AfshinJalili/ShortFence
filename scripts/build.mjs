import { build } from "vite";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  cpSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  rmSync,
  readdirSync,
  copyFileSync,
} from "node:fs";
import { deflateSync } from "node:zlib";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const outDir = resolve(root, "dist");
const chromeOutDir = resolve(root, "dist-chrome");
const watch = process.argv.includes("--watch");

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? (0xedb88320 ^ (c >>> 1)) : c >>> 1;
  }
  return ~c >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function createPng(size, draw) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = draw(x, y, size);
      const i = row + 1 + x * 4;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
      raw[i + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function writeIcons() {
  const iconsDir = resolve(root, "public/icons");
  mkdirSync(iconsDir, { recursive: true });
  for (const size of [48, 96, 128]) {
    const png = createPng(size, (x, y, s) => {
      const cx = s / 2;
      const cy = s / 2;
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.sqrt(dx * dx + dy * dy);
      const outer = s * 0.46;
      const inner = s * 0.28;
      if (r > outer) return [0, 0, 0, 0];
      if (r > inner) return [30, 110, 80, 255];
      const bar = Math.abs(dx) < s * 0.08 && Math.abs(dy) < s * 0.22;
      if (bar) return [240, 245, 240, 255];
      return [18, 48, 38, 255];
    });
    writeFileSync(resolve(iconsDir, `icon-${size}.png`), png);
  }
}

function copyPublicAssets(targetDir) {
  mkdirSync(targetDir, { recursive: true });
  for (const name of readdirSync(resolve(root, "public"))) {
    if (name.startsWith("manifest.")) continue;
    const from = resolve(root, "public", name);
    const to = resolve(targetDir, name);
    cpSync(from, to, { recursive: true });
  }
}

function writeManifest(targetDir, which) {
  const src = resolve(root, `public/manifest.${which}.json`);
  copyFileSync(src, resolve(targetDir, "manifest.json"));
}

const alias = {
  "@shared": resolve(root, "src/shared"),
};

async function buildScript(entry, fileName) {
  await build({
    configFile: false,
    root,
    resolve: { alias },
    build: {
      outDir,
      emptyOutDir: false,
      sourcemap: true,
      lib: {
        entry: resolve(root, entry),
        formats: ["iife"],
        name: fileName.replace(/[^a-zA-Z0-9]/g, "_"),
        fileName: () => fileName,
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
          entryFileNames: fileName,
        },
      },
    },
    logLevel: "warn",
  });
}

function relocatePage(page) {
  const candidates = [
    resolve(outDir, `src/${page}/index.html`),
    resolve(outDir, `${page}/index.html`),
    resolve(outDir, `${page}.html`),
  ];
  const from = candidates.find((p) => existsSync(p));
  if (!from) {
    throw new Error(`Missing built page for ${page}`);
  }
  let html = readFileSync(from, "utf8");
  html = html
    .replace(/((?:src|href)=")(?:\.\.\/)+assets\//g, "$1assets/")
    .replace(/((?:src|href)=")\/assets\//g, "$1assets/")
    .replace(/((?:src|href)=")\.\/assets\//g, "$1assets/")
    .replaceAll(`src="./main.ts"`, `src="assets/${page}.js"`)
    .replaceAll(`href="./styles.css"`, `href="assets/${page}.css"`);

  const assetsDir = resolve(outDir, "assets");
  if (existsSync(assetsDir)) {
    const files = readdirSync(assetsDir);
    const js = files.find(
      (f) => f === `${page}.js` || (f.startsWith(`${page}-`) && f.endsWith(".js")),
    );
    const css = files.find(
      (f) =>
        f === `${page}.css` || (f.startsWith(`${page}-`) && f.endsWith(".css")),
    );
    if (js && !html.includes(`assets/${js}`)) {
      html = html.replace(
        "</body>",
        `<script type="module" src="assets/${js}"></script>\n</body>`,
      );
    }
    if (css && !html.includes(`assets/${css}`)) {
      html = html.replace(
        "</head>",
        `<link rel="stylesheet" href="assets/${css}" />\n</head>`,
      );
    }
  }

  writeFileSync(resolve(outDir, `${page}.html`), html);
}

async function buildPages() {
  await build({
    configFile: false,
    root,
    resolve: { alias },
    publicDir: false,
    base: "./",
    build: {
      outDir,
      emptyOutDir: false,
      sourcemap: true,
      rollupOptions: {
        input: {
          popup: resolve(root, "src/popup/index.html"),
          options: resolve(root, "src/options/index.html"),
        },
        output: {
          entryFileNames: "assets/[name].js",
          chunkFileNames: "assets/[name].js",
          assetFileNames: "assets/[name][extname]",
        },
      },
    },
    logLevel: "warn",
  });
  relocatePage("popup");
  relocatePage("options");
  rmSync(resolve(outDir, "src"), { recursive: true, force: true });
}

function syncChromeDist() {
  rmSync(chromeOutDir, { recursive: true, force: true });
  cpSync(outDir, chromeOutDir, { recursive: true });
  writeManifest(chromeOutDir, "chrome");
}

async function runOnce() {
  writeIcons();
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  copyPublicAssets(outDir);
  writeManifest(outDir, "firefox");
  await buildScript("src/background/index.ts", "background.js");
  await buildScript("src/content/index.ts", "content.js");
  await buildPages();
  syncChromeDist();
  console.log("ShortFence build complete -> dist/ (Firefox) + dist-chrome/ (Chrome)");
}

if (watch) {
  writeIcons();
  mkdirSync(outDir, { recursive: true });
  const { watch: fsWatch } = await import("node:fs");
  const rebuild = async () => {
    try {
      await runOnce();
    } catch (error) {
      console.error(error);
    }
  };
  await rebuild();
  fsWatch(resolve(root, "src"), { recursive: true }, () => {
    void rebuild();
  });
  fsWatch(resolve(root, "public"), { recursive: true }, () => {
    void rebuild();
  });
  console.log("Watching for changes...");
} else {
  await runOnce();
}
