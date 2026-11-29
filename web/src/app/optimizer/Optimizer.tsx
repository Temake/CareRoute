"use client";

import {
  AlertTriangle, ArrowRight, CalendarX, Check, ClipboardCheck, Clock, Info, PackageCheck, PackageX, Play, ShieldAlert, SlidersHorizontal, Truck, X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button, Callout, Card, Chip, DataNote, EmptyState, Field, StatCard, Tabs, type Tone } from "@/components/ds";
import { useSession } from "@/components/session";
import { api } from "@/lib/api";

type Proposal = {
  id: number; item_code: string; item_name: string; unit: string; from_facility: string; to_facility: string; quantity: number;
  batch: string; expiry_date: string | null; distance_km: number; transport_hours: number; rationale: string; status: string;
  decided_by: string | null; decision_note: string | null;
};
type Side = { expired: number; unmet: number; ordered: number; stockout_days: number };
type ItemCmp = { item_code: string; item_name: string; unit: string; baseline: Side; scenario: Side; procurement_avoided: number; shortfall_avoided: number; waste_avoided: number };
type Comparison = {
  horizon_days: number; method: string; transfers: { count: number; units: number; km: number };
  scenarios: Record<string, { demand_factor: number; items: ItemCmp[]; stockout_days: { baseline: number; scenario: number } }>;
};
type State = {
  run_id: string | null; created_at?: string; assumptions?: Record<string, number>; proposals: Proposal[]; comparison: Comparison | null;
  label: string; guardrail?: string; unmet?: { facility: string; item_code: string; units: number; reason: string }[];
  skipped?: { facility: string; item_code: string; reason: string }[];
};

const statusTone: Record<string, Tone> = { pending: "warning", approved: "success", rejected: "neutral", superseded: "neutral" };
const FIELDS = [
  ["lead_time_days", "Replenishment lead time", "days", 1, 60],
  ["max_km", "Max transfer distance", "km", 1, 80],
  ["horizon_days", "Comparison horizon", "days", 7, 90],
] as const;
const itemLabel = (code: string) => code.replace(/_/g, " ");

export default function Optimizer() {
  const [state, setState] = useState<State | null>(null);
  const [form, setForm] = useState({ lead_time_days: 7, max_km: 25, horizon_days: 30 });
  const [scenario, setScenario] = useState("base");
  const { user } = useSession();
  const isPlanner = user?.role === "planner";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setState(await api<State>("/api/optimizer")); } catch (e) { setError(e instanceof Error ? e.message : "Failed to load"); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run() {
    setBusy(true); setError(null);
    try {
      setState(await api<State>("/api/optimizer/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) }));
    } catch (e) { setError(e instanceof Error ? e.message : "Run failed"); } finally { setBusy(false); }
  }

  async function decide(p: Proposal, decision: "approved" | "rejected") {
    const note = decision === "rejected" ? prompt("Reason for rejecting (optional)") ?? undefined : undefined;
    try {
      await api(`/api/optimizer/proposals/${p.id}/decision`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision, note }) });
      const unmet = state?.unmet, skipped = state?.skipped;
      const fresh = await api<State>("/api/optimizer");
      setState({ ...fresh, unmet, skipped });
    } catch (e) { alert(e instanceof Error ? e.message : "Decision failed"); }
  }

  const cmp = state?.comparison;
  const sc = cmp?.scenarios[scenario];
  const listUnits = (items: ItemCmp[], key: "waste_avoided" | "shortfall_avoided") =>
    items.filter((i) => i[key] > 0).map((i) => `${i[key]} ${i.unit} ${itemLabel(i.item_code)}`).join(", ") || "none";
  const sum = (items: ItemCmp[], key: "waste_avoided" | "shortfall_avoided") => items.reduce((a, i) => a + Math.max(0, i[key]), 0);
  const pending = state?.proposals.filter((p) => p.status === "pending").length ?? 0;

  return (
    <div className="space-y-5">
      <Card title="Assumptions" icon={SlidersHorizontal}
        action={!isPlanner && <Chip tone="neutral" icon={ShieldAlert}>Planner only</Chip>}>
        <div className="flex flex-wrap items-end gap-4">
          {FIELDS.map(([k, l, unit, min, max]) => (
            <Field key={k} label={`${l} (${unit})`} className="w-full sm:w-48">
              <input type="number" min={min} max={max} value={form[k]} onChange={(e) => setForm({ ...form, [k]: Number(e.target.value) })} className="field" />
            </Field>
          ))}
          <Button onClick={run} disabled={busy || !isPlanner} icon={Play} size="lg"
            title={isPlanner ? "" : "Only the regional supply planner can run analyses"}>
            {busy ? "Running…" : "Run redistribution analysis"}
          </Button>
        </div>
        <Callout tone="neutral" icon={Info} className="mt-4">
          Surplus = usable stock − reorder level − lead-time demand (or stock that would expire unused). Only facilities at or below
          reorder level receive; cold-chain and blood-bank items only go to facilities with that storage; transfers are capped to what the
          recipient can use before expiry; donors with unverified data are excluded. A single greedy pass, not a proven optimum.
        </Callout>
      </Card>

      {error && <Callout tone="danger" icon={AlertTriangle} title="Something went wrong">{error}</Callout>}
      {state && !state.run_id && (
        <EmptyState icon={Truck} title="No analysis yet">
          {isPlanner ? "Run the analysis to see proposed transfers." : "A regional supply planner has not run an analysis yet."}
        </EmptyState>
      )}

      {cmp && sc && (
        <Card title={`Baseline vs CareRoute proposals · next ${cmp.horizon_days} days`} icon={ClipboardCheck}
          action={<Tabs value={scenario} onChange={setScenario} items={Object.keys(cmp.scenarios).map((s) => ({ value: s, label: `${s} ×${cmp.scenarios[s].demand_factor}` }))} />}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Stockout days" icon={PackageX} tone="danger"
              value={<>{sc.stockout_days.baseline}<ArrowRight className="mx-1 inline h-5 w-5 text-faint" />{sc.stockout_days.scenario}</>}
              delta={sc.stockout_days.baseline ? `${Math.round(((sc.stockout_days.scenario - sc.stockout_days.baseline) / sc.stockout_days.baseline) * 100)}%` : undefined}
              deltaTone={sc.stockout_days.scenario < sc.stockout_days.baseline ? "success" : "neutral"} foot="Facility-item days with unmet demand." />
            <StatCard label="Expiry waste avoided" icon={CalendarX} tone="success" value={sum(sc.items, "waste_avoided")} unit="units" foot={listUnits(sc.items, "waste_avoided")} />
            <StatCard label="Urgent shortfall avoided" icon={PackageCheck} tone="primary" value={sum(sc.items, "shortfall_avoided")} unit="units" foot={listUnits(sc.items, "shortfall_avoided")} />
            <StatCard label="Transfers proposed" icon={Truck} tone="warning" value={cmp.transfers.count}
              delta={`${cmp.transfers.km} km`} deltaTone="neutral" foot={`${cmp.transfers.units} units moved in total.`} />
          </div>
          <div className="-mx-5 mt-5 overflow-x-auto px-5">
            <table className="table min-w-[640px]">
              <thead><tr><th>Item</th><th className="text-right">Stockout days</th><th className="text-right">Unmet demand</th><th className="text-right">Expired</th><th className="text-right">Routine orders</th></tr></thead>
              <tbody>
                {sc.items.map((i) => (
                  <tr key={i.item_code}>
                    <td><span className="font-semibold">{i.item_name}</span> <span className="text-xs text-muted">({i.unit})</span></td>
                    <Delta b={i.baseline.stockout_days} s={i.scenario.stockout_days} />
                    <Delta b={i.baseline.unmet} s={i.scenario.unmet} />
                    <Delta b={i.baseline.expired} s={i.scenario.expired} />
                    <Delta b={i.baseline.ordered} s={i.scenario.ordered} neutral />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DataNote>
            Units are per item, totals are indicative only. Projected scenario estimates from synthetic data, not observed outcomes. {cmp.method} Routine orders can rise when donors
            reach their own reorder level sooner — redistribution mainly prevents stockouts and expiry, not routine purchasing.
          </DataNote>
        </Card>
      )}

      {state?.run_id && (
        <Card title="Proposed transfers" icon={Truck} action={<Chip tone={pending ? "warning" : "success"}>{pending} pending</Chip>}>
          <Callout tone="warning" icon={ShieldAlert} className="mb-4">{state.guardrail}</Callout>
          <ul className="space-y-3">
            {state.proposals.map((p) => {
              const nearExpiry = p.rationale.includes("would expire");
              return (
                <li key={p.id} className="rounded-2xl border border-line p-4 transition hover:border-primary-200">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{p.item_name}</span>
                        <Chip tone="primary">{p.quantity} {p.unit}</Chip>
                        {nearExpiry && <Chip tone="warning" icon={Clock}>near expiry</Chip>}
                      </div>
                      <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm text-ink-2">
                        {p.from_facility}<ArrowRight className="h-4 w-4 text-primary-600" />{p.to_facility}
                      </p>
                      <p className="mt-1 text-[11px] text-muted">{p.distance_km} km · ~{p.transport_hours}h · batch {p.batch} · expires {p.expiry_date ?? "—"}</p>
                      <p className="mt-2 text-xs leading-relaxed text-muted">{p.rationale}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {p.status === "pending" && isPlanner ? (
                        <div className="flex gap-2">
                          <Button size="sm" icon={Check} onClick={() => decide(p, "approved")}>Approve</Button>
                          <Button size="sm" variant="secondary" icon={X} onClick={() => decide(p, "rejected")}>Reject</Button>
                        </div>
                      ) : (
                        <>
                          <Chip tone={statusTone[p.status] ?? "neutral"}>{p.status}</Chip>
                          {(p.decided_by || p.decision_note) && <span className="text-[11px] text-muted">{p.decided_by}{p.decision_note ? ` · ${p.decision_note}` : ""}</span>}
                        </>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {(state?.unmet?.length || state?.skipped?.length) ? (
        <div className="grid gap-4 md:grid-cols-2">
          {!!state?.unmet?.length && (
            <Card title="Needs not met by redistribution" icon={PackageX}>
              <ul className="space-y-2">
                {state.unmet.map((u) => (
                  <li key={u.facility + u.item_code} className="rounded-xl bg-subtle/60 px-3 py-2 text-sm">
                    <span className="font-semibold">{u.facility}</span> · {u.units} {itemLabel(u.item_code)}
                    <span className="block text-xs text-muted">{u.reason}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {!!state?.skipped?.length && (
            <Card title="Excluded: data needs confirmation" icon={ShieldAlert}>
              <div className="flex flex-wrap gap-1.5">
                {state.skipped.map((u) => <Chip key={u.facility + u.item_code} tone="danger">{u.facility} · {itemLabel(u.item_code)}</Chip>)}
              </div>
              <DataNote>Confirm status on the Operations page, then re-run.</DataNote>
            </Card>
          )}
        </div>
      ) : null}
      {state && <DataNote>{state.label}</DataNote>}
    </div>
  );
}

function Delta({ b, s, neutral }: { b: number; s: number; neutral?: boolean }) {
  const tone = neutral || s === b ? "text-ink-2" : s < b ? "text-success-700" : "text-danger-700";
  return (
    <td className="text-right whitespace-nowrap">
      <span className="text-muted">{b}</span>
      <ArrowRight className="mx-1 inline h-3.5 w-3.5 text-faint" />
      <span className={`font-semibold ${tone}`}>{s}</span>
    </td>
  );
}
