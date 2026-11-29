"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, DataNote, type Tone } from "@/components/ui";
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

const statusTone: Record<string, Tone> = { pending: "amber", approved: "green", rejected: "slate", superseded: "slate" };

export default function Optimizer() {
  const [state, setState] = useState<State | null>(null);
  const [form, setForm] = useState({ lead_time_days: 7, max_km: 25, horizon_days: 30 });
  const [scenario, setScenario] = useState("base");
  const [actor, setActor] = useState("Demo store officer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setState(await api<State>("/api/optimizer")); } catch (e) { setError(e instanceof Error ? e.message : "Failed to load"); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run() {
    setBusy(true); setError(null);
    try {
      setState(await api<State>("/api/optimizer/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, actor }) }));
    } catch (e) { setError(e instanceof Error ? e.message : "Run failed"); } finally { setBusy(false); }
  }

  async function decide(p: Proposal, decision: "approved" | "rejected") {
    const note = decision === "rejected" ? prompt("Reason for rejecting (optional)") ?? undefined : undefined;
    try {
      await api(`/api/optimizer/proposals/${p.id}/decision`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ actor, decision, note }) });
      const unmet = state?.unmet, skipped = state?.skipped;
      const fresh = await api<State>("/api/optimizer");
      setState({ ...fresh, unmet, skipped });
    } catch (e) { alert(e instanceof Error ? e.message : "Decision failed"); }
  }

  const cmp = state?.comparison;
  const sc = cmp?.scenarios[scenario];

  return (
    <div className="space-y-6">
      <section className="card">
        <div className="flex flex-wrap items-end gap-4 text-sm">
          {([["lead_time_days", "Replenishment lead time (days)", 1, 60], ["max_km", "Max transfer distance (km)", 1, 80], ["horizon_days", "Comparison horizon (days)", 7, 90]] as const).map(([k, l, min, max]) => (
            <label key={k} className="block">
              {l}
              <input type="number" min={min} max={max} value={form[k]} onChange={(e) => setForm({ ...form, [k]: Number(e.target.value) })} className="mt-1 block w-28 rounded-md border border-slate-300 px-2 py-1.5" />
            </label>
          ))}
          <label className="block">Acting as<input value={actor} onChange={(e) => setActor(e.target.value)} className="mt-1 block rounded-md border border-slate-300 px-2 py-1.5" /></label>
          <button onClick={run} disabled={busy} className="rounded-md bg-brand-600 px-4 py-2 text-white hover:bg-brand-700 disabled:opacity-50">{busy ? "Running…" : "Run redistribution analysis"}</button>
        </div>
        <DataNote>
          Rules: surplus = usable stock − reorder level − lead-time demand (or stock that would expire unused); only facilities at or below
          reorder level receive; cold-chain and blood-bank items only go to facilities with that storage; transfers are capped to what the
          recipient can use before expiry; donors with unverified data are excluded. A single greedy pass, not a proven optimum.
        </DataNote>
      </section>

      {error && <div className="card border-rose-200 bg-rose-50 text-sm text-rose-800">{error}</div>}
      {state && !state.run_id && <div className="card text-sm text-slate-500">No analysis yet. Run it to see proposed transfers.</div>}

      {cmp && sc && (
        <section className="card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-medium">Baseline (no transfers) vs CareRoute proposals — next {cmp.horizon_days} days</h2>
            <div className="flex gap-1 text-sm">
              {Object.keys(cmp.scenarios).map((s) => (
                <button key={s} onClick={() => setScenario(s)} className={`rounded-md px-3 py-1 ${s === scenario ? "bg-brand-600 text-white" : "border border-slate-300"}`}>
                  {s} demand ×{cmp.scenarios[s].demand_factor}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-4">
            <Stat label="Facility-item stockout days" value={`${sc.stockout_days.baseline} → ${sc.stockout_days.scenario}`} good={sc.stockout_days.scenario < sc.stockout_days.baseline} />
            <Stat label="Expiry waste avoided" value={sc.items.filter((i) => i.waste_avoided > 0).map((i) => `${i.waste_avoided} ${i.unit} ${i.item_code.replace("_", " ")}`).join(", ") || "none"} good />
            <Stat label="Urgent shortfall avoided" value={sc.items.filter((i) => i.shortfall_avoided > 0).map((i) => `${i.shortfall_avoided} ${i.unit} ${i.item_code.replace("_", " ")}`).join(", ") || "none"} good />
            <Stat label="Transfers proposed" value={`${cmp.transfers.count} · ${cmp.transfers.units} units · ${cmp.transfers.km} km`} />
          </div>
          <table className="mt-4 w-full text-sm">
            <thead className="text-left text-xs uppercase text-slate-500">
              <tr><th className="py-1">Item</th><th className="text-right">Stockout days</th><th className="text-right">Unmet demand</th><th className="text-right">Expired</th><th className="text-right">Routine orders</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sc.items.map((i) => (
                <tr key={i.item_code}>
                  <td className="py-1.5">{i.item_name} <span className="text-xs text-slate-400">({i.unit})</span></td>
                  <Cell b={i.baseline.stockout_days} s={i.scenario.stockout_days} />
                  <Cell b={i.baseline.unmet} s={i.scenario.unmet} />
                  <Cell b={i.baseline.expired} s={i.scenario.expired} />
                  <Cell b={i.baseline.ordered} s={i.scenario.ordered} neutral />
                </tr>
              ))}
            </tbody>
          </table>
          <DataNote>
            Projected scenario estimates from synthetic data, not observed outcomes. {cmp.method} Routine orders can rise when donors
            reach their own reorder level sooner — redistribution mainly prevents stockouts and expiry, not routine purchasing.
          </DataNote>
        </section>
      )}

      {state?.run_id && (
        <section className="card overflow-x-auto p-0">
          <div className="p-4 pb-2">
            <h2 className="font-medium">Proposed transfers</h2>
            <p className="text-xs text-amber-800">{state.guardrail}</p>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-2">Item</th><th className="px-4 py-2">From → To</th><th className="px-4 py-2 text-right">Qty</th><th className="px-4 py-2">Batch / expiry</th><th className="px-4 py-2">Why</th><th className="px-4 py-2">Decision</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.proposals.map((p) => (
                <tr key={p.id} className="align-top">
                  <td className="px-4 py-2 font-medium">{p.item_name}</td>
                  <td className="px-4 py-2">{p.from_facility} → {p.to_facility}<span className="block text-xs text-slate-500">{p.distance_km} km · ~{p.transport_hours}h</span></td>
                  <td className="px-4 py-2 text-right">{p.quantity} {p.unit}</td>
                  <td className="px-4 py-2 text-xs">{p.batch}<br />{p.expiry_date ?? "—"}</td>
                  <td className="max-w-sm px-4 py-2 text-xs text-slate-600">{p.rationale}</td>
                  <td className="px-4 py-2">
                    {p.status === "pending" ? (
                      <div className="flex gap-1">
                        <button onClick={() => decide(p, "approved")} className="rounded bg-brand-600 px-2 py-1 text-xs text-white hover:bg-brand-700">Approve</button>
                        <button onClick={() => decide(p, "rejected")} className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50">Reject</button>
                      </div>
                    ) : (
                      <div><Badge tone={statusTone[p.status]}>{p.status}</Badge><span className="block text-xs text-slate-500">{p.decided_by}{p.decision_note ? ` · ${p.decision_note}` : ""}</span></div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {(state?.unmet?.length || state?.skipped?.length) ? (
        <section className="grid gap-4 md:grid-cols-2">
          {!!state?.unmet?.length && (
            <div className="card">
              <h2 className="font-medium">Needs not met by redistribution</h2>
              <ul className="mt-2 space-y-1 text-sm">{state.unmet.map((u) => <li key={u.facility + u.item_code}>{u.facility} · {u.units} {u.item_code.replace("_", " ")} — <span className="text-slate-500">{u.reason}</span></li>)}</ul>
            </div>
          )}
          {!!state?.skipped?.length && (
            <div className="card">
              <h2 className="font-medium">Excluded: data needs confirmation</h2>
              <ul className="mt-2 space-y-1 text-sm">{state.skipped.map((u) => <li key={u.facility + u.item_code}>{u.facility} · {u.item_code.replace("_", " ")}</li>)}</ul>
              <p className="mt-2 text-xs text-slate-500">Confirm status on the Operations page, then re-run.</p>
            </div>
          )}
        </section>
      ) : null}
      {state && <DataNote>{state.label}</DataNote>}
    </div>
  );
}

function Stat({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 ${good ? "border-emerald-200 bg-emerald-50" : "border-slate-200"}`}>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
    </div>
  );
}

function Cell({ b, s, neutral }: { b: number; s: number; neutral?: boolean }) {
  const better = s < b, worse = s > b;
  return (
    <td className="text-right">
      {b} → <span className={neutral ? "" : better ? "font-semibold text-emerald-700" : worse ? "font-semibold text-rose-700" : ""}>{s}</span>
    </td>
  );
}
