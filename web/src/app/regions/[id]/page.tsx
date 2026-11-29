import {
  Activity, ArrowLeft, BarChart3, Flag, Gauge, HeartPulse, Layers, LineChart, ShieldAlert, Sparkles, TrendingDown,
  TrendingUp, Users,
} from "lucide-react";
import Link from "next/link";
import { DIM_COLORS, DimensionContributions, MetricLine, PressureTrend } from "@/components/charts";
import { Callout, Card, Chip, DataNote, ErrorState, IconTile, Meter, StatCard, levelTone, type Tone } from "@/components/ds";
import { api, fmt, label, type Labelled, type RegionDetail } from "@/lib/api";

const METRIC_LABELS: Record<string, string> = {
  icu_occupancy: "ICU occupancy",
  ed_4h_pct: "ED seen within 4 hours",
  elective_wait_median: "Elective wait (regional median)",
  vacancy_rate: "Staff vacancy rate",
  burnout_rate: "Burnout index",
};

const RECOVERY_LABELS: Record<string, string> = { ...METRIC_LABELS, ed_4h_pct: "ED 4h breach rate" };

const statusTone = (s: string): Tone =>
  s === "recovered" || s === "overshoot" ? "success" : s === "partial" ? "warning" : s === "worsened" ? "danger" : "neutral";

export default async function RegionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const { data: d, label: dataLabel } = await api<Labelled<RegionDetail>>(`/api/regions/${id}`);
    const i = d.intelligence;
    const latest = d.pressure[d.pressure.length - 1];

    return (
      <>
        <Link href="/regions" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-primary-600">
          <ArrowLeft className="h-4 w-4" />All regions
        </Link>

        <section className="card mb-4 flex flex-wrap items-center gap-4">
          <IconTile icon={Flag} />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight md:text-[28px]">{d.region.region_name}</h1>
            <p className="mt-1 text-sm text-muted">
              {d.region.country_name} · {d.region.income_group} · population {(d.region.population / 1e6).toFixed(2)}M · fictional region
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip tone={levelTone(i.pressure_level)} icon={Gauge}>HRPI {fmt(i.pressure_index)} · {i.pressure_level}</Chip>
            <Chip tone="primary">Rank #{i.pressure_rank} of 212</Chip>
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Pandemic peak" value={fmt(i.peak_pressure)} unit={`in ${i.peak_year}`} icon={TrendingUp} tone="danger" />
          <StatCard label="2018–19 baseline" value={fmt(i.baseline_pressure)} unit="/ 100" icon={Activity} tone="neutral" />
          <StatCard label="Remaining recovery gap" value={fmt(i.remaining_recovery_gap)} unit="pts" icon={TrendingDown} tone="warning" />
          <StatCard label="Recovery status" value={<span className="text-xl">{i.recovery_status}</span>} icon={HeartPulse} tone="success" />
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <Card title="Pressure index, 2018–2024" icon={LineChart}>
            <PressureTrend data={d.pressure.map((p) => ({ year: p.year, pressure_index: p.pressure_index }))} baseline={i.baseline_pressure} />
          </Card>
          <Card title="What drives the pressure" icon={BarChart3} action={<Chip tone="neutral">weighted contribution</Chip>}>
            <DimensionContributions data={d.pressure} />
          </Card>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-3">
          <Card title="2024 dimension scores" icon={Layers} className="xl:col-span-2">
            <div className="space-y-4">
              {Object.entries(d.weights.dimensions).map(([dim, w]) => {
                const score = Number(latest[dim]);
                return (
                  <div key={dim}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex items-center gap-2 font-medium">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: DIM_COLORS[dim] }} />
                        {label(dim)}
                        <Chip tone="neutral">weight {Math.round(w * 100)}%</Chip>
                      </span>
                      <span className="font-bold">{fmt(score)}</span>
                    </div>
                    <div className="mt-1.5 h-2 rounded-full bg-subtle">
                      <div className="h-2 rounded-full" style={{ width: `${score}%`, background: DIM_COLORS[dim] }} />
                    </div>
                    <p className="mt-1.5 text-[11px] text-muted">
                      {d.weights.dimension_indicators[dim].map((ind) => `${label(ind.replace("_score", ""))} ${fmt(Number(latest[ind]), 0)}`).join(" · ")}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>

          <section className="card relative overflow-hidden bg-primary-600 text-white">
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
            <div className="relative flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary-100">
              <Sparkles className="h-3.5 w-3.5" />Recommendation
            </div>
            <p className="relative mt-2 text-lg font-bold">{i.recommended_intervention}</p>
            <p className="relative mt-1 text-sm text-primary-100">Segment: {i.strategic_segment}. Dominant driver: {label(i.dominant_pressure)}.</p>
            {d.allocation && (
              <div className="relative mt-4 rounded-2xl bg-white/10 p-3 text-sm">
                <p className="flex items-center gap-2 font-semibold"><Users className="h-4 w-4" />Allocation priority #{d.allocation.allocation_rank as number}</p>
                <p className="mt-1 text-primary-100">
                  {fmt(Number(d.allocation.careroute_allocation))} of 1,000 illustrative budget units (
                  {Number(d.allocation.allocation_change_pct) >= 0 ? "+" : ""}{fmt(Number(d.allocation.allocation_change_pct))}% vs equal split).
                </p>
              </div>
            )}
            <p className="relative mt-3 text-[11px] text-primary-100">A planning priority for human review, not an automatic decision or a clinical safety threshold.</p>
          </section>
        </div>

        <Card title="Recovery by metric" icon={TrendingDown} className="mt-4" bodyClassName="-mx-2 overflow-x-auto"
          action={<Chip tone="neutral">2019 → acute → 2024 · higher = worse</Chip>}>
          <table className="table min-w-[640px]">
            <thead>
              <tr><th>Metric</th><th className="!text-right">2019</th><th className="!text-right">Acute</th><th className="!text-right">2024</th><th className="!text-right">Recovered</th><th>Status</th></tr>
            </thead>
            <tbody>
              {d.recovery.map((r) => (
                <tr key={r.metric}>
                  <td className="font-medium">{RECOVERY_LABELS[r.metric] ?? label(r.metric)}</td>
                  <td className="text-right">{fmt(r.baseline_2019)}</td>
                  <td className="text-right">{fmt(r.acute_value)} <span className="text-[11px] text-faint">{r.acute_period}</span></td>
                  <td className="text-right">{fmt(r.value_2024)}</td>
                  <td className="text-right">
                    {r.recovery_fraction === null ? <span className="text-faint">n/a</span> : (
                      <div className="ml-auto flex w-28 items-center gap-2">
                        <Meter value={Math.max(0, Math.min(1, r.recovery_fraction)) * 100} tone={statusTone(r.status)} />
                        <span className="w-10 text-right text-xs font-semibold">{fmt(r.recovery_fraction * 100, 0)}%</span>
                      </div>
                    )}
                  </td>
                  <td><Chip tone={statusTone(r.status)}>{label(r.status)}</Chip></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Object.entries(d.trends).map(([m, t]) => (
            <Card key={m} title={<span>{METRIC_LABELS[m] ?? label(m)} <span className="text-xs font-medium text-faint">({t.unit})</span></span>} icon={Activity}>
              <MetricLine points={t.points} unit={t.unit} />
            </Card>
          ))}
        </div>

        {d.forecast.rows.length > 0 && (
          <Card title="Model check: predicted vs actual, 2024 (held-out)" icon={ShieldAlert} className="mt-4" bodyClassName="-mx-2 overflow-x-auto">
            <table className="table min-w-[720px]">
              <thead>
                <tr><th>Metric</th><th className="!text-right">Predicted</th><th className="!text-right">Actual</th><th className="!text-right">Persistence</th><th>Model</th><th className="!text-right">MAE</th><th className="!text-right">vs benchmark</th></tr>
              </thead>
              <tbody>
                {d.forecast.rows.map((f) => (
                  <tr key={f.metric}>
                    <td className="font-medium">{METRIC_LABELS[f.metric] ?? label(f.metric)}</td>
                    <td className="text-right">{fmt(f.predicted)}</td>
                    <td className="text-right">{fmt(f.actual)}</td>
                    <td className="text-right">{fmt(f.benchmark_prediction)}</td>
                    <td><Chip tone="neutral">{f.model}</Chip></td>
                    <td className="text-right">{fmt(f.mae, 2)}</td>
                    <td className="text-right">
                      <Chip tone={f.rmse_improvement_pct < 0 ? "danger" : "success"}>
                        {f.rmse_improvement_pct >= 0 ? "+" : ""}{fmt(f.rmse_improvement_pct)}%
                      </Chip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-2">
              <Callout tone="neutral" className="mt-3">
                {d.forecast.note} Estimates only; a negative “vs benchmark” means the model did worse than simply carrying forward last year.
              </Callout>
            </div>
          </Card>
        )}

        <DataNote>{dataLabel}</DataNote>
      </>
    );
  } catch (e) {
    return <ErrorState error={e} />;
  }
}
