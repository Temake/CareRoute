import {
  Activity, ArrowUpRight, BarChart3, Building2, Lightbulb, MapPin, Send, Target, TrendingUp, Truck, Users, Wallet,
} from "lucide-react";
import Link from "next/link";
import { CountryBars, Sparkline } from "@/components/charts";
import { ButtonLink, Card, Chip, DataNote, ErrorState, IconTile, Meter, PageHeader, StatCard, levelTone } from "@/components/ds";
import { api, fmt, type Finding, type Labelled, type RegionDetail, type RegionIntel } from "@/lib/api";

type Trend = { year: number; mean: number; uk_mean: number };
type Country = { country: string; mean_pressure: number; regions: number; priority_regions: number };

const MODULES = [
  { href: "/find", icon: MapPin, title: "Find appropriate care", text: "Match patients to facilities that are actually ready — not just the closest." },
  { href: "/referrals", icon: Send, title: "Secure referral handover", text: "Structured, timestamped records behind an opaque, expiring code." },
  { href: "/optimizer", icon: Truck, title: "Redistribute supplies", text: "Move safe surplus and near-expiry stock before buying more." },
  { href: "/operations", icon: Building2, title: "Facility operations", text: "Capacity, stock and data-freshness alerts with an audit trail." },
];

export default async function Overview() {
  try {
    const [findings, countries, top, trend, r09] = await Promise.all([
      api<Labelled<Finding[]>>("/api/findings"),
      api<Labelled<Country[]> & { aggregation: string }>("/api/countries"),
      api<Labelled<RegionIntel[]>>("/api/regions?limit=6"),
      api<Labelled<Trend[]>>("/api/pressure/trend"),
      api<Labelled<RegionDetail>>("/api/regions/9"),
    ]);
    const f = Object.fromEntries(findings.data.map((x) => [x.id, x]));
    const t = trend.data;
    const latest = t[t.length - 1];
    const peak = t.reduce((a, b) => (b.mean > a.mean ? b : a));
    const ukPeak = t.reduce((a, b) => (b.uk_mean > a.uk_mean ? b : a));
    const bars = countries.data.slice(0, 10).map((c) => ({ ...c, highlight: c.country === "United Kingdom" }));
    const i = r09.data.intelligence;

    return (
      <>
        <PageHeader
          eyebrow="Simulated scenario · 212 health regions · 2018–2024"
          title="Healthcare resource intelligence"
          subtitle="Regional pressure analysis turned into facility-level action: matching patients to ready facilities, carrying referrals securely, and moving supplies before buying new ones."
          actions={<>
            <ButtonLink href="/find" variant="secondary" icon={MapPin}>Find care</ButtonLink>
            <ButtonLink href="/regions/9" icon={ArrowUpRight}>Region 09 profile</ButtonLink>
          </>}
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Mean pressure index, 2024" value={fmt(latest.mean)} unit="/ 100" icon={Activity}
            delta={`+${fmt(latest.mean - (t[0].mean + t[1].mean) / 2)} vs 2018–19`} deltaTone="danger"
            foot={`Peaked at ${fmt(peak.mean)} in ${peak.year}.`}>
            <Sparkline data={t.map((x) => x.mean)} />
          </StatCard>
          <StatCard label="Regions fully recovered" value={fmt(f.F02.value, 0)} unit="of 212" icon={TrendingUp} tone="warning"
            delta="0.5%" deltaTone="warning" foot="Back to or below pre-pandemic composite pressure." >
            <Meter value={(f.F02.value / 212) * 100} tone="warning" />
          </StatCard>
          <StatCard label="Priority intervention regions" value={fmt(f.F03.value, 0)} unit="of 212" icon={Target} tone="danger"
            delta="33.5%" deltaTone="danger" foot="Elevated pressure with limited recovery.">
            <Meter value={33.49} tone="danger" />
          </StatCard>
          <StatCard label="Budget to workforce" value={`${fmt(f.F04.value)}%`} icon={Users} tone="primary"
            delta={`${34} regions`} deltaTone="primary" foot="Share of the illustrative allocation recommended for recruitment and retention.">
            <Meter value={f.F04.value} />
          </StatCard>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-3">
          <Card title="Mean 2024 pressure by country" icon={BarChart3} href="/regions" className="xl:col-span-2"
            action={<Chip tone="primary">United Kingdom highlighted</Chip>}>
            <CountryBars data={bars} />
            <DataNote>{countries.aggregation}. {countries.label}</DataNote>
          </Card>

          <Card title="Highest-pressure regions" icon={Activity} href="/regions">
            <ul className="space-y-1">
              {top.data.map((r) => (
                <li key={r.system_id}>
                  <Link href={`/regions/${r.system_id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-subtle">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-subtle text-xs font-bold text-muted">{r.pressure_rank}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{r.region_name}</span>
                      <span className="block truncate text-[11px] text-muted">{r.recommended_intervention}</span>
                    </span>
                    <Chip tone={levelTone(r.pressure_level)}>{fmt(r.pressure_index)}</Chip>
                  </Link>
                </li>
              ))}
            </ul>
            <DataNote>{top.label}</DataNote>
          </Card>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-3">
          <section className="card relative overflow-hidden bg-primary-600 text-white xl:col-span-1">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
            <div className="absolute -bottom-16 -right-4 h-44 w-44 rounded-full bg-white/5" />
            <p className="text-xs font-semibold uppercase tracking-wider text-primary-100">Demo focus</p>
            <h2 className="mt-1 text-xl font-bold">United Kingdom · Region 09</h2>
            <p className="mt-2 text-sm text-primary-100">
              The UK has the highest 2024 pressure of any high-income country ({fmt(latest.uk_mean)} vs {fmt(latest.mean)} overall) and has
              recovered least since its {ukPeak.year} peak. Region 09 ranks first for resource allocation.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[["Pressure", fmt(i.pressure_index)], ["Recovery gap", fmt(i.remaining_recovery_gap)], ["Driver", "Workforce"]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-white/10 px-2 py-2.5">
                  <p className="text-base font-bold">{v}</p>
                  <p className="text-[10px] text-primary-100">{k}</p>
                </div>
              ))}
            </div>
            <Link href="/regions/9" className="relative mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-primary-700 hover:bg-primary-50">
              Open region profile <ArrowUpRight className="h-4 w-4" />
            </Link>
          </section>

          <div className="grid gap-4 sm:grid-cols-2 xl:col-span-2">
            {MODULES.map((m) => (
              <Link key={m.href} href={m.href} className="card group flex gap-4 transition hover:border-primary-200">
                <IconTile icon={m.icon} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center justify-between font-semibold">{m.title}<ArrowUpRight className="h-4 w-4 text-faint transition group-hover:text-primary-600" /></p>
                  <p className="mt-1 text-sm text-muted">{m.text}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <Card title="Key findings" icon={Lightbulb} className="mt-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {findings.data.map((x) => (
              <div key={x.id} className="rounded-2xl border border-line bg-subtle/60 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{x.title}</span>
                  <Chip tone="neutral">{x.id}</Chip>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">{x.statement}</p>
                <p className="mt-2 text-[11px] text-faint">{x.caveat}</p>
              </div>
            ))}
            <div className="flex items-start gap-3 rounded-2xl border border-dashed border-line p-4">
              <IconTile icon={Wallet} tone="neutral" />
              <p className="text-xs leading-relaxed text-muted">All values come from the simulated official dataset. They describe a scenario, not observed real-world performance, and do not imply causation.</p>
            </div>
          </div>
        </Card>
      </>
    );
  } catch (e) {
    return <ErrorState error={e} />;
  }
}
