"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, post, type SessionUser } from "@/lib/api";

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

export function UserMenu() {
  const { user, loading, logout } = useSession();
  if (loading) return null;
  if (!user) return <Link href="/login" className="rounded-md bg-brand-600 px-3 py-1.5 text-sm text-white hover:bg-brand-700">Staff sign in</Link>;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-right leading-tight"><span className="font-medium">{user.name}</span><span className="block text-xs text-slate-500">{user.role_label} · {user.facility}</span></span>
      <button onClick={logout} className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50">Sign out</button>
    </div>
  );
}

export function RequireRole({ roles, children }: { roles?: string[]; children: React.ReactNode }) {
  const { user, loading } = useSession();
  if (loading) return <div className="card text-sm text-slate-500">Checking sign-in…</div>;
  if (!user)
    return <div className="card text-sm">This view is for authorised staff. <Link href="/login" className="font-medium text-brand-700 underline">Sign in</Link> to continue.</div>;
  if (roles && !roles.includes(user.role))
    return <div className="card text-sm">Your role ({user.role_label}) does not have access to this view.</div>;
  return <>{children}</>;
}
