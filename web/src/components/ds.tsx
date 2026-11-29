import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import type { Freshness } from "@/lib/api";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Variant = "primary" | "secondary" | "ghost" | "danger";
const btn: Record<Variant, string> = {
  primary: "bg-primary-600 text-white hover:bg-primary-700 shadow-sm shadow-primary-600/20",
  secondary: "bg-surface text-ink border border-line hover:bg-subtle",
  ghost: "text-ink-2 hover:bg-subtle",
  danger: "bg-surface text-danger-700 border border-danger-600/30 hover:bg-danger-50",
};
const size = { sm: "h-8 px-3 text-xs gap-1.5", md: "h-10 px-4 text-sm gap-2", lg: "h-11 px-5 text-sm gap-2" };

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof size; icon?: LucideIcon };

export function Button({ variant = "primary", size: s = "md", icon: Icon, className, children, ...rest }: BtnProps) {
  return (
    <button {...rest} className={cx("inline-flex items-center justify-center rounded-full font-semibold transition disabled:cursor-not-allowed disabled:opacity-50", btn[variant], size[s], className)}>
      {Icon && <Icon className="h-4 w-4" strokeWidth={2} />}
      {children}
    </button>
  );
}

export function ButtonLink({ href, variant = "primary", size: s = "md", icon: Icon, className, children }: { href: string; variant?: Variant; size?: keyof typeof size; icon?: LucideIcon; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={cx("inline-flex items-center justify-center rounded-full font-semibold transition", btn[variant], size[s], className)}>
      {Icon && <Icon className="h-4 w-4" strokeWidth={2} />}
      {children}
    </Link>
  );
}

export function IconButton({ icon: Icon, label, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button aria-label={label} title={label} {...rest} className={cx("grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-ink-2 transition hover:bg-subtle", className)}>
      <Icon className="h-4 w-4" />
    </button>
  );
}

export function IconTile({ icon: Icon, tone = "primary" }: { icon: LucideIcon; tone?: Tone }) {
  return (
    <span className={cx("grid h-9 w-9 shrink-0 place-items-center rounded-xl", tileTone[tone])}>
      <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
    </span>
  );
}

export type Tone = "primary" | "success" | "warning" | "danger" | "neutral";
const tileTone: Record<Tone, string> = {
  primary: "bg-primary-50 text-primary-600",
  success: "bg-success-50 text-success-700",
  warning: "bg-warning-50 text-warning-700",
  danger: "bg-danger-50 text-danger-700",
  neutral: "bg-subtle text-ink-2",
};
const chipTone: Record<Tone, string> = {
  primary: "bg-primary-50 text-primary-700",
  success: "bg-success-50 text-success-700",
  warning: "bg-warning-50 text-warning-700",
  danger: "bg-danger-50 text-danger-700",
  neutral: "bg-subtle text-ink-2 border border-line",
};

export function Chip({ tone = "neutral", icon: Icon, children, className }: { tone?: Tone; icon?: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold", chipTone[tone], className)}>
      {Icon && <Icon className="h-3 w-3" strokeWidth={2.2} />}
      {children}
    </span>
  );
}

export function Card({ title, icon, action, href, className, children, bodyClassName }: {
  title?: React.ReactNode; icon?: LucideIcon; action?: React.ReactNode; href?: string; className?: string; bodyClassName?: string; children: React.ReactNode;
}) {
  return (
    <section className={cx("card", className)}>
      {(title || action || href) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {icon && <IconTile icon={icon} />}
            {title && <h2 className="text-[15px] font-semibold text-ink">{title}</h2>}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {action}
            {href && (
              <Link href={href} aria-label="Open" className="grid h-8 w-8 place-items-center rounded-full border border-line text-ink-2 hover:bg-subtle">
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, unit, icon, tone = "primary", delta, deltaTone = "success", foot, children }: {
  label: string; value: React.ReactNode; unit?: string; icon: LucideIcon; tone?: Tone; delta?: string; deltaTone?: Tone; foot?: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <IconTile icon={icon} tone={tone} />
        <span className="text-sm font-medium text-ink-2">{label}</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-[28px] font-bold leading-none tracking-tight text-ink">{value}</span>
        {unit && <span className="text-xs font-medium text-muted">{unit}</span>}
        {delta && <Chip tone={deltaTone}>{delta}</Chip>}
      </div>
      {children}
      {foot && <p className="text-xs leading-relaxed text-muted">{foot}</p>}
    </div>
  );
}

export function PageHeader({ title, eyebrow, subtitle, actions }: { title: string; eyebrow?: React.ReactNode; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-sm font-medium text-muted">{eyebrow}</div>}
        <h1 className="text-2xl font-bold tracking-tight text-ink md:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number; icon?: LucideIcon }[] }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-surface p-1">
      {items.map(({ value: v, label, count, icon: Icon }) => (
        <button key={v} onClick={() => onChange(v)} className={cx("inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition", v === value ? "bg-primary-50 text-primary-700" : "text-muted hover:text-ink")}>
          {Icon && <Icon className="h-3.5 w-3.5" />}
          {label}
          {count !== undefined && <span className={cx("rounded-full px-1.5 text-[10px]", v === value ? "bg-primary-600 text-white" : "bg-subtle text-muted")}>{count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Meter({ value, tone = "primary", className }: { value: number; tone?: Tone; className?: string }) {
  const bar: Record<Tone, string> = { primary: "bg-primary-600", success: "bg-success-600", warning: "bg-warning-600", danger: "bg-danger-600", neutral: "bg-faint" };
  return (
    <div className={cx("h-1.5 w-full rounded-full bg-subtle", className)}>
      <div className={cx("h-1.5 rounded-full", bar[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Callout({ tone = "primary", icon: Icon, title, children, className }: { tone?: Tone; icon?: LucideIcon; title?: string; children: React.ReactNode; className?: string }) {
  const box: Record<Tone, string> = {
    primary: "border-primary-100 bg-primary-50 text-primary-900",
    success: "border-success-600/20 bg-success-50 text-success-700",
    warning: "border-warning-600/25 bg-warning-50 text-warning-700",
    danger: "border-danger-600/25 bg-danger-50 text-danger-700",
    neutral: "border-line bg-subtle text-ink-2",
  };
  return (
    <div className={cx("flex gap-3 rounded-2xl border p-4 text-sm", box[tone], className)}>
      {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0" />}
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? "mt-0.5" : ""}>{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center py-12 text-center">
      <IconTile icon={Icon} tone="neutral" />
      <p className="mt-3 font-semibold">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function DataNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cx("mt-3 text-[11px] leading-relaxed text-faint", className)}>{children}</p>;
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
    </label>
  );
}

export function FreshnessChip({ f }: { f: Freshness }) {
  if (f.state === "unverified") return <Chip tone="danger">Unverified · {(f.hours_ago / 24).toFixed(1)}d old</Chip>;
  if (f.state === "ageing") return <Chip tone="warning">Reported {Math.round(f.hours_ago)}h ago</Chip>;
  return <Chip tone="success">Reported {Math.round(f.hours_ago)}h ago</Chip>;
}

export const levelTone = (level: string): Tone =>
  level === "Critical" ? "danger" : level === "High" || level === "Elevated" ? "warning" : "success";

export function ErrorState({ error }: { error: unknown }) {
  return (
    <Callout tone="danger" title="Could not load data">
      {error instanceof Error ? error.message : "Unknown error"}. Nothing is shown rather than guessing — check the API and try again.
    </Callout>
  );
}
