"use client";

import {
  BedDouble, Building2, CalendarClock, Check, ClipboardList, Database, Download, History, PackageMinus, PackageX, Save, ShieldAlert,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Callout, Card, Chip, DataNote, FreshnessChip, StatCard, Tabs, type Tone } from "@/components/ds";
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
type DQ = {
  runs: { source_file: string; layer: string; rows_read: number; rows_loaded: number; rows_quarantined: number; loaded_at: string }[];
  quarantined: { source_file: string; row_number: number; reason: string }[];
};
type Tab = "facilities" | "stock" | "audit" | "quality";

const stockTone: Record<string, Tone> = { expired: "danger", out: "danger", low: "warning", ok: "success" };
const when = (iso: string) => new Date(iso.endsWith("Z") ? iso : iso + "Z").toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
const miniInput = "w-20 rounded-full border border-line bg-surface px-3 py-1.5 text-xs outline-none focus:border-primary-400 focus:ring-4 focus:ring-primary-100";

export default function Operations() {
  const [data, setData] = useState<Summary | null>(null);
  const [auditLog, setAudit] = useState<Audit[]>([]);
  const [dq, setDq] = useState<DQ | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("facilities");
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

  if (error) return <Callout tone="danger" icon={ShieldAlert} title="Could not load operations data">{error}. Nothing is shown rather than guessing.</Callout>;
  if (!data) return <div className="grid gap-4 sm:grid-cols-3"><div className="card h-32 animate-pulse" /><div className="card h-32 animate-pulse" /><div className="card h-32 animate-pulse" /></div>;
  const k = data.kpis;
  const n = (v: number | null) => v ?? 0;
  const quarantinedTotal = dq?.runs.reduce((a, r) => a + r.rows_quarantined, 0) ?? 0;
  const scope = user?.role === "facility_admin" ? "You can update your own facility." : user?.role === "planner" ? "You can update any facility in the region." : "Read-only view for your role.";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Chip tone="primary" icon={ShieldAlert} className="!whitespace-normal">{scope} Updates are recorded in the audit trail.</Chip>
        <a href="/api/ops/export.csv" className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle">
          <Download className="h-4 w-4" />Export summary (CSV)
        </a>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Facilities" value={n(k.facilities)} icon={Building2} delta={k.closed ? `${k.closed} closed` : undefined} deltaTone="neutral" />
        <StatCard label="Unverified data" value={n(k.unverified)} icon={ShieldAlert} tone={k.unverified ? "danger" : "success"} delta={k.unverified ? "confirm" : "all fresh"} deltaTone={k.unverified ? "danger" : "success"} />
        <StatCard label="Stockouts" value={n(k.stockouts)} icon={PackageX} tone={k.stockouts ? "danger" : "success"} />
        <StatCard label="Low stock" value={n(k.low_stock)} icon={PackageMinus} tone={k.low_stock ? "warning" : "success"} />
        <StatCard label="Near expiry" value={n(k.near_expiry)} unit="≤30 days" icon={CalendarClock} tone={k.near_expiry ? "warning" : "success"} />
        <StatCard label="Bed occupancy" value={k.bed_occupancy_pct === null ? "—" : `${k.bed_occupancy_pct}%`} icon={BedDouble} tone={n(k.bed_occupancy_pct) >= 92 ? "warning" : "primary"} />
      </div>

      <Tabs<Tab> value={tab} onChange={setTab} items={[
        { value: "facilities", label: "Facilities", icon: Building2, count: data.facilities.length },
        { value: "stock", label: "Supply alerts", icon: PackageMinus, count: data.stock_alerts.length },
        { value: "audit", label: "Audit trail", icon: History, count: auditLog.length },
        { value: "quality", label: "Data quality", icon: Database, count: quarantinedTotal },
      ]} />

      {tab === "facilities" && (
        <Card title="Facilities" icon={Building2} bodyClassName="-mx-5 overflow-x-auto px-5">
          <table className="table min-w-[760px]">
            <thead><tr><th>Facility</th><th>Status</th><th>Capacity</th><th>Stock alerts</th><th>Confirm current status</th></tr></thead>
            <tbody>{data.facilities.map((f) => <FacilityRow key={f.id} f={f} onConfirm={confirm} editable={canEdit(f.id)} />)}</tbody>
          </table>
        </Card>
      )}

      {tab === "stock" && (
        <Card title="Essential-supply alerts" icon={PackageMinus} bodyClassName="-mx-5 overflow-x-auto px-5">
          <table className="table min-w-[860px]">
            <thead><tr><th>Facility</th><th>Item</th><th className="text-right">On hand</th><th className="text-right">Reorder / target</th><th>Status</th><th>Expiry</th><th>Update count</th></tr></thead>
            <tbody>{data.stock_alerts.map((s) => <StockRow key={s.id} s={s} onUpdate={updateStock} editable={canEdit(s.facility_id)} />)}</tbody>
          </table>
        </Card>
      )}

      {tab === "audit" && (
        <Card title="Audit trail" icon={History}>
          {auditLog.length === 0 ? <p className="text-sm text-muted">No changes recorded yet.</p> : (
            <ul className="space-y-1">
              {auditLog.map((a) => (
                <li key={a.id} className="flex items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-subtle">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary-600"><ClipboardList className="h-3.5 w-3.5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm"><span className="font-semibold capitalize">{a.action.replace(/_/g, " ")}</span> <span className="text-muted">· {a.entity} {a.entity_id}</span></p>
                    <p className="text-[11px] text-muted">{a.actor} ({a.role.replace(/_/g, " ")}) · {when(a.at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === "quality" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Pipeline load runs" icon={Database} bodyClassName="-mx-5 overflow-x-auto px-5">
            <table className="table min-w-[460px] text-xs">
              <thead><tr><th>Source</th><th className="text-right">Read</th><th className="text-right">Loaded</th><th className="text-right">Quarantined</th></tr></thead>
              <tbody>
                {dq?.runs.map((r) => (
                  <tr key={r.source_file}>
                    <td>{r.source_file} <span className="text-faint">({r.layer})</span></td>
                    <td className="text-right">{r.rows_read.toLocaleString()}</td>
                    <td className="text-right">{r.rows_loaded.toLocaleString()}</td>
                    <td className="text-right">{r.rows_quarantined ? <Chip tone="danger">{r.rows_quarantined}</Chip> : <span className="text-faint">0</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card title="Quarantined rows" icon={ShieldAlert}>
            {dq?.quarantined.length ? (
              <ul className="space-y-2">
                {dq.quarantined.map((q) => (
                  <li key={`${q.source_file}-${q.row_number}`} className="rounded-xl border border-line bg-subtle/60 px-3 py-2 text-xs">
                    <span className="font-semibold">{q.source_file}:{q.row_number}</span>
                    <span className="block text-muted">{q.reason}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No rows quarantined.</p>}
            <DataNote>Invalid rows are rejected with a reason rather than silently loaded or corrected.</DataNote>
          </Card>
        </div>
      )}

      <DataNote>{data.label} Values as of {when(data.as_of)}.</DataNote>
    </div>
  );
}

function FacilityRow({ f, onConfirm, editable }: { f: Fac; onConfirm: (f: Fac, cap: string) => void; editable: boolean }) {
  const [cap, setCap] = useState("");
  const closed = f.operating_status === "closed";
  const c = f.capacity;
  const pctFree = c && c.capacity_total ? (c.capacity_available / c.capacity_total) * 100 : 0;
  return (
    <tr className={f.freshness.state === "unverified" ? "bg-danger-50/40" : ""}>
      <td><span className="font-semibold">{f.name}</span><span className="block text-[11px] text-muted">{f.tier_label}</span></td>
      <td>{closed ? <Chip tone="neutral">Closed</Chip> : <FreshnessChip f={f.freshness} />}</td>
      <td>
        {c ? (
          <div className="w-40">
            <p className="text-xs"><span className="font-semibold">{c.capacity_available}</span> / {c.capacity_total} {c.capacity_unit} free</p>
            <div className="mt-1 h-1.5 rounded-full bg-subtle"><div className={`h-1.5 rounded-full ${pctFree < 8 ? "bg-danger-600" : pctFree < 15 ? "bg-warning-600" : "bg-success-600"}`} style={{ width: `${Math.min(100, pctFree)}%` }} /></div>
          </div>
        ) : <span className="text-faint">—</span>}
      </td>
      <td>
        <div className="flex flex-wrap gap-1">
          {f.alerts.low > 0 && <Chip tone="warning">{f.alerts.low} low</Chip>}
          {f.alerts.near_expiry > 0 && <Chip tone="warning">{f.alerts.near_expiry} near expiry</Chip>}
          {!f.alerts.low && !f.alerts.near_expiry && <span className="text-xs text-faint">none</span>}
        </div>
      </td>
      <td>
        {!closed && editable ? (
          <div className="flex items-center gap-2">
            <input value={cap} onChange={(e) => setCap(e.target.value.replace(/\D/g, ""))} placeholder="free now" aria-label={`Free capacity at ${f.name}`} className={miniInput} />
            <button onClick={() => { onConfirm(f, cap); setCap(""); }} className="inline-flex h-8 items-center gap-1 rounded-full bg-primary-600 px-3 text-xs font-semibold text-white hover:bg-primary-700">
              <Check className="h-3.5 w-3.5" />Confirm
            </button>
          </div>
        ) : <span className="text-xs text-faint">{closed ? "—" : "View only"}</span>}
      </td>
    </tr>
  );
}

function StockRow({ s, onUpdate, editable }: { s: Stock; onUpdate: (s: Stock, q: string) => void; editable: boolean }) {
  const [qty, setQty] = useState("");
  return (
    <tr>
      <td className="font-medium">{s.facility}</td>
      <td>{s.item_name}</td>
      <td className="text-right font-semibold">{s.quantity} <span className="text-xs font-normal text-muted">{s.unit}</span></td>
      <td className="text-right text-muted">{s.reorder_threshold} / {s.target_level}</td>
      <td><Chip tone={stockTone[s.status] ?? "neutral"}>{s.status}</Chip></td>
      <td>{s.expiry_date ? <span className={s.near_expiry ? "font-semibold text-warning-700" : ""}>{s.expiry_date} <span className="text-xs text-muted">({s.days_to_expiry}d)</span></span> : <span className="text-faint">—</span>}</td>
      <td>
        {editable ? (
          <div className="flex items-center gap-2">
            <input value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))} placeholder="count" aria-label={`New count for ${s.item_name}`} className={miniInput} />
            <button onClick={() => { onUpdate(s, qty); setQty(""); }} className="inline-flex h-8 items-center gap-1 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-primary-700 hover:bg-primary-50">
              <Save className="h-3.5 w-3.5" />Save
            </button>
          </div>
        ) : <span className="text-xs text-faint">View only</span>}
      </td>
    </tr>
  );
}
