// Small wrapper around fetch for the Planning server.
// In development Vite proxies /api to the server. If the website is hosted
// separately from the server, set VITE_API_URL (e.g. https://my-server.com).
import en from "../i18n/en.js";

const base = () => (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

// a picture of a user (the address can't be guessed, see server/accounts.js)
export const pictureUrl = (id) => `${base()}/api/avatar?id=${id}`;

// what went wrong -> the key of its translation
export const errorKey = (e) => (e?.code && `err.${e.code}` in en ? `err.${e.code}` : "err.server");

export class ApiError extends Error {
  constructor(code, status, request = "") {
    super(code);
    this.code = code; // "network", "wrongLogin", "usernameTaken", ...
    this.status = status; // 0 when the server could not be reached
    this.request = request; // e.g. "POST https://site.com/api/login", for error messages
  }
}

export async function api(path, { method = "GET", body, token } = {}) {
  let res;
  try {
    res = await fetch(base() + path, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("network", 0, `${method} ${base() + path}`);
  }
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* not JSON */
  }
  if (!res.ok) {
    // an HTML 404 means there is no /api here at all (e.g. the server was not deployed)
    throw new ApiError(json?.error || (res.status === 404 ? "noServer" : "server"), res.status, `${method} ${base() + path}`);
  }
  return json;
}
