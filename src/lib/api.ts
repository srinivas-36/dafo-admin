import type { Paginated, User } from "@/lib/types";
import { getCsrfToken } from "@/lib/cookies";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(
  /\/$/,
  "",
);
const USER_KEY = "dafotalk_admin_user";

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function persistUser(user: User) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem(USER_KEY);
}

async function ensureCsrfCookie(): Promise<string | null> {
  const existing = getCsrfToken();
  if (existing) return existing;
  await fetch(`${API_BASE}/api/csrf/`, {
    method: "GET",
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  return getCsrfToken();
}

function resolveRequestUrl(path: string): URL {
  if (path.startsWith("http")) return new URL(path);
  return new URL(`${API_BASE}${path}`);
}

function formatErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const data = body as Record<string, unknown>;

  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.detail)) return data.detail.map(String).join(" ");
  const parts: string[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (Array.isArray(value)) parts.push(`${key}: ${value.map(String).join(", ")}`);
    else if (typeof value === "string") parts.push(`${key}: ${value}`);
  }
  return parts.length ? parts.join(" · ") : fallback;
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  params?: Record<string, string | number | boolean | null | undefined>;
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, params } = options;

  const url = resolveRequestUrl(path);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value === null || value === undefined || value === "") continue;
      const queryKey = key === "per_page" ? "page_size" : key;
      url.searchParams.set(queryKey, String(value));
    }
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const unsafe = !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
  if (unsafe) {
    const csrf = await ensureCsrfCookie();
    if (csrf) headers["X-CSRFToken"] = csrf;
  }

  const res = await fetch(url.toString(), {
    method,
    headers,
    credentials: "include",
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    throw new ApiError(
      formatErrorMessage(parsed, `Request failed (${res.status})`),
      res.status,
      parsed,
    );
  }

  return parsed as T;
}

export async function sessionSignIn(email: string, password: string): Promise<User> {
  await ensureCsrfCookie();
  const data = await apiRequest<{ user: User }>("/api/v1/master-data/session/login/", {
    method: "POST",
    body: { email, password },
  });
  return data.user;
}

export async function sessionMe(): Promise<User> {
  return apiRequest<User>("/api/v1/master-data/session/me/");
}

export async function sessionLogout(): Promise<void> {
  try {
    await apiRequest<void>("/api/v1/master-data/session/logout/", { method: "POST" });
  } catch {
    // Session may already be gone; local logout still proceeds.
  }
}

export async function listResource<T>(
  endpoint: string,
  params?: Record<string, string | number | boolean | null | undefined>,
): Promise<Paginated<T>> {
  return apiRequest<Paginated<T>>(endpoint, { params });
}

export async function createResource<T>(endpoint: string, body: unknown): Promise<T> {
  return apiRequest<T>(endpoint, { method: "POST", body });
}

export async function updateResource<T>(
  endpoint: string,
  id: string | number,
  body: unknown,
): Promise<T> {
  return apiRequest<T>(`${endpoint}${id}/`, { method: "PATCH", body });
}

export async function softDeleteResource<T>(endpoint: string, id: string | number): Promise<T> {
  return apiRequest<T>(`${endpoint}${id}/`, { method: "DELETE" });
}

export async function restoreResource<T>(endpoint: string, id: string | number): Promise<T> {
  return apiRequest<T>(`${endpoint}${id}/restore/`, { method: "POST" });
}

export async function hardDeleteResource(endpoint: string, id: string | number): Promise<void> {
  return apiRequest<void>(`${endpoint}${id}/hard-delete/`, { method: "DELETE" });
}

export { API_BASE };
