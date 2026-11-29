"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity, Building2, ChevronDown, FlaskConical, LayoutDashboard, LogIn, LogOut, MapPin, Menu, Route, Send, ShieldCheck, Truck, X,
  type LucideIcon,
} from "lucide-react";
import { useSession } from "./session";
import { cx } from "./ds";

type NavItem = { href: string; label: string; icon: LucideIcon; staff?: boolean };
const NAV: { group: string; items: NavItem[] }[] = [
  { group: "Insights", items: [{ href: "/overview", label: "Overview", icon: LayoutDashboard }, { href: "/regions", label: "Regional pressure", icon: Activity }] },
  { group: "Care", items: [{ href: "/find", label: "Find care", icon: MapPin }, { href: "/referrals", label: "Referrals", icon: Send, staff: true }] },
  { group: "Operations", items: [{ href: "/operations", label: "Facility operations", icon: Building2, staff: true }, { href: "/optimizer", label: "Supply optimizer", icon: Truck, staff: true }] },
];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-600 text-white shadow-sm shadow-primary-600/30">
        <Route className="h-5 w-5" strokeWidth={2.2} />
      </span>
      <span className="text-lg font-bold tracking-tight text-ink">Care<span className="text-primary-600">Route</span></span>
    </Link>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  const { user } = useSession();
  const active = (href: string) => path.startsWith(href);
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-6 pt-6"><Logo /></div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3">
        {NAV.map((g) => (
          <div key={g.group}>
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">{g.group}</p>
            <ul className="space-y-0.5">
              {g.items.map(({ href, label, icon: Icon, staff }) => (
                <li key={href}>
                  <Link href={href} onClick={onNavigate} className={cx(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                    active(href) ? "bg-primary-50 text-primary-700" : "text-ink-2 hover:bg-subtle",
                  )}>
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                    <span className="flex-1">{label}</span>
                    {staff && !user && <ShieldCheck className="h-3.5 w-3.5 text-faint" aria-label="Staff only" />}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="m-3 rounded-2xl border border-line bg-subtle p-3.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-ink-2"><FlaskConical className="h-3.5 w-3.5 text-primary-600" />Prototype data</div>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">Regional analytics are simulated; facilities, stock and patients are synthetic. In an emergency call 999.</p>
      </div>
    </div>
  );
}

function initials(name: string) {
  return name.replace(/\(.*\)/, "").split(" ").filter((w) => /^[A-Z]/.test(w) && w !== "Dr" && w !== "Nurse").slice(0, 2).map((w) => w[0]).join("");
}

function UserMenu() {
  const { user, loading, logout } = useSession();
  const [open, setOpen] = useState(false);
  if (loading) return <div className="h-10 w-40 animate-pulse rounded-full bg-subtle" />;
  if (!user)
    return (
      <Link href="/login" className="inline-flex h-10 items-center gap-2 rounded-full bg-primary-600 px-4 text-sm font-semibold text-white hover:bg-primary-700">
        <LogIn className="h-4 w-4" />Staff sign in
      </Link>
    );
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2.5 rounded-full border border-line bg-surface py-1 pl-1 pr-3 hover:bg-subtle">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-primary-100 text-xs font-bold text-primary-700">{initials(user.name)}</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-semibold">{user.name}</span>
          <span className="block text-[11px] text-muted">{user.role_label}</span>
        </span>
        <ChevronDown className="h-4 w-4 text-muted" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-line bg-surface p-2 shadow-lg">
          <p className="px-3 pb-2 pt-1 text-xs text-muted">{user.facility}</p>
          <button onClick={() => { setOpen(false); logout(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-2 hover:bg-subtle">
            <LogOut className="h-4 w-4" />Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  if (path === "/") return <>{children}</>;

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-line bg-surface lg:block"><Sidebar /></aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-surface shadow-xl">
            <button onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-6 grid h-8 w-8 place-items-center rounded-full hover:bg-subtle"><X className="h-4 w-4" /></button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur md:px-8">
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface lg:hidden"><Menu className="h-4 w-4" /></button>
        <div className="lg:hidden"><Logo /></div>
        <div className="ml-auto"><UserMenu /></div>
      </header>
      <main className="mx-auto max-w-[1400px] px-4 py-6 md:px-8 md:py-8">{children}</main>
    </div>
  );
}
