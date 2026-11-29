import {
  Activity, AlertTriangle, ArrowRight, ArrowUpRight, BadgeCheck, Building2, CheckCircle2, Clock, FileLock2, Gauge,
  HandHeart, Leaf, LogIn, MapPin, PackageCheck, Recycle, Send, ShieldCheck, Siren, Truck, UserCheck, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/AppShell";
import { Sparkline } from "@/components/charts";
import { Chip, IconTile, cx } from "@/components/ds";
import { api, fmt, type Finding, type Labelled } from "@/lib/api";

type Trend = { year: number; mean: number; uk_mean: number };
type Impact = {
  note: string;
  matching: { searches: number; matched: number; match_rate: number; nearest_unsuitable: number };
  supply: { transfers: number; stockout_days: { baseline: number; scenario: number }; waste_avoided: { item: string; unit: string; units: number }[]; shortfall_avoided: { item: string; unit: string; units: number }[]; horizon_days: number };
  data_quality: { quarantined: number };
};

const FLOW: { icon: LucideIcon; title: string; text: string; href: string }[] = [
  { icon: Activity, title: "Regional intelligence", text: "A transparent pressure index across 212 regions shows where capacity, workforce and supplies are under most strain.", href: "/regions" },
  { icon: MapPin, title: "Facility matching", text: "Patients are matched to facilities that report the service as available and ready — never on distance alone.", href: "/find" },
  { icon: Send, title: "Referral handover", text: "Vitals, tests, allergies and medicines travel as a structured record behind an opaque, expiring code.", href: "/referrals" },
  { icon: Truck, title: "Supply redistribution", text: "Safe surplus and near-expiry stock move to shortages first, with an officer approving every transfer.", href: "/optimizer" },
];

const GUARDRAILS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Siren, title: "No routine ranking for emergencies", text: "Emergency searches show a call-999 instruction instead of a list." },
  { icon: Clock, title: "Stale means unverified", text: "Data older than 72 hours is labelled, ranked last and never called live." },
  { icon: FileLock2, title: "Codes carry no medical data", text: "Referral codes are hashed, expiring, revocable and rate-limited." },
  { icon: UserCheck, title: "Humans decide", text: "No automatic transfers, purchases, diagnoses or referral acceptance." },
  { icon: BadgeCheck, title: "Prescribed ≠ administered", text: "Medication status is explicit, attributed and timestamped." },
  { icon: ShieldCheck, title: "Synthetic and labelled", text: "Every chart and record states its source and that it is not real-world evidence." },
];

function GridBackdrop({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cx("pointer-events-none absolute inset-0 [background-image:linear-gradient(to_right,#e3ebfb_1px,transparent_1px),linear-gradient(to_bottom,#e3ebfb_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_top_right,black_25%,transparent_70%)]", className)} />
  );
}

export default async function Landing() {
  let findings: Finding[] = [], trend: Trend[] = [], impact: Impact | null = null;
  try {
    [findings, trend, impact] = await Promise.all([
      api<Labelled<Finding[]>>("/api/findings").then((r) => r.data),
      api<Labelled<Trend[]>>("/api/pressure/trend").then((r) => r.data),
      api<Impact>("/api/impact"),
    ]);
  } catch {}
  const f = Object.fromEntries(findings.map((x) => [x.id, x]));
  const last = trend[trend.length - 1];
  const waste = impact?.supply.waste_avoided[0];

  return (
    <div className="overflow-x-hidden bg-surface">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-surface/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 md:px-8">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm font-medium text-ink-2 md:flex">
            <a href="#problem" className="hover:text-primary-600">Problem</a>
            <a href="#how" className="hover:text-primary-600">How it works</a>
            <a href="#impact" className="hover:text-primary-600">Impact</a>
            <a href="#safety" className="hover:text-primary-600">Safety</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/login" className="hidden h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold hover:bg-subtle sm:inline-flex"><LogIn className="h-4 w-4" />Staff sign in</Link>
            <Link href="/overview" className="inline-flex h-10 items-center gap-2 rounded-full bg-primary-600 px-4 text-sm font-semibold text-white hover:bg-primary-700">Open dashboard<ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <GridBackdrop />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 pb-20 pt-16 md:px-8 lg:grid-cols-[1.15fr_1fr] lg:pt-24">
          <div className="min-w-0">
            <Chip tone="primary" icon={Leaf} className="whitespace-normal">10Alytics Global Hackathon 2026 · Health Track · SDG 12</Chip>
            <h1 className="mt-6 text-[34px] font-bold leading-[1.05] tracking-tight text-ink sm:text-5xl lg:text-[64px]">
              Use the care you already have <span className="text-primary-600">more wisely, safely and fairly.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted md:text-lg">
              CareRoute connects regional pressure analysis to everyday decisions: which facility can actually treat a patient, what
              information travels with them, and where scarce supplies should go before anything new is bought.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/overview" className="inline-flex h-12 items-center gap-2 rounded-full bg-primary-600 px-6 font-semibold text-white shadow-lg shadow-primary-600/25 hover:bg-primary-700">Explore the dashboard<ArrowRight className="h-4 w-4" /></Link>
              <Link href="/find" className="inline-flex h-12 items-center gap-2 rounded-full border border-line bg-surface px-6 font-semibold hover:bg-subtle"><MapPin className="h-4 w-4" />Find care</Link>
            </div>
            <p className="mt-6 text-xs text-faint">Prototype on simulated and synthetic data. Decision support only — in an emergency call 999.</p>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="card rotate-[-1.5deg] p-5 shadow-xl shadow-primary-900/5">
              <div className="flex items-center gap-2.5"><IconTile icon={Gauge} /><span className="text-sm font-semibold">UK pressure index</span><Chip tone="danger" className="ml-auto">Critical</Chip></div>
              <p className="mt-3 text-4xl font-bold tracking-tight">{last ? fmt(last.uk_mean) : "—"}<span className="ml-1 text-sm font-medium text-muted">/ 100 in 2024</span></p>
              {trend.length > 0 && <Sparkline data={trend.map((t) => t.uk_mean)} height={64} />}
              <p className="text-xs text-muted">Highest of any high-income country; all-region mean {last ? fmt(last.mean) : "—"}.</p>
            </div>
            <div className="card relative -mt-4 ml-4 rotate-[1deg] p-4 shadow-xl shadow-primary-900/5 sm:ml-16">
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-primary-600 text-sm font-bold text-white">1</span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">Juniper Vale Health Centre</p><p className="text-[11px] text-muted">Diabetes care · 1.3 km</p></div>
                <Chip tone="success">Reported 3h ago</Chip>
              </div>
              <ul className="mt-3 space-y-1 text-xs text-ink-2">
                <li className="flex gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-success-600" />Insulin and test kits in stock</li>
                <li className="flex gap-1.5"><AlertTriangle className="h-3.5 w-3.5 text-warning-600" />Call to confirm before travelling</li>
              </ul>
            </div>
            <div className="card relative -mt-3 mr-2 rotate-[-0.5deg] sm:mr-6 p-4 shadow-xl shadow-primary-900/5">
              <div className="flex items-center gap-2 text-sm font-semibold"><Truck className="h-4 w-4 text-primary-600" />Proposed transfer<Chip tone="warning" className="ml-auto">Pending approval</Chip></div>
              <p className="mt-2 text-xs text-ink-2">Marbury Gate Hospital <ArrowRight className="inline h-3 w-3" /> Calderwick Medical Centre</p>
              <p className="text-xs text-muted">33 vials of vaccine that would otherwise expire in 12 days · 3.6 km</p>
            </div>
          </div>
        </div>
      </section>

      <section id="problem" className="border-y border-line bg-canvas">
        <div className="mx-auto max-w-7xl px-4 py-16 md:px-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">The problem</p>
          <h2 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight md:text-4xl">Health systems are still carrying the pandemic — and the strain is uneven.</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [f.F01 ? fmt(f.F01.value) : "—", "mean pressure index in 2024", f.F01 ? "16 points above the pre-pandemic baseline" : ""],
              [f.F02 ? `${fmt(f.F02.value, 0)} / 212` : "—", "regions fully recovered", "back to pre-pandemic composite pressure"],
              [f.F03 ? fmt(f.F03.value, 0) : "—", "regions need priority intervention", "high pressure with limited recovery"],
              [f.F04 ? `${fmt(f.F04.value)}%` : "—", "of the illustrative budget to workforce", "the most common recommended intervention"],
            ].map(([v, l, s]) => (
              <div key={l} className="card">
                <p className="text-4xl font-bold tracking-tight text-primary-600">{v}</p>
                <p className="mt-2 font-semibold">{l}</p>
                <p className="mt-1 text-sm text-muted">{s}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-faint">Source: official Health Track dataset — real country attributes, simulated regions and values. Scenario analysis, not observed performance.</p>
        </div>
      </section>

      <section id="how" className="relative overflow-hidden">
        <GridBackdrop className="[mask-image:radial-gradient(ellipse_at_bottom_left,black_20%,transparent_65%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-20 md:px-8">
          <h2 className="max-w-4xl text-4xl font-bold leading-[1.08] tracking-tight md:text-6xl">
            One workflow that makes every decision <span className="text-primary-600">clear, fast and accountable.</span>
          </h2>
          <p className="mt-5 max-w-2xl text-muted">Access, referrals and inventory are usually separate problems. CareRoute connects them, from regional planning down to a single patient and a single box of stock.</p>

          <div className="mt-12 flex flex-wrap items-center gap-3">
            {FLOW.map((s, i) => (
              <div key={s.title} className="flex items-center gap-3">
                <span className={cx("rounded-full border px-5 py-2.5 text-sm font-semibold", i === 0 ? "border-primary-600 bg-primary-600 text-white" : "border-primary-200 bg-primary-50 text-primary-700")}>{s.title}</span>
                {i < FLOW.length - 1 && <span className="hidden h-px w-8 bg-primary-400 sm:block" />}
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {FLOW.map((s, i) => (
              <Link key={s.title} href={s.href} className="card group transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-lg hover:shadow-primary-900/5">
                <div className="flex items-center justify-between"><IconTile icon={s.icon} /><span className="text-xs font-bold text-faint">0{i + 1}</span></div>
                <p className="mt-4 font-semibold">{s.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.text}</p>
                <p className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-600">Open<ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="impact" className="bg-primary-600 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 md:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-primary-100">Measured in the prototype</p>
              <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight md:text-4xl">Fewer wasted journeys. Fewer stockouts. Less expired stock.</h2>
            </div>
            <Link href="/optimizer" className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-primary-700 hover:bg-primary-50">See the scenario<ArrowUpRight className="h-4 w-4" /></Link>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: HandHeart, v: impact ? `${impact.matching.match_rate}%` : "—", l: "of test searches found a ready facility", s: impact ? `${impact.matching.nearest_unsuitable} of ${impact.matching.searches} times the closest listed facility could not take the patient` : "" },
              { icon: PackageCheck, v: impact ? `${impact.supply.stockout_days.baseline} → ${impact.supply.stockout_days.scenario}` : "—", l: "facility-item stockout days", s: impact ? `next ${impact.supply.horizon_days} days, ${impact.supply.transfers} proposed transfers awaiting approval` : "" },
              { icon: Recycle, v: waste ? `${waste.units}` : "—", l: waste ? `${waste.unit} of ${waste.item.toLowerCase()} saved from expiry` : "units saved from expiry", s: "near-expiry stock moved to where it will be used" },
              { icon: Building2, v: impact ? `${impact.data_quality.quarantined}` : "—", l: "invalid records quarantined", s: "bad data is rejected with a reason, never silently used" },
            ].map(({ icon: Icon, v, l, s }) => (
              <div key={l} className="rounded-[var(--radius-card)] bg-white/10 p-5 ring-1 ring-white/15">
                <Icon className="h-5 w-5 text-primary-100" />
                <p className="mt-4 text-3xl font-bold tracking-tight">{v}</p>
                <p className="mt-1 font-semibold">{l}</p>
                <p className="mt-1 text-sm text-primary-100">{s}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 text-xs text-primary-100">{impact?.note ?? "Live figures unavailable — nothing is shown rather than estimated."} Redistribution mainly prevents stockouts and expiry; it does not by itself reduce routine purchasing.</p>
        </div>
      </section>

      <section id="safety" className="mx-auto max-w-7xl px-4 py-20 md:px-8">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">Responsible by design</p>
        <h2 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight md:text-4xl">Decision support — not decisions.</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GUARDRAILS.map(({ icon, title, text }) => (
            <div key={title} className="flex gap-4 rounded-[var(--radius-card)] border border-line p-5">
              <IconTile icon={icon} />
              <div><p className="font-semibold">{title}</p><p className="mt-1 text-sm text-muted">{text}</p></div>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-line bg-canvas">
        <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-6 px-4 py-10 md:px-8">
          <div>
            <Logo />
            <p className="mt-3 max-w-md text-xs leading-relaxed text-muted">Team 254 · 10Alytics Global Hackathon 2026, Health Track.</p>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-faint">Regional values are simulated; facilities, stock and patients are synthetic. CareRoute does not diagnose, triage or guarantee availability. No real patient data is processed.</p>
        </div>
      </footer>
    </div>
  );
}
