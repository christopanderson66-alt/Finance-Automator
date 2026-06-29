import { createContext, useContext, useEffect, useState } from "react";

export interface AuthUser {
  id: number;
  username: string;
  displayName: string;
  role: "admin" | "spouse";
  visibleEntityIds: number[] | null;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  needsSetup: boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  const fetchMe = async () => {
    try {
      const r = await fetch("/api/auth/me", { credentials: "include" });
      if (r.status === 401) {
        setUser(null);
        const setupCheck = await fetch("/api/auth/setup-status", { credentials: "include" });
        if (setupCheck.ok) {
          const { needsSetup: ns } = await setupCheck.json() as { needsSetup: boolean };
          setNeedsSetup(ns);
        }
      } else if (r.ok) {
        const data = await r.json() as AuthUser;
        setUser(data);
        setNeedsSetup(false);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchMe(); }, []);

  const login = async (username: string, password: string) => {
    const r = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ username, password }),
    });
    if (!r.ok) {
      const data = await r.json() as { error: string };
      throw new Error(data.error ?? "Login failed");
    }
    const data = await r.json() as AuthUser;
    setUser(data);
    setNeedsSetup(false);
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setUser(null);
  };

  const refreshUser = fetchMe;

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, needsSetup, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
