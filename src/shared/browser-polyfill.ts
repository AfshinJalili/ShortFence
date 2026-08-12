const root = globalThis as typeof globalThis & {
  browser?: typeof browser;
  chrome?: typeof browser;
};

if (typeof root.browser === "undefined" && root.chrome) {
  root.browser = root.chrome;
}

export {};
