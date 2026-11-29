"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { DataNote, PageHeader } from "@/components/ui";
import { api, post } from "@/lib/api";

type Account = { username: string; name: string; role_label: string; facility: string };
const HOME: Record<string, string> = { referring_clinician: "/referrals", receiving_clinician: "/referrals", facility_admin: "/operations", planner: "/optimizer" };

export default function Login() {
  const router = useRouter();
  const { refresh } = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);

  useEffect(() => { api<Account[]>("/api/auth/demo-accounts").then(setAccounts).catch(() => {}); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const u = await post<{ role: string }>("/api/auth/login", { username, password });
      await refresh();
      router.push(HOME[u.role] ?? "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Staff sign in" subtitle="Referrals, operations and supply decisions are restricted by role and facility. Patients can use Find care without signing in." />
      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={submit} className="card space-y-3">
          <label className="block text-sm font-medium">Username<input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" /></label>
          <label className="block text-sm font-medium">Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" /></label>
          {error && <p className="text-sm text-rose-700">{error}</p>}
          <button className="w-full rounded-md bg-brand-600 py-2 text-white hover:bg-brand-700">Sign in</button>
        </form>
        <div className="card">
          <h2 className="text-sm font-medium">Demo accounts (synthetic)</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {accounts.map((a) => (
              <li key={a.username}>
                <button onClick={() => setUsername(a.username)} className="text-left hover:text-brand-700">
                  <span className="font-mono text-brand-700">{a.username}</span>
                  <span className="block text-xs text-slate-500">{a.role_label} · {a.facility}</span>
                </button>
              </li>
            ))}
          </ul>
          <DataNote>Demo password is provided in the project README. Accounts exist only for the prototype.</DataNote>
        </div>
      </div>
    </div>
  );
}
