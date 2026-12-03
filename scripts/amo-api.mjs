// Shared helpers for calling the addons.mozilla.org (AMO) v5 API.
import { createHmac, randomUUID } from "node:crypto";

const AMO_API_BASE = "https://addons.mozilla.org/api/v5";

const b64url = (value) => Buffer.from(value).toString("base64url");

/** Builds a short-lived HS256 JWT for AMO API authentication. */
export function amoJwt(iss, secret, ttlSeconds = 60) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify({ iss, jti: randomUUID(), iat: now, exp: now + ttlSeconds }));
  const sig = createHmac("sha256", secret).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}

/** Calls an AMO API v5 path and returns the Response. */
export async function amoRequest(path, { method = "GET", iss, secret, body, headers = {} } = {}) {
  const url = path.startsWith("http") ? path : `${AMO_API_BASE}${path}`;
  const reqHeaders = { ...headers };
  if (iss && secret) {
    reqHeaders.Authorization = `JWT ${amoJwt(iss, secret)}`;
  }
  return fetch(url, { method, headers: reqHeaders, body });
}
