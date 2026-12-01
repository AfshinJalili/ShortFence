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

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const outDir = resolve(root, "dist");
const chromeOutDir = resolve(root, "dist-chrome");
const watch = process.argv.includes("--watch");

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

// input-switch-polyfill fetches its stylesheet from next to its own module
// (import.meta.resolve), so ship the CSS beside the bundled chunk.
function copySwitchPolyfillCss() {
  const from = resolve(root, "node_modules/input-switch-polyfill/input-switch-polyfill.css");
  if (!existsSync(from)) throw new Error("input-switch-polyfill is not installed");
  mkdirSync(resolve(outDir, "assets"), { recursive: true });
  copyFileSync(from, resolve(outDir, "assets/input-switch-polyfill.css"));
}

function syncChromeDist() {
  rmSync(chromeOutDir, { recursive: true, force: true });
  cpSync(outDir, chromeOutDir, { recursive: true });
  writeManifest(chromeOutDir, "chrome");
}

async function runOnce() {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  copyPublicAssets(outDir);
  writeManifest(outDir, "firefox");
  await buildScript("src/background/index.ts", "background.js");
  await buildScript("src/content/index.ts", "content.js");
  await buildPages();
  copySwitchPolyfillCss();
  syncChromeDist();
  console.log("ShortFence build complete -> dist/ (Firefox) + dist-chrome/ (Chrome)");
}

if (watch) {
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
