import Link from "next/link";
import { DIM_COLORS, DimensionContributions, MetricLine, PressureTrend } from "@/components/charts";
import { Badge, DataNote, ErrorState, PageHeader, levelTone } from "@/components/ui";
import { api, fmt, label, type Labelled, type RegionDetail } from "@/lib/api";

const METRIC_LABELS: Record<string, string> = {
  icu_occupancy: "ICU occupancy",
  ed_4h_pct: "ED seen within 4 hours",
  elective_wait_median: "Elective wait (regional median)",
  vacancy_rate: "Staff vacancy rate",
  burnout_rate: "Burnout index",
};

const RECOVERY_LABELS: Record<string, string> = { ...METRIC_LABELS, ed_4h_pct: "ED 4h breach rate" };

const statusTone = (s: string) => (s === "recovered" || s === "overshoot" ? "green" : s === "partial" ? "amber" : s === "worsened" ? "red" : "slate");

export default async function RegionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const { data: d, label: dataLabel } = await api<Labelled<RegionDetail>>(`/api/regions/${id}`);
    const i = d.intelligence;
    const latest = d.pressure[d.pressure.length - 1];

    return (
      <>
        <Link href="/regions" className="text-sm text-brand-700 hover:underline">← All regions</Link>
        <PageHeader title={d.region.region_name} subtitle={`${d.region.country_name} · ${d.region.income_group} · population ${(d.region.population / 1e6).toFixed(2)}M (fictional region)`}>
          <div className="flex gap-2">
            <Badge tone={levelTone(i.pressure_level)}>HRPI {fmt(i.pressure_index)} · {i.pressure_level}</Badge>
            <Badge tone="brand">Rank #{i.pressure_rank} of 212</Badge>
          </div>
        </PageHeader>

        <section className="grid gap-4 md:grid-cols-4">
          {[
            ["Pandemic peak", `${fmt(i.peak_pressure)} (${i.peak_year})`],
            ["2018–19 baseline", fmt(i.baseline_pressure)],
            ["Remaining recovery gap", `${fmt(i.remaining_recovery_gap)} pts`],
            ["Recovery status", i.recovery_status],
          ].map(([k, v]) => (
            <div key={k} className="card">
              <p className="text-xs text-slate-500">{k}</p>
              <p className="mt-1 text-xl font-semibold text-brand-900">{v}</p>
            </div>
          ))}
        </section>

        <section className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="card">
            <h2 className="font-medium">Pressure index, 2018–2024</h2>
            <PressureTrend data={d.pressure.map((p) => ({ year: p.year, pressure_index: p.pressure_index }))} baseline={i.baseline_pressure} />
          </div>
          <div className="card">
            <h2 className="font-medium">What drives the pressure (weighted contribution)</h2>
            <DimensionContributions data={d.pressure} />
          </div>
        </section>

        <section className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="card lg:col-span-2">
            <h2 className="font-medium">2024 dimension scores</h2>
            <div className="mt-3 space-y-3">
              {Object.entries(d.weights.dimensions).map(([dim, w]) => {
                const score = Number(latest[dim]);
                return (
                  <div key={dim}>
                    <div className="flex justify-between text-sm">
                      <span>{label(dim)} <span className="text-slate-400">· weight {w * 100}%</span></span>
                      <span className="font-medium">{fmt(score)}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-100">
                      <div className="h-2 rounded-full" style={{ width: `${score}%`, background: DIM_COLORS[dim] }} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {d.weights.dimension_indicators[dim].map((ind) => `${label(ind.replace("_score", ""))} ${fmt(Number(latest[ind]), 0)}`).join(" · ")}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="card border-brand-100 bg-brand-50">
            <h2 className="font-medium text-brand-700">Recommendation</h2>
            <p className="mt-2 text-lg font-semibold">{i.recommended_intervention}</p>
            <p className="mt-1 text-sm text-slate-700">Segment: {i.strategic_segment}. Dominant driver: {label(i.dominant_pressure)}.</p>
            {d.allocation && (
              <p className="mt-3 text-sm text-slate-700">
                Allocation priority #{d.allocation.allocation_rank as number}: {fmt(Number(d.allocation.careroute_allocation))} of 1,000
                illustrative budget units ({Number(d.allocation.allocation_change_pct) >= 0 ? "+" : ""}{fmt(Number(d.allocation.allocation_change_pct))}% vs equal split).
              </p>
            )}
            <DataNote>A planning priority for human review, not an automatic decision or a clinical safety threshold.</DataNote>
          </div>
        </section>

        <section className="mt-4 card">
          <h2 className="font-medium">Recovery by metric (2019 → acute → 2024, oriented so higher = worse)</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-slate-500">
                <tr><th className="py-1">Metric</th><th className="text-right">2019</th><th className="text-right">Acute</th><th className="text-right">2024</th><th className="text-right">Recovered</th><th className="pl-4">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {d.recovery.map((r) => (
                  <tr key={r.metric}>
                    <td className="py-1.5">{RECOVERY_LABELS[r.metric] ?? label(r.metric)}</td>
                    <td className="text-right">{fmt(r.baseline_2019)}</td>
                    <td className="text-right">{fmt(r.acute_value)} <span className="text-xs text-slate-400">{r.acute_period}</span></td>
                    <td className="text-right">{fmt(r.value_2024)}</td>
                    <td className="text-right">{r.recovery_fraction === null ? "n/a" : `${fmt(r.recovery_fraction * 100, 0)}%`}</td>
                    <td className="pl-4"><Badge tone={statusTone(r.status)}>{label(r.status)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Object.entries(d.trends).map(([m, t]) => (
            <div key={m} className="card">
              <h3 className="text-sm font-medium">{METRIC_LABELS[m] ?? label(m)} <span className="text-xs text-slate-400">({t.unit})</span></h3>
              <MetricLine points={t.points} unit={t.unit} />
            </div>
          ))}
        </section>

        {d.forecast.rows.length > 0 && (
          <section className="mt-4 card">
            <h2 className="font-medium">Model check: predicted vs actual, 2024 (held-out)</h2>
            <table className="mt-3 w-full text-sm">
              <thead className="text-left text-xs uppercase text-slate-500">
                <tr><th className="py-1">Metric</th><th className="text-right">Predicted</th><th className="text-right">Actual</th><th className="text-right">Persistence</th><th className="pl-4">Model</th><th className="text-right">MAE</th><th className="text-right">vs benchmark</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {d.forecast.rows.map((f) => (
                  <tr key={f.metric}>
                    <td className="py-1.5">{METRIC_LABELS[f.metric] ?? label(f.metric)}</td>
                    <td className="text-right">{fmt(f.predicted)}</td>
                    <td className="text-right">{fmt(f.actual)}</td>
                    <td className="text-right">{fmt(f.benchmark_prediction)}</td>
                    <td className="pl-4">{f.model}</td>
                    <td className="text-right">{fmt(f.mae, 2)}</td>
                    <td className={`text-right ${f.rmse_improvement_pct < 0 ? "text-rose-700" : "text-emerald-700"}`}>{f.rmse_improvement_pct >= 0 ? "+" : ""}{fmt(f.rmse_improvement_pct)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <DataNote>{d.forecast.note} Estimates only; a negative “vs benchmark” means the model did worse than simply carrying forward last year.</DataNote>
          </section>
        )}

        <DataNote>{dataLabel}</DataNote>
      </>
    );
  } catch (e) {
    return <ErrorState error={e} />;
  }
}
