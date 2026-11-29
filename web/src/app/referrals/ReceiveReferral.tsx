"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, DataNote } from "@/components/ui";
import { api, post } from "@/lib/api";
import { Issues, ReferralList, statusTone, when, type ListRow } from "./shared";

type Med = { id: number; medication: string; dose: string | null; route: string | null; at: string | null; status: string; author: string };
type Record_ = {
  referral: { id: string; service: string; urgency: string; reason: string; allergies: string; notes: string | null; status: string; from: string; to: string; created_by: string; created_at: string; expires_at: string; warnings: { field: string; message: string }[] };
  patient: { id: string; name: string; dob: string; age: number; sex: string };
  observations: { id: number; name: string; value: number; unit: string; measured_at: string; author: string }[];
  investigations: { id: number; test_name: string; result: string; unit: string | null; reference_range: string | null; tested_at: string; source: string; status: string; author: string }[];
  medications: Record<string, Med[]>;
  safety_note: string;
  label: string;
};

const MED_LABELS: Record<string, string> = { administered: "Administered (given)", dispensed: "Dispensed (supplied, not confirmed taken)", prescribed: "Prescribed only (not confirmed given)", unknown: "Status unknown" };

export default function ReceiveReferral() {
  const [form, setForm] = useState({ code: "", dob: "", id_last4: "" });
  const [rec, setRec] = useState<Record_ | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<ListRow[]>([]);

  const loadIncoming = useCallback(() => api<ListRow[]>("/api/referrals").then(setIncoming).catch(() => {}), []);
  useEffect(() => { loadIncoming(); }, [loadIncoming]);

  async function open(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setRec(null);
    try { setRec(await post<Record_>("/api/referrals/retrieve", form)); loadIncoming(); } catch (err) { setError(err instanceof Error ? err.message : "Could not open referral"); }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={open} className="card grid items-end gap-3 md:grid-cols-[2fr_1.4fr_1fr_auto]">
        <label className="text-sm font-medium">Referral code (from patient)<input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="XXXX-XXXX" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono uppercase" /></label>
        <label className="text-sm font-medium">Patient date of birth<input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" /></label>
        <label className="text-sm font-medium">Last 4 of patient ID<input value={form.id_last4} maxLength={4} onChange={(e) => setForm({ ...form, id_last4: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono" /></label>
        <button className="rounded-md bg-brand-600 px-4 py-2 text-white hover:bg-brand-700">Open referral</button>
        <p className="text-xs text-slate-500 md:col-span-4">Verify identity with the patient in person. Every attempt is logged; repeated failures are temporarily blocked.</p>
      </form>

      {error && <div className="card border-rose-200 bg-rose-50 text-sm text-rose-800">Access denied: {error}</div>}

      {rec && (
        <article className="card space-y-5 print:shadow-none">
          <div className="rounded-lg border border-brand-100 bg-brand-50 p-3 text-sm text-brand-900">{rec.safety_note}</div>
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">{rec.patient.name}</h2>
              <p className="text-sm text-slate-600">{rec.patient.id} · DOB {rec.patient.dob} (age {rec.patient.age}) · {rec.patient.sex === "F" ? "Female" : "Male"}</p>
            </div>
            <div className="text-right text-sm">
              <Badge tone={statusTone[rec.referral.status] ?? "slate"}>{rec.referral.status}</Badge> {rec.referral.urgency === "urgent" && <Badge tone="amber">urgent</Badge>}
              <p className="mt-1 text-xs text-slate-500">{rec.referral.from} → {rec.referral.to}</p>
              <p className="text-xs text-slate-500">By {rec.referral.created_by}, {when(rec.referral.created_at)}</p>
            </div>
          </header>

          <section className="grid gap-4 md:grid-cols-2">
            <div><h3 className="text-xs font-medium uppercase text-slate-500">Referred for</h3><p className="font-medium">{rec.referral.service}</p><p className="text-sm">{rec.referral.reason}</p></div>
            <div><h3 className="text-xs font-medium uppercase text-slate-500">Allergies</h3><p className={`font-medium ${rec.referral.allergies.toLowerCase() === "unknown" ? "text-amber-700" : ""}`}>{rec.referral.allergies}</p>{rec.referral.notes && <p className="mt-2 text-sm"><span className="text-slate-500">Notes:</span> {rec.referral.notes}</p>}</div>
          </section>

          <section>
            <h3 className="text-xs font-medium uppercase text-slate-500">Observations</h3>
            <table className="mt-1 w-full text-sm"><tbody className="divide-y divide-slate-100">
              {rec.observations.map((o) => <tr key={o.id}><td className="py-1">{o.name}</td><td className="font-medium">{o.value} {o.unit}</td><td className="text-xs text-slate-500">{when(o.measured_at)}</td><td className="text-xs text-slate-500">{o.author}</td></tr>)}
            </tbody></table>
          </section>

          <section>
            <h3 className="text-xs font-medium uppercase text-slate-500">Investigations</h3>
            {rec.investigations.length === 0 ? <p className="text-sm text-slate-500">None recorded.</p> : (
              <table className="mt-1 w-full text-sm"><tbody className="divide-y divide-slate-100">
                {rec.investigations.map((t) => <tr key={t.id}><td className="py-1">{t.test_name}</td><td className="font-medium">{t.result} {t.unit}</td><td className="text-xs text-slate-500">ref {t.reference_range ?? "—"}</td><td className="text-xs text-slate-500">{when(t.tested_at)} · {t.source} · {t.status}</td></tr>)}
              </tbody></table>
            )}
            <p className="mt-1 text-xs text-slate-500">Check the test date and source before deciding whether repeat testing is clinically needed.</p>
          </section>

          <section className="grid gap-3 md:grid-cols-2">
            {Object.entries(rec.medications).map(([status, list]) => (
              <div key={status} className={`rounded-lg border p-3 ${status === "administered" ? "border-emerald-200" : status === "unknown" ? "border-amber-200" : "border-slate-200"}`}>
                <h3 className="text-xs font-medium uppercase text-slate-500">{MED_LABELS[status]}</h3>
                {list.length === 0 ? <p className="text-sm text-slate-400">None</p> : (
                  <ul className="mt-1 space-y-1 text-sm">{list.map((m) => <li key={m.id}><span className="font-medium">{m.medication}</span> {m.dose} {m.route} {m.at && <span className="text-xs text-slate-500">at {when(m.at)}</span>}<span className="block text-xs text-slate-400">{m.author}</span></li>)}</ul>
                )}
              </div>
            ))}
          </section>

          {rec.referral.warnings.length > 0 && <Issues errors={[]} warnings={rec.referral.warnings} />}
          <div className="flex justify-between">
            <DataNote>{rec.label}</DataNote>
            <button onClick={() => window.print()} className="rounded-md border border-slate-300 px-3 py-1.5 text-sm">Print summary</button>
          </div>
        </article>
      )}

      <ReferralList rows={incoming} title="Referrals addressed to your facility" />
    </div>
  );
}
