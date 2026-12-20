// Small wrapper around fetch for the Planning server.
// In development Vite proxies /api to the server. If the website is hosted
// separately from the server, set VITE_API_URL (e.g. https://my-server.com).
const base = () => (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code; // "network", "wrongLogin", "usernameTaken", ...
    this.status = status; // 0 when the server could not be reached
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
    throw new ApiError("network", 0);
  }
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* not JSON */
  }
  if (!res.ok) {
    // an HTML 404 means there is no /api here at all (e.g. the server was not deployed)
    throw new ApiError(json?.error || (res.status === 404 ? "noServer" : "server"), res.status);
  }
  return json;
}
