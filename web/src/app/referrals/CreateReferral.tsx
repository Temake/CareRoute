"use client";

import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useState } from "react";
import { DataNote } from "@/components/ui";
import { ApiError, api, post, type FieldIssue } from "@/lib/api";
import { Issues, ReferralList, when, type ListRow } from "./shared";

type Patient = { id: string; name: string; dob: string; age: number; sex: string };
type Options = {
  facilities: { id: string; name: string; tier_label: string; services: string[] }[];
  services: { code: string; name: string }[];
  observations: { kind: string; name: string; unit: string }[];
};
type Obs = { kind: string; value: string; measured_at: string };
type Test = { test_name: string; result: string; unit: string; reference_range: string; tested_at: string };
type Med = { medication: string; dose: string; route: string; status: string; at: string };
type Created = { id: string; code: string; expires_at: string; warnings: FieldIssue[]; note: string };

const localNow = (minsAgo = 0) => {
  const d = new Date(Date.now() - minsAgo * 60000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const iso = (local: string) => (local ? new Date(local).toISOString() : null);
const input = "w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm";

export default function CreateReferral() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [opts, setOpts] = useState<Options | null>(null);
  const [sent, setSent] = useState<ListRow[]>([]);
  const [f, setF] = useState({ patient_id: "", identity_confirmed: false, receiving_facility_id: "", service_code: "", urgency: "routine", reason: "", allergies: "", notes: "" });
  const [obs, setObs] = useState<Obs[]>([{ kind: "heart_rate", value: "", measured_at: localNow(10) }]);
  const [tests, setTests] = useState<Test[]>([]);
  const [meds, setMeds] = useState<Med[]>([]);
  const [issues, setIssues] = useState<{ errors: FieldIssue[]; warnings: FieldIssue[] }>({ errors: [], warnings: [] });
  const [created, setCreated] = useState<Created | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSent = useCallback(() => api<ListRow[]>("/api/referrals").then(setSent).catch(() => {}), []);
  useEffect(() => {
    api<Patient[]>("/api/patients").then(setPatients).catch((e) => setError(e.message));
    api<Options>("/api/referrals/options").then(setOpts).catch((e) => setError(e.message));
    loadSent();
  }, [loadSent]);

  const payload = () => ({
    ...f,
    observations: obs.filter((o) => o.value !== "").map((o) => ({ kind: o.kind, value: Number(o.value), measured_at: iso(o.measured_at) })),
    investigations: tests.map((t) => ({ ...t, unit: t.unit || null, reference_range: t.reference_range || null, tested_at: iso(t.tested_at) })),
    medications: meds.map((m) => ({ ...m, dose: m.dose || null, route: m.route || null, at: iso(m.at) })),
  });

  async function check() {
    setError(null);
    try { setIssues(await post("/api/referrals/check", payload())); } catch (e) { setError(e instanceof Error ? e.message : "Check failed"); }
  }

  async function send() {
    setError(null);
    try {
      const c = await post<Created>("/api/referrals", payload());
      setCreated(c);
      setIssues({ errors: [], warnings: [] });
      loadSent();
    } catch (e) {
      if (e instanceof ApiError && e.issues) setIssues(e.issues);
      else setError(e instanceof Error ? e.message : "Send failed");
    }
  }

  async function revoke(id: string) {
    if (!confirm("Revoke this referral? The code will stop working immediately.")) return;
    try { await post(`/api/referrals/${id}/revoke`); loadSent(); } catch (e) { alert(e instanceof Error ? e.message : "Revoke failed"); }
  }

  function reset() {
    setCreated(null);
    setF({ patient_id: "", identity_confirmed: false, receiving_facility_id: "", service_code: "", urgency: "routine", reason: "", allergies: "", notes: "" });
    setObs([{ kind: "heart_rate", value: "", measured_at: localNow(10) }]);
    setTests([]); setMeds([]);
  }

  const patient = patients.find((p) => p.id === f.patient_id);
  const facilities = opts?.facilities.filter((x) => !f.service_code || x.services.includes(f.service_code)) ?? [];

  if (created)
    return (
      <div className="space-y-6">
        <section className="card grid gap-6 md:grid-cols-[auto_1fr]">
          <div className="rounded-lg border border-slate-200 p-3"><QRCodeSVG value={created.code} size={160} /></div>
          <div>
            <p className="text-sm text-slate-500">Referral sent. Patient&apos;s referral code</p>
            <p className="mt-1 font-mono text-4xl font-semibold tracking-widest text-brand-700">{created.code}</p>
            <p className="mt-2 text-sm">Expires {when(created.expires_at)}. {created.note}</p>
            <p className="mt-1 text-xs text-slate-500">The code and QR contain no medical information — they only point to the record, which requires a signed-in receiving clinician and an identity check.</p>
            <div className="mt-4 flex gap-2">
              <button onClick={() => window.print()} className="rounded-md border border-brand-600 px-3 py-1.5 text-sm text-brand-700">Print for patient</button>
              <button onClick={reset} className="rounded-md bg-brand-600 px-3 py-1.5 text-sm text-white">New referral</button>
            </div>
          </div>
        </section>
        {created.warnings.length > 0 && <Issues errors={[]} warnings={created.warnings} />}
        <ReferralList rows={sent} title="Referrals sent from your facility" action={(r) => r.status === "sent" && <button onClick={() => revoke(r.id)} className="text-xs text-rose-700 underline">Revoke</button>} />
      </div>
    );

  return (
    <div className="space-y-6">
      {error && <div className="card border-rose-200 bg-rose-50 text-sm text-rose-800">{error}</div>}
      <div className="rounded-lg border-2 border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">Emergency? Do not use a routine referral — call 999 or arrange emergency transfer.</div>

      <section className="card grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <h2 className="font-medium">1. Patient and identity</h2>
          <select value={f.patient_id} onChange={(e) => setF({ ...f, patient_id: e.target.value, identity_confirmed: false })} className={input}>
            <option value="">Select patient…</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.id}</option>)}
          </select>
          {patient && <p className="text-sm text-slate-600">DOB {patient.dob} (age {patient.age}) · {patient.sex === "F" ? "Female" : "Male"} · synthetic record</p>}
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={f.identity_confirmed} onChange={(e) => setF({ ...f, identity_confirmed: e.target.checked })} className="mt-1" />
            I have confirmed the patient&apos;s full name and date of birth with them in person.
          </label>
        </div>
        <div className="space-y-3">
          <h2 className="font-medium">2. Where and why</h2>
          <div className="grid grid-cols-2 gap-2">
            <select value={f.service_code} onChange={(e) => setF({ ...f, service_code: e.target.value, receiving_facility_id: "" })} className={input}>
              <option value="">Service…</option>
              {opts?.services.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
            </select>
            <select value={f.urgency} onChange={(e) => setF({ ...f, urgency: e.target.value })} className={input}>
              <option value="routine">Routine</option><option value="urgent">Urgent</option>
            </select>
          </div>
          <select value={f.receiving_facility_id} onChange={(e) => setF({ ...f, receiving_facility_id: e.target.value })} className={input}>
            <option value="">Receiving facility…</option>
            {facilities.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.tier_label})</option>)}
          </select>
          <textarea value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="Reason for referral" rows={2} className={input} />
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-medium">3. Allergies and observations</h2>
        <div className="flex flex-wrap items-center gap-2">
          <input value={f.allergies} onChange={(e) => setF({ ...f, allergies: e.target.value })} placeholder="Allergies (e.g. Penicillin — rash)" className={`${input} max-w-md`} />
          {["None known", "Unknown"].map((v) => <button key={v} onClick={() => setF({ ...f, allergies: v })} className="rounded border border-slate-300 px-2 py-1 text-xs">{v}</button>)}
        </div>
        {obs.map((o, i) => (
          <div key={i} className="grid grid-cols-[2fr_1fr_2fr_auto] items-center gap-2">
            <select value={o.kind} onChange={(e) => setObs(obs.map((x, j) => (j === i ? { ...x, kind: e.target.value } : x)))} className={input}>
              {opts?.observations.map((k) => <option key={k.kind} value={k.kind}>{k.name} ({k.unit})</option>)}
            </select>
            <input value={o.value} onChange={(e) => setObs(obs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} placeholder="value" inputMode="decimal" className={input} />
            <input type="datetime-local" value={o.measured_at} onChange={(e) => setObs(obs.map((x, j) => (j === i ? { ...x, measured_at: e.target.value } : x)))} className={input} />
            <button onClick={() => setObs(obs.filter((_, j) => j !== i))} className="text-xs text-slate-500">remove</button>
          </div>
        ))}
        <button onClick={() => setObs([...obs, { kind: "temperature", value: "", measured_at: localNow(10) }])} className="text-sm text-brand-700">+ Add observation</button>
      </section>

      <section className="card space-y-3">
        <h2 className="font-medium">4. Investigations</h2>
        {tests.map((t, i) => (
          <div key={i} className="grid grid-cols-[2fr_1fr_1fr_1fr_2fr_auto] items-center gap-2">
            {(["test_name", "result", "unit", "reference_range"] as const).map((k) => (
              <input key={k} value={t[k]} onChange={(e) => setTests(tests.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} placeholder={k.replace("_", " ")} className={input} />
            ))}
            <input type="datetime-local" value={t.tested_at} onChange={(e) => setTests(tests.map((x, j) => (j === i ? { ...x, tested_at: e.target.value } : x)))} className={input} />
            <button onClick={() => setTests(tests.filter((_, j) => j !== i))} className="text-xs text-slate-500">remove</button>
          </div>
        ))}
        <button onClick={() => setTests([...tests, { test_name: "", result: "", unit: "", reference_range: "", tested_at: localNow(60) }])} className="text-sm text-brand-700">+ Add investigation</button>
      </section>

      <section className="card space-y-3">
        <h2 className="font-medium">5. Medicines — record what was prescribed separately from what was actually given</h2>
        {meds.map((m, i) => (
          <div key={i} className="grid grid-cols-[2fr_1fr_1fr_1.4fr_2fr_auto] items-center gap-2">
            {(["medication", "dose", "route"] as const).map((k) => (
              <input key={k} value={m[k]} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} placeholder={k} className={input} />
            ))}
            <select value={m.status} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, status: e.target.value } : x)))} className={input}>
              <option value="">Status…</option><option value="prescribed">Prescribed</option><option value="dispensed">Dispensed</option><option value="administered">Administered</option><option value="unknown">Unknown</option>
            </select>
            <input type="datetime-local" value={m.at} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, at: e.target.value } : x)))} title="Time given (if administered)" className={input} />
            <button onClick={() => setMeds(meds.filter((_, j) => j !== i))} className="text-xs text-slate-500">remove</button>
          </div>
        ))}
        <button onClick={() => setMeds([...meds, { medication: "", dose: "", route: "", status: "", at: "" }])} className="text-sm text-brand-700">+ Add medicine</button>
        <textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Other relevant notes (optional)" rows={2} className={input} />
      </section>

      <Issues {...issues} />
      <div className="flex gap-2">
        <button onClick={check} className="rounded-md border border-brand-600 px-4 py-2 text-sm text-brand-700 hover:bg-brand-50">Check referral</button>
        <button onClick={send} className="rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700">Send referral</button>
      </div>
      <DataNote>Synthetic patients only. Do not enter real patient information into this prototype.</DataNote>

      <ReferralList rows={sent} title="Referrals sent from your facility" action={(r) => r.status === "sent" && <button onClick={() => revoke(r.id)} className="text-xs text-rose-700 underline">Revoke</button>} />
    </div>
  );
}
