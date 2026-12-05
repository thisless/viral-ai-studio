import { useQuery } from "@tanstack/react-query";

const API_BASE = "__PORT_5000__".startsWith("__") ? "" : "__PORT_5000__";

// The preview iframe blocks web storage, so the session token lives in memory for
// the lifetime of the tab. A reload signs the demo session back in automatically.
let memoryToken: string | null = null;

export function getToken(): string | null {
  return memoryToken;
}

export function setToken(token: string | null) {
  memoryToken = token;
}

export async function api<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown; retried?: boolean } = {},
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
  // A restarted or reset server invalidates old tokens. Re-enter the demo session
  // once and replay the request instead of leaving the user on an error screen.
  if (res.status === 401 && !options.retried && !path.startsWith("/api/auth/")) {
    setToken(null);
    const demo = await fetch(`${API_BASE}/api/auth/demo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (demo.ok) {
      const data = (await demo.json()) as { token: string };
      setToken(data.token);
      return api<T>(path, { ...options, retried: true });
    }
  }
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

export type EngineStatus = {
  mode: "local" | "model";
  provider: string | null;
  model: string | null;
  source?: "session" | "server" | null;
  keyHint?: string | null;
  connected?: string[];
  note: string;
  message?: string;
};

export const useEngine = (workspaceId?: number) =>
  useQuery({
    queryKey: ["/api/engine", workspaceId ?? null],
    queryFn: () => api<EngineStatus>(`/api/engine${workspaceId ? `?workspaceId=${workspaceId}` : ""}`),
    staleTime: 15_000,
  });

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
