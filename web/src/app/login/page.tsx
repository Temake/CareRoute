"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Building2, Check, ClipboardList, Lock, LogIn, Send, Stethoscope, Truck, User, type LucideIcon } from "lucide-react";
import { useSession } from "@/components/session";
import { Button, Callout, Chip, DataNote, IconTile, cx } from "@/components/ds";
import { api, post } from "@/lib/api";

type Account = { username: string; name: string; role_label: string; facility: string };
const HOME: Record<string, string> = { referring_clinician: "/referrals", receiving_clinician: "/referrals", facility_admin: "/operations", planner: "/optimizer" };
const ROLE_ICON: Record<string, LucideIcon> = {
  "Referring clinician": Send,
  "Receiving clinician": Stethoscope,
  "Facility administrator": Building2,
  "Regional supply planner": Truck,
};

export default function Login() {
  const router = useRouter();
  const { refresh } = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);

  useEffect(() => { api<Account[]>("/api/auth/demo-accounts").then(setAccounts).catch(() => {}); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setBusy(true);
    try {
      const u = await post<{ role: string }>("/api/auth/login", { username, password });
      await refresh();
      router.push(HOME[u.role] ?? "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-5xl py-4 md:py-10">
      <div className="grid overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)] md:grid-cols-2">
        <form onSubmit={submit} className="space-y-5 p-6 md:p-10">
          <div>
            <IconTile icon={Lock} />
            <h1 className="mt-4 text-2xl font-bold tracking-tight">Staff sign in</h1>
            <p className="mt-1.5 text-sm text-muted">Referrals, operations and supply decisions are restricted by role and facility. Patients can use Find care without signing in.</p>
          </div>
          <label className="block">
            <span className="label">Username</span>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
              <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" className="field pl-9" />
            </div>
          </label>
          <label className="block">
            <span className="label">Password</span>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="field pl-9" />
            </div>
          </label>
          {error && <Callout tone="danger">{error}</Callout>}
          <Button icon={LogIn} size="lg" className="w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
        </form>

        <div className="border-t border-line bg-subtle/70 p-6 md:border-l md:border-t-0 md:p-10">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><ClipboardList className="h-4 w-4 text-primary-600" />Demo accounts</h2>
            <Chip tone="neutral">synthetic</Chip>
          </div>
          <ul className="mt-4 space-y-2">
            {accounts.map((a) => {
              const Icon = ROLE_ICON[a.role_label] ?? User;
              const selected = username === a.username;
              return (
                <li key={a.username}>
                  <button type="button" onClick={() => setUsername(a.username)} className={cx(
                    "flex w-full items-center gap-3 rounded-2xl border bg-surface p-3 text-left transition",
                    selected ? "border-primary-400 ring-4 ring-primary-100" : "border-line hover:border-primary-200",
                  )}>
                    <IconTile icon={Icon} tone={selected ? "primary" : "neutral"} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{a.role_label}</span>
                      <span className="block truncate text-[11px] text-muted">{a.facility}</span>
                      <span className="block font-mono text-[11px] text-primary-700">{a.username}</span>
                    </span>
                    {selected && <Check className="h-4 w-4 text-primary-600" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <DataNote>Demo password is provided in the project README. Accounts exist only for the prototype.</DataNote>
        </div>
      </div>
    </div>
  );
}
