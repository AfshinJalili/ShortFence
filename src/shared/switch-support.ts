// Loads the <input type="checkbox" switch> polyfill only where the browser
// lacks native support, then lets CSS reveal the switches.
export async function ensureSwitchSupport(): Promise<void> {
  try {
    if (!("switch" in HTMLInputElement.prototype)) {
      await import("input-switch-polyfill");
    }
  } finally {
    document.documentElement.dataset.switchReady = "";
  }
}
