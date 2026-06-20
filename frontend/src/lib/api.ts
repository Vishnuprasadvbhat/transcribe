import { API_BASE } from "./config";
import { getToken, useAuth } from "@/store/auth";
import type {
  Integrations,
  SessionDetail,
  SessionSummary,
  Token,
  UserPublic,
} from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers, ...rest } = options;
  const finalHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...(headers as Record<string, string>),
  };
  if (auth) {
    const token = getToken();
    if (token) finalHeaders["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...rest, headers: finalHeaders });

  if (res.status === 401) {
    useAuth.getState().logout();
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? detail;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  register: (username: string, password: string) =>
    request<Token>("/api/auth/register", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ username, password }),
    }),

  login: (username: string, password: string) =>
    request<Token>("/api/auth/login", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ username, password }),
    }),

  me: () => request<UserPublic>("/api/users/me"),

  updateIntegrations: (integrations: Integrations) =>
    request<UserPublic>("/api/users/me/integrations", {
      method: "PUT",
      body: JSON.stringify(integrations),
    }),

  testIntegration: (target: string) =>
    request<{ result: string }>(
      `/api/users/me/integrations/test?target=${encodeURIComponent(target)}`,
      { method: "POST" }
    ),

  createSession: (title?: string) =>
    request<SessionDetail>("/api/sessions", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),

  listSessions: (params: { limit?: number; page?: number; search?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.limit) q.set("limit", String(params.limit));
    if (params.page) q.set("page", String(params.page));
    if (params.search) q.set("search", params.search);
    const qs = q.toString();
    return request<SessionSummary[]>(`/api/sessions${qs ? `?${qs}` : ""}`);
  },

  getSession: (id: string) => request<SessionDetail>(`/api/sessions/${id}`),

  dispatch: (id: string, targets: string[]) =>
    request<{ dispatched: Record<string, string> }>(
      `/api/sessions/${id}/dispatch`,
      { method: "POST", body: JSON.stringify({ targets }) }
    ),
};
