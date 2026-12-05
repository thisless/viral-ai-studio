import { useQuery } from "@tanstack/react-query";

const API_BASE = "__PORT_5000__".startsWith("__") ? "" : "__PORT_5000__";

const TOKEN_KEY = "viral-studio-token";
let memoryToken: string | null = null;

export function getToken(): string | null {
  if (memoryToken) return memoryToken;
  try {
    memoryToken = sessionStorage.getItem(TOKEN_KEY);
  } catch {
    memoryToken = null;
  }
  return memoryToken;
}

export function setToken(token: string | null) {
  memoryToken = token;
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* sandboxed iframe — memory only */
  }
}

export async function api<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) {
    let message = res.statusText;
    try {
      const data = await res.json();
      message = data.message ?? message;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export function exportUrl(workspaceId: number, format: "json" | "csv", runId?: number) {
  const token = getToken() ?? "";
  const q = new URLSearchParams({ format, token });
  if (runId) q.set("runId", String(runId));
  return `${API_BASE}/api/workspaces/${workspaceId}/export?${q.toString()}`;
}

export const useWorkspaces = () =>
  useQuery({ queryKey: ["/api/workspaces"], queryFn: () => api<import("./types").Workspace[]>("/api/workspaces") });

export const useRoles = (workspaceId?: number) =>
  useQuery({
    queryKey: ["/api/workspaces", workspaceId, "roles"],
    queryFn: () => api<import("./types").Role[]>(`/api/workspaces/${workspaceId}/roles`),
    enabled: !!workspaceId,
  });

export const usePrompts = (workspaceId?: number) =>
  useQuery({
    queryKey: ["/api/workspaces", workspaceId, "prompts"],
    queryFn: () => api<import("./types").Prompt[]>(`/api/workspaces/${workspaceId}/prompts`),
    enabled: !!workspaceId,
  });

export const useSchedules = (workspaceId?: number) =>
  useQuery({
    queryKey: ["/api/workspaces", workspaceId, "schedules"],
    queryFn: () => api<import("./types").ScheduleItem[]>(`/api/workspaces/${workspaceId}/schedules`),
    enabled: !!workspaceId,
  });

export const useRuns = (workspaceId?: number) =>
  useQuery({
    queryKey: ["/api/workspaces", workspaceId, "runs"],
    queryFn: () => api<import("./types").Run[]>(`/api/workspaces/${workspaceId}/runs`),
    enabled: !!workspaceId,
  });

export const useRun = (runId?: number) =>
  useQuery({
    queryKey: ["/api/runs", runId],
    queryFn: () => api<import("./types").Run>(`/api/runs/${runId}`),
    enabled: !!runId,
  });
