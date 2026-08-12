import { PRODUCT_NAME } from "./brand";

let enabled = false;

export function setDebugLogging(value: boolean): void {
  enabled = value;
}

export function logDebug(...args: unknown[]): void {
  if (!enabled) return;
  console.debug(`[${PRODUCT_NAME}]`, ...args);
}

export function logWarn(...args: unknown[]): void {
  console.warn(`[${PRODUCT_NAME}]`, ...args);
}

export function logError(...args: unknown[]): void {
  console.error(`[${PRODUCT_NAME}]`, ...args);
}
