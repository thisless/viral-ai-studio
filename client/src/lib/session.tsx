import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, getToken, setToken } from "./api";

type SessionState = {
  ready: boolean;
  authed: boolean;
  demo: boolean;
  error: string | null;
  enterDemo: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, name: string, password: string) => Promise<void>;
  logout: () => void;
};

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const existing = getToken();
      if (existing) {
        try {
          await api("/api/me");
          if (!alive) return;
          setAuthed(true);
          setDemo(true);
          setReady(true);
          return;
        } catch {
          setToken(null);
        }
      }
      try {
        const res = await api<{ token: string }>("/api/auth/demo", { method: "POST", body: {} });
        if (!alive) return;
        setToken(res.token);
        setAuthed(true);
        setDemo(true);
      } catch {
        if (!alive) return;
        setError("Could not reach the studio server.");
      }
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const enterDemo = async () => {
    setError(null);
    const res = await api<{ token: string }>("/api/auth/demo", { method: "POST", body: {} });
    setToken(res.token);
    setAuthed(true);
    setDemo(true);
  };

  const login = async (email: string, password: string) => {
    setError(null);
    const res = await api<{ token: string }>("/api/auth/login", { method: "POST", body: { email, password } });
    setToken(res.token);
    setAuthed(true);
    setDemo(false);
  };

  const register = async (email: string, name: string, password: string) => {
    setError(null);
    const res = await api<{ token: string }>("/api/auth/register", { method: "POST", body: { email, name, password } });
    setToken(res.token);
    setAuthed(true);
    setDemo(false);
  };

  const logout = () => {
    setToken(null);
    setAuthed(false);
    setDemo(false);
  };

  return (
    <SessionContext.Provider value={{ ready, authed, demo, error, enterDemo, login, register, logout }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}
