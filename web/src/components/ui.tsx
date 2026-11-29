import type { Freshness } from "@/lib/api";

const tones = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-rose-50 text-rose-800 ring-rose-200",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  brand: "bg-brand-50 text-brand-700 ring-brand-100",
};

export type Tone = keyof typeof tones;

export function Badge({ tone = "slate", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${tones[tone]}`}>{children}</span>;
}

export function FreshnessBadge({ f }: { f: Freshness }) {
  if (f.state === "unverified")
    return <Badge tone="red">Unverified · updated {(f.hours_ago / 24).toFixed(1)} days ago</Badge>;
  if (f.state === "ageing") return <Badge tone="amber">Reported {Math.round(f.hours_ago)}h ago</Badge>;
  return <Badge tone="green">Reported {Math.round(f.hours_ago)}h ago</Badge>;
}

export const levelTone = (level: string): Tone =>
  level === "Critical" ? "red" : level === "High" ? "amber" : level === "Elevated" ? "amber" : "green";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-brand-900">{title}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-sm text-slate-600">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function DataNote({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-xs italic text-slate-500">{children}</p>;
}

export function ErrorState({ error }: { error: unknown }) {
  return (
    <div className="card border-rose-200 bg-rose-50 text-sm text-rose-800">
      Could not load data: {error instanceof Error ? error.message : "unknown error"}. No values are shown rather than
      guessing. Check the API is running and try again.
    </div>
  );
}
