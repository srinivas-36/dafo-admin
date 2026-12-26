/** Talks to the admin API on this same address. The session cookie is not readable here. */

export class ApiError extends Error {
  constructor(message: string, public status: number, public fields: Record<string, string> = {}) {
    super(message);
  }
}

let csrf = "";
let askPassword: (() => Promise<boolean>) | null = null;
let signedOut: (() => void) | null = null;

export function connectApi(handlers: { askPassword: () => Promise<boolean>; signedOut: () => void }) {
  askPassword = handlers.askPassword;
  signedOut = handlers.signedOut;
}

export function setCsrf(token?: string) {
  if (token) csrf = token;
}

function words(value: unknown): string {
  if (Array.isArray(value)) return value.map(words).join(" ");
  if (value && typeof value === "object") return Object.values(value).map(words).join(" ");
  return String(value ?? "");
}

async function toError(response: Response) {
  const data = await response.json().catch(() => null);
  if (!data || typeof data !== "object") {
    return new ApiError(response.status >= 500 ? "The admin server had a problem. Try again in a moment." : "That did not work.", response.status);
  }
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(data)) if (key !== "code" || Array.isArray(value)) fields[key] = words(value);
  const message = fields.detail || Object.values(fields)[0] || "That did not work.";
  return new ApiError(message, response.status, fields);
}

type Options = { method?: string; body?: unknown; background?: boolean; form?: FormData; raw?: boolean };

async function send(path: string, options: Options): Promise<Response> {
  const method = options.method ?? "GET";
  if (method !== "GET" && !csrf) {
    const first = await fetch("/api/panel/csrf", { cache: "no-store" });
    if (first.ok) csrf = (await first.json()).csrf_token;
  }
  const headers: Record<string, string> = { Accept: "application/json" };
  if (method !== "GET") headers["X-CSRFToken"] = csrf;
  if (options.background) headers["X-Panel-Background"] = "1";
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  try {
    return await fetch(`/api/panel/${path}`, {
      method,
      headers,
      cache: "no-store",
      body: options.form ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
    });
  } catch {
    throw new ApiError("Cannot reach the admin server. Check your connection.", 0);
  }
}

export async function api<T = unknown>(path: string, options: Options = {}): Promise<T> {
  let response = await send(path, options);
  if (response.status === 403) {
    const copy = await response.clone().json().catch(() => null);
    if (words(copy?.code) === "confirm_required" && askPassword) {
      if (!(await askPassword())) throw new ApiError("Cancelled.", 0);
      response = await send(path, options);
    }
  }
  if (response.status === 401 && !path.startsWith("auth/")) signedOut?.();
  if (!response.ok) throw await toError(response);
  if (response.status === 204) return undefined as T;
  if (options.raw) return response as T;
  return response.json();
}

export const post = <T = unknown>(path: string, body: unknown = {}) => api<T>(path, { method: "POST", body });
export const patch = <T = unknown>(path: string, body: unknown) => api<T>(path, { method: "PATCH", body });
export const remove = (path: string) => api<void>(path, { method: "DELETE" });

/** Saves a file the server sends. */
export async function download(path: string, name: string, options: Options = {}) {
  const response = await api<Response>(path, { ...options, raw: true });
  saveFile(await response.blob(), name);
}

export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function query(params: Record<string, string | number | undefined>) {
  const out = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== "") out.set(key, String(value));
  const text = out.toString();
  return text ? `?${text}` : "";
}

export type Page<T> = { count: number; page: number; per_page: number; has_next: boolean; results: T[] };
export type Person = { id: number; username: string; photo?: string | null } | null;
export type Member = {
  id: number; name: string; email: string; role: string; is_owner: boolean; permissions: string[]; recovery_codes_left: number;
};
