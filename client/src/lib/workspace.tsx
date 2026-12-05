import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useWorkspaces } from "./api";
import type { Workspace } from "./types";

type WorkspaceState = {
  workspaces: Workspace[];
  loading: boolean;
  currentId: number | null;
  current: Workspace | null;
  setCurrentId: (id: number) => void;
  refresh: () => void;
};

const WorkspaceContext = createContext<WorkspaceState | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { data, isLoading, refetch } = useWorkspaces();
  const workspaces = data ?? [];
  const [currentId, setCurrentId] = useState<number | null>(null);

  useEffect(() => {
    if (workspaces.length === 0) return;
    if (currentId === null || !workspaces.some((w) => w.id === currentId)) {
      setCurrentId(workspaces[0].id);
    }
  }, [workspaces, currentId]);

  const current = useMemo(
    () => workspaces.find((w) => w.id === currentId) ?? null,
    [workspaces, currentId],
  );

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        loading: isLoading,
        currentId,
        current,
        setCurrentId: (id: number) => setCurrentId(id),
        refresh: () => void refetch(),
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
