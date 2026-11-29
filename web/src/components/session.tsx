"use client";

import { Lock, LogIn } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, post, type SessionUser } from "@/lib/api";
import { ButtonLink, EmptyState } from "./ds";

type Ctx = { user: SessionUser | null; loading: boolean; refresh: () => Promise<void>; logout: () => Promise<void> };
const SessionContext = createContext<Ctx>({ user: null, loading: true, refresh: async () => {}, logout: async () => {} });

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try { setUser((await api<{ user: SessionUser | null }>("/api/auth/me")).user); } catch { setUser(null); } finally { setLoading(false); }
  }, []);
  const logout = useCallback(async () => { await post("/api/auth/logout"); setUser(null); }, []);
  useEffect(() => { refresh(); }, [refresh]);
  return <SessionContext.Provider value={{ user, loading, refresh, logout }}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);

export function RequireRole({ roles, children }: { roles?: string[]; children: React.ReactNode }) {
  const { user, loading } = useSession();
  if (loading) return <div className="card h-40 animate-pulse" />;
  if (!user)
    return (
      <EmptyState icon={Lock} title="Authorised staff only">
        <p>Sign in with a staff account to use this view.</p>
        <ButtonLink href="/login" icon={LogIn} className="mt-4">Staff sign in</ButtonLink>
      </EmptyState>
    );
  if (roles && !roles.includes(user.role))
    return <EmptyState icon={Lock} title="Not available for your role">Your role ({user.role_label}) does not have access to this view.</EmptyState>;
  return <>{children}</>;
}
