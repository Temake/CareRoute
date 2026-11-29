"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, DataNote, FreshnessBadge, type Tone } from "@/components/ui";
import { useSession } from "@/components/session";
import { api, type Freshness } from "@/lib/api";

type Stock = {
  id: number; facility_id: string; facility: string; item_code: string; item_name: string; quantity: number; unit: string;
  reorder_threshold: number; target_level: number; status: string; expiry_date: string | null; days_to_expiry: number | null; near_expiry: boolean;
};
type Fac = {
  id: string; name: string; tier_label: string; operating_status: string; freshness: Freshness; contact: string;
  capacity: { capacity_unit: string; capacity_total: number; capacity_available: number } | null;
  alerts: { low: number; near_expiry: number; stale: boolean };
};
type Summary = { label: string; as_of: string; kpis: Record<string, number | null>; facilities: Fac[]; stock_alerts: Stock[] };
type Audit = { id: number; at: string; actor: string; role: string; action: string; entity: string; entity_id: string; detail: Record<string, unknown> };
type DQ = { runs: { source_file: string; layer: string; rows_read: number; rows_loaded: number; rows_quarantined: number; loaded_at: string }[]; quarantined: { source_file: string; row_number: number; reason: string }[] };

const stockTone: Record<string, Tone> = { expired: "red", out: "red", low: "amber", ok: "green" };

export default function Operations() {
  const [data, setData] = useState<Summary | null>(null);
  const [auditLog, setAudit] = useState<Audit[]>([]);
  const [dq, setDq] = useState<DQ | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { user } = useSession();
  const canEdit = (facilityId: string) => user?.role === "planner" || (user?.role === "facility_admin" && user.facility_id === facilityId);

  const load = useCallback(async () => {
    try {
      const [s, a, d] = await Promise.all([api<Summary>("/api/ops/summary"), api<Audit[]>("/api/audit?limit=15"), api<DQ>("/api/data-quality")]);
      setData(s); setAudit(a); setDq(d); setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function confirm(f: Fac, capacity: string) {
    try {
      await api(`/api/facilities/${f.id}/confirm`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capacity_available: capacity === "" ? null : Number(capacity) }),
      });
      await load();
    } catch (e) { alert(e instanceof Error ? e.message : "Update failed"); }
  }

  async function updateStock(s: Stock, qty: string) {
    if (qty === "") return;
    try {
      await api(`/api/inventory/${s.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: Number(qty) }),
      });
      await load();
    } catch (e) { alert(e instanceof Error ? e.message : "Update failed"); }
  }

  if (error) return <div className="card border-rose-200 bg-rose-50 text-sm text-rose-800">Could not load operations data: {error}. Nothing is shown rather than guessing.</div>;
  if (!data) return <div className="card text-sm text-slate-500">Loading…</div>;
  const k = data.kpis;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">{user?.role === "facility_admin" ? "You can update your own facility. " : user?.role === "planner" ? "You can update any facility in the region. " : "Read-only view for your role. "}Updates are recorded in the audit trail.</p>
        <a href="/api/ops/export.csv" className="rounded-md border border-brand-600 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-50">Export operational summary (CSV)</a>
      </div>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
        {([
          ["Facilities", k.facilities, "slate"], ["Closed", k.closed, "slate"], ["Unverified data", k.unverified, k.unverified ? "red" : "green"],
          ["Stockouts", k.stockouts, k.stockouts ? "red" : "green"], ["Low stock", k.low_stock, k.low_stock ? "amber" : "green"],
          ["Near expiry (≤30d)", k.near_expiry, k.near_expiry ? "amber" : "green"], ["Hospital bed occupancy", k.bed_occupancy_pct === null ? "—" : `${k.bed_occupancy_pct}%`, "slate"],
        ] as [string, number | string, Tone][]).map(([name, v, tone]) => (
          <div key={name} className="card p-4">
            <p className="text-xs text-slate-500">{name}</p>
            <p className={`mt-1 text-2xl font-semibold ${tone === "red" ? "text-rose-700" : tone === "amber" ? "text-amber-700" : "text-brand-900"}`}>{v}</p>
          </div>
        ))}
      </section>

      <section className="card overflow-x-auto p-0">
        <h2 className="p-4 pb-2 font-medium">Facilities</h2>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="px-4 py-2">Facility</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Capacity</th><th className="px-4 py-2">Stock alerts</th><th className="px-4 py-2">Confirm current status</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.facilities.map((f) => <FacilityRow key={f.id} f={f} onConfirm={confirm} editable={canEdit(f.id)} />)}
          </tbody>
        </table>
      </section>

      <section className="card overflow-x-auto p-0">
        <h2 className="p-4 pb-2 font-medium">Essential-supply alerts</h2>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="px-4 py-2">Facility</th><th className="px-4 py-2">Item</th><th className="px-4 py-2 text-right">On hand</th><th className="px-4 py-2 text-right">Reorder / target</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Expiry</th><th className="px-4 py-2">Update count</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.stock_alerts.map((s) => <StockRow key={s.id} s={s} onUpdate={updateStock} editable={canEdit(s.facility_id)} />)}
          </tbody>
        </table>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="font-medium">Audit trail</h2>
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {auditLog.length === 0 && <li className="py-2 text-slate-500">No changes recorded yet.</li>}
            {auditLog.map((a) => (
              <li key={a.id} className="py-2">
                <span className="font-medium">{a.action.replace(/_/g, " ")}</span> · {a.entity} {a.entity_id}
                <span className="block text-xs text-slate-500">{a.actor} ({a.role}) · {new Date(a.at + "Z").toLocaleString("en-GB")}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h2 className="font-medium">Data pipeline quality</h2>
          <table className="mt-2 w-full text-xs">
            <thead className="text-left text-slate-500"><tr><th>Source</th><th className="text-right">Read</th><th className="text-right">Loaded</th><th className="text-right">Quarantined</th></tr></thead>
            <tbody>
              {dq?.runs.map((r) => (
                <tr key={r.source_file}><td className="py-0.5">{r.source_file} <span className="text-slate-400">({r.layer})</span></td><td className="text-right">{r.rows_read.toLocaleString()}</td><td className="text-right">{r.rows_loaded.toLocaleString()}</td><td className={`text-right ${r.rows_quarantined ? "font-semibold text-rose-700" : ""}`}>{r.rows_quarantined}</td></tr>
              ))}
            </tbody>
          </table>
          <h3 className="mt-3 text-xs font-medium uppercase text-slate-500">Quarantined rows</h3>
          <ul className="mt-1 space-y-0.5 text-xs">
            {dq?.quarantined.map((q) => <li key={`${q.source_file}-${q.row_number}`}>{q.source_file}:{q.row_number} — {q.reason}</li>)}
          </ul>
        </div>
      </section>
      <DataNote>{data.label} Values as of {new Date(data.as_of + "Z").toLocaleString("en-GB")}.</DataNote>
    </div>
  );
}

function FacilityRow({ f, onConfirm, editable }: { f: Fac; onConfirm: (f: Fac, cap: string) => void; editable: boolean }) {
  const [cap, setCap] = useState("");
  const closed = f.operating_status === "closed";
  return (
    <tr className={f.freshness.state === "unverified" ? "bg-rose-50/40" : ""}>
      <td className="px-4 py-2"><span className="font-medium">{f.name}</span><span className="block text-xs text-slate-500">{f.tier_label}</span></td>
      <td className="px-4 py-2">{closed ? <Badge tone="slate">Closed</Badge> : <FreshnessBadge f={f.freshness} />}</td>
      <td className="px-4 py-2">{f.capacity ? `${f.capacity.capacity_available} / ${f.capacity.capacity_total} ${f.capacity.capacity_unit} free` : "—"}</td>
      <td className="px-4 py-2 space-x-1">
        {f.alerts.low > 0 && <Badge tone="amber">{f.alerts.low} low</Badge>}
        {f.alerts.near_expiry > 0 && <Badge tone="amber">{f.alerts.near_expiry} near expiry</Badge>}
        {!f.alerts.low && !f.alerts.near_expiry && <span className="text-xs text-slate-400">none</span>}
      </td>
      <td className="px-4 py-2">
        {!closed && editable && (
          <div className="flex items-center gap-2">
            <input value={cap} onChange={(e) => setCap(e.target.value.replace(/\D/g, ""))} placeholder="free now" className="w-20 rounded border border-slate-300 px-2 py-1 text-xs" />
            <button onClick={() => { onConfirm(f, cap); setCap(""); }} className="rounded bg-brand-600 px-2 py-1 text-xs text-white hover:bg-brand-700">Confirm</button>
          </div>
        )}
      </td>
    </tr>
  );
}

function StockRow({ s, onUpdate, editable }: { s: Stock; onUpdate: (s: Stock, q: string) => void; editable: boolean }) {
  const [qty, setQty] = useState("");
  return (
    <tr>
      <td className="px-4 py-2">{s.facility}</td>
      <td className="px-4 py-2">{s.item_name}</td>
      <td className="px-4 py-2 text-right">{s.quantity} {s.unit}</td>
      <td className="px-4 py-2 text-right text-slate-500">{s.reorder_threshold} / {s.target_level}</td>
      <td className="px-4 py-2"><Badge tone={stockTone[s.status]}>{s.status}</Badge></td>
      <td className="px-4 py-2">{s.expiry_date ? <span className={s.near_expiry ? "font-medium text-amber-700" : ""}>{s.expiry_date} ({s.days_to_expiry}d)</span> : "—"}</td>
      <td className="px-4 py-2">
        {editable && <div className="flex items-center gap-2">
          <input value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))} placeholder="count" className="w-16 rounded border border-slate-300 px-2 py-1 text-xs" />
          <button onClick={() => { onUpdate(s, qty); setQty(""); }} className="rounded border border-brand-600 px-2 py-1 text-xs text-brand-700 hover:bg-brand-50">Save</button>
        </div>}
      </td>
    </tr>
  );
}
