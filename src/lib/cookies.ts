/** Django CSRF cookie. Readable by JS so it can be copied into X-CSRFToken. */
export const CSRF_COOKIE_NAME = "csrftoken";

/** Django session cookie. HttpOnly — the browser sends it; JS cannot read it. */
export const SESSION_COOKIE_NAME = "sessionid";

/** Next.js HMR cookie. Same host as Django cookies; never use it as CSRF or session. */
export const NEXT_HMR_COOKIE_NAME = "__next_hmr_refresh_hash__";

export function parseCookies(
  raw = typeof document === "undefined" ? "" : document.cookie,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw) return out;

  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(part.slice(idx + 1).trim());
    } catch {
      out[key] = part.slice(idx + 1).trim();
    }
  }

  return out;
}

/** Exact `csrftoken` value only. Ignores sessionid and Next HMR cookies. */
export function getCsrfToken(): string | null {
  const value = parseCookies()[CSRF_COOKIE_NAME];
  return value || null;
}
