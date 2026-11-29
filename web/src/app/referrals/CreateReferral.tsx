"use client";

import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2, ClipboardCheck, FlaskConical, HeartPulse, Hospital, Pill, Plus, Printer, RotateCcw, Send, Siren, Trash2, User,
  type LucideIcon,
} from "lucide-react";
import { Button, Callout, Chip, DataNote, IconButton, IconTile, cx } from "@/components/ds";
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
const EMPTY = { patient_id: "", identity_confirmed: false, receiving_facility_id: "", service_code: "", urgency: "routine", reason: "", allergies: "", notes: "" };

function Step({ n, icon, title, hint, children }: { n: number; icon: LucideIcon; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <div className="mb-4 flex items-center gap-3">
        <IconTile icon={icon} />
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">Step {n}</p>
          <h2 className="text-[15px] font-semibold">{title}</h2>
        </div>
        {hint && <p className="ml-auto hidden max-w-xs text-right text-[11px] text-muted md:block">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function AddRow({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-primary-200 px-3 py-1.5 text-xs font-semibold text-primary-700 hover:bg-primary-50">
      <Plus className="h-3.5 w-3.5" />{children}
    </button>
  );
}

function Row({ cols, onRemove, children }: { cols: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-2xl border border-line bg-subtle/50 p-2.5">
      <div className={cx("grid flex-1 gap-2", cols)}>{children}</div>
      <IconButton icon={Trash2} label="Remove" onClick={onRemove} className="mt-0.5 h-8 w-8 shrink-0" />
    </div>
  );
}

export default function CreateReferral() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [opts, setOpts] = useState<Options | null>(null);
  const [sent, setSent] = useState<ListRow[]>([]);
  const [f, setF] = useState(EMPTY);
  const [obs, setObs] = useState<Obs[]>([{ kind: "heart_rate", value: "", measured_at: localNow(10) }]);
  const [tests, setTests] = useState<Test[]>([]);
  const [meds, setMeds] = useState<Med[]>([]);
  const [issues, setIssues] = useState<{ errors: FieldIssue[]; warnings: FieldIssue[] }>({ errors: [], warnings: [] });
  const [checked, setChecked] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    setError(null); setBusy(true);
    try { setIssues(await post("/api/referrals/check", payload())); setChecked(true); }
    catch (e) { setError(e instanceof Error ? e.message : "Check failed"); }
    finally { setBusy(false); }
  }

  async function send() {
    setError(null); setBusy(true);
    try {
      const c = await post<Created>("/api/referrals", payload());
      setCreated(c);
      setIssues({ errors: [], warnings: [] });
      loadSent();
    } catch (e) {
      if (e instanceof ApiError && e.issues) { setIssues(e.issues); setChecked(true); }
      else setError(e instanceof Error ? e.message : "Send failed");
    } finally { setBusy(false); }
  }

  async function revoke(id: string) {
    if (!confirm("Revoke this referral? The code will stop working immediately.")) return;
    try { await post(`/api/referrals/${id}/revoke`); loadSent(); } catch (e) { alert(e instanceof Error ? e.message : "Revoke failed"); }
  }

  function reset() {
    setCreated(null); setChecked(false); setF(EMPTY);
    setObs([{ kind: "heart_rate", value: "", measured_at: localNow(10) }]);
    setTests([]); setMeds([]);
  }

  const patient = patients.find((p) => p.id === f.patient_id);
  const facilities = opts?.facilities.filter((x) => !f.service_code || x.services.includes(f.service_code)) ?? [];
  const facility = opts?.facilities.find((x) => x.id === f.receiving_facility_id);
  const service = opts?.services.find((s) => s.code === f.service_code);
  const revokeBtn = (r: ListRow) => r.status === "sent" && <Button size="sm" variant="danger" onClick={() => revoke(r.id)}>Revoke</Button>;

  if (created)
    return (
      <div className="space-y-4">
        <section className="card grid items-center gap-6 md:grid-cols-[auto_1fr]">
          <div className="mx-auto rounded-2xl border border-line bg-surface p-4"><QRCodeSVG value={created.code} size={168} /></div>
          <div>
            <Chip tone="success" icon={CheckCircle2}>Referral sent</Chip>
            <p className="mt-3 text-sm text-muted">Patient&apos;s referral code</p>
            <p className="mt-1 font-mono text-4xl font-bold tracking-[0.2em] text-primary-700 md:text-5xl">{created.code}</p>
            <p className="mt-3 text-sm text-ink-2">Expires <span className="font-semibold">{when(created.expires_at)}</span>. {created.note}</p>
            <p className="mt-1 text-xs text-muted">The code and QR contain no medical information — they only point to the record, which requires a signed-in receiving clinician and an identity check.</p>
            <div className="no-print mt-5 flex flex-wrap gap-2">
              <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print for patient</Button>
              <Button icon={RotateCcw} onClick={reset}>New referral</Button>
            </div>
          </div>
        </section>
        {created.warnings.length > 0 && <Issues errors={[]} warnings={created.warnings} />}
        <ReferralList rows={sent} title="Referrals sent from your facility" icon={Send} action={revokeBtn} />
      </div>
    );

  return (
    <div className="space-y-4">
      {error && <Callout tone="danger">{error}</Callout>}
      <Callout tone="danger" icon={Siren} title="Emergency?">Do not use a routine referral — call 999 or arrange emergency transfer.</Callout>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-4">
          <Step n={1} icon={User} title="Patient and identity" hint="Confirm identity in person before referring.">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block">
                <span className="label">Patient</span>
                <select value={f.patient_id} onChange={(e) => setF({ ...f, patient_id: e.target.value, identity_confirmed: false })} className="field">
                  <option value="">Select patient…</option>
                  {patients.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.id}</option>)}
                </select>
              </label>
              {patient ? (
                <div className="flex items-center gap-3 rounded-2xl bg-subtle px-4 py-2.5">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-primary-100 text-sm font-bold text-primary-700">{patient.name.split(" ").map((w) => w[0]).join("")}</span>
                  <div className="text-sm">
                    <p className="font-semibold">{patient.name}</p>
                    <p className="text-xs text-muted">DOB {patient.dob} · {patient.age}y · {patient.sex === "F" ? "Female" : "Male"}</p>
                  </div>
                  <Chip tone="neutral" className="ml-auto">synthetic</Chip>
                </div>
              ) : <div className="hidden md:block" />}
            </div>
            <label className={cx("mt-3 flex cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm transition", f.identity_confirmed ? "border-success-600/30 bg-success-50" : "border-line")}>
              <input type="checkbox" checked={f.identity_confirmed} onChange={(e) => setF({ ...f, identity_confirmed: e.target.checked })} className="mt-0.5 h-4 w-4 accent-primary-600" />
              <span>I have confirmed the patient&apos;s full name and date of birth with them in person.</span>
            </label>
          </Step>

          <Step n={2} icon={Hospital} title="Where and why">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="label">Service</span>
                <select value={f.service_code} onChange={(e) => setF({ ...f, service_code: e.target.value, receiving_facility_id: "" })} className="field">
                  <option value="">Select service…</option>
                  {opts?.services.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
                </select>
              </label>
              <div>
                <span className="label">Urgency</span>
                <div className="inline-flex rounded-full border border-line bg-surface p-1">
                  {["routine", "urgent"].map((u) => (
                    <button key={u} onClick={() => setF({ ...f, urgency: u })} className={cx("rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition",
                      f.urgency === u ? (u === "urgent" ? "bg-warning-50 text-warning-700" : "bg-primary-50 text-primary-700") : "text-muted")}>{u}</button>
                  ))}
                </div>
              </div>
              <label className="block sm:col-span-2">
                <span className="label">Receiving facility</span>
                <select value={f.receiving_facility_id} onChange={(e) => setF({ ...f, receiving_facility_id: e.target.value })} className="field">
                  <option value="">{f.service_code ? "Select facility offering this service…" : "Select facility…"}</option>
                  {facilities.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.tier_label})</option>)}
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="label">Reason for referral</span>
                <textarea value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} rows={2} placeholder="e.g. Suspected appendicitis, worsening right iliac fossa pain" className="field" />
              </label>
            </div>
          </Step>

          <Step n={3} icon={HeartPulse} title="Allergies and observations" hint="Each vital sign carries the time it was measured.">
            <span className="label">Allergies</span>
            <div className="flex flex-wrap items-center gap-2">
              <input value={f.allergies} onChange={(e) => setF({ ...f, allergies: e.target.value })} placeholder="e.g. Penicillin — rash" className="field max-w-sm" />
              {["None known", "Unknown"].map((v) => (
                <button key={v} onClick={() => setF({ ...f, allergies: v })} className={cx("rounded-full border px-3 py-1.5 text-xs font-semibold",
                  f.allergies === v ? "border-primary-200 bg-primary-50 text-primary-700" : "border-line text-ink-2 hover:bg-subtle")}>{v}</button>
              ))}
            </div>
            <span className="label mt-4">Observations</span>
            <div className="space-y-2">
              {obs.map((o, i) => (
                <Row key={i} cols="sm:grid-cols-[2fr_1fr_1.6fr]" onRemove={() => setObs(obs.filter((_, j) => j !== i))}>
                  <select value={o.kind} onChange={(e) => setObs(obs.map((x, j) => (j === i ? { ...x, kind: e.target.value } : x)))} className="field">
                    {opts?.observations.map((k) => <option key={k.kind} value={k.kind}>{k.name} ({k.unit})</option>)}
                  </select>
                  <input value={o.value} onChange={(e) => setObs(obs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} placeholder="Value" inputMode="decimal" className="field" />
                  <input type="datetime-local" value={o.measured_at} onChange={(e) => setObs(obs.map((x, j) => (j === i ? { ...x, measured_at: e.target.value } : x)))} className="field" />
                </Row>
              ))}
              <AddRow onClick={() => setObs([...obs, { kind: "temperature", value: "", measured_at: localNow(10) }])}>Add observation</AddRow>
            </div>
          </Step>

          <Step n={4} icon={FlaskConical} title="Investigations" hint="Test date and source help the receiving team decide on repeats.">
            <div className="space-y-2">
              {tests.length === 0 && <p className="text-sm text-muted">No investigations added.</p>}
              {tests.map((t, i) => (
                <Row key={i} cols="sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_0.8fr_1fr_1.6fr]" onRemove={() => setTests(tests.filter((_, j) => j !== i))}>
                  {(["test_name", "result", "unit", "reference_range"] as const).map((k) => (
                    <input key={k} value={t[k]} onChange={(e) => setTests(tests.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} placeholder={k === "test_name" ? "Test" : k === "reference_range" ? "Ref. range" : k[0].toUpperCase() + k.slice(1)} className="field" />
                  ))}
                  <input type="datetime-local" value={t.tested_at} onChange={(e) => setTests(tests.map((x, j) => (j === i ? { ...x, tested_at: e.target.value } : x)))} className="field" />
                </Row>
              ))}
              <AddRow onClick={() => setTests([...tests, { test_name: "", result: "", unit: "", reference_range: "", tested_at: localNow(60) }])}>Add investigation</AddRow>
            </div>
          </Step>

          <Step n={5} icon={Pill} title="Medicines" hint="Record what was prescribed separately from what was actually given.">
            <div className="space-y-2">
              {meds.length === 0 && <p className="text-sm text-muted">No medicines added.</p>}
              {meds.map((m, i) => (
                <Row key={i} cols="sm:grid-cols-2 lg:grid-cols-[1.6fr_0.8fr_0.8fr_1.2fr_1.6fr]" onRemove={() => setMeds(meds.filter((_, j) => j !== i))}>
                  {(["medication", "dose", "route"] as const).map((k) => (
                    <input key={k} value={m[k]} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} placeholder={k[0].toUpperCase() + k.slice(1)} className="field" />
                  ))}
                  <select value={m.status} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, status: e.target.value } : x)))} className="field">
                    <option value="">Status…</option><option value="prescribed">Prescribed</option><option value="dispensed">Dispensed</option><option value="administered">Administered</option><option value="unknown">Unknown</option>
                  </select>
                  <input type="datetime-local" value={m.at} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, at: e.target.value } : x)))} title="Time given (if administered)" className="field" />
                </Row>
              ))}
              <AddRow onClick={() => setMeds([...meds, { medication: "", dose: "", route: "", status: "", at: "" }])}>Add medicine</AddRow>
            </div>
            <label className="mt-4 block">
              <span className="label">Other relevant notes (optional)</span>
              <textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} rows={2} className="field" />
            </label>
          </Step>
        </div>

        <aside className="xl:sticky xl:top-20 xl:self-start">
          <section className="card space-y-4">
            <div className="flex items-center gap-2.5">
              <IconTile icon={ClipboardCheck} />
              <h2 className="text-[15px] font-semibold">Referral summary</h2>
            </div>
            <dl className="space-y-2.5 text-sm">
              {[
                ["Patient", patient ? `${patient.name}${f.identity_confirmed ? " ✓" : ""}` : "—"],
                ["Service", service?.name ?? "—"],
                ["To", facility?.name ?? "—"],
                ["Urgency", f.urgency],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold capitalize">{v}</dd></div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-1.5">
              <Chip tone={obs.some((o) => o.value) ? "primary" : "neutral"}>{obs.filter((o) => o.value).length} observations</Chip>
              <Chip tone={tests.length ? "primary" : "neutral"}>{tests.length} tests</Chip>
              <Chip tone={meds.length ? "primary" : "neutral"}>{meds.length} medicines</Chip>
              {f.allergies && <Chip tone={f.allergies.toLowerCase() === "unknown" ? "warning" : "success"}>Allergies: {f.allergies}</Chip>}
            </div>
            <Issues {...issues} />
            {checked && !issues.errors.length && !issues.warnings.length && <Callout tone="success" icon={CheckCircle2}>Ready to send.</Callout>}
            <div className="grid gap-2">
              <Button variant="secondary" icon={ClipboardCheck} onClick={check} disabled={busy}>Check referral</Button>
              <Button icon={Send} onClick={send} disabled={busy}>Send referral</Button>
            </div>
            <DataNote className="mt-0">Synthetic patients only. Do not enter real patient information into this prototype.</DataNote>
          </section>
        </aside>
      </div>

      <ReferralList rows={sent} title="Referrals sent from your facility" icon={Send} action={revokeBtn} />
    </div>
  );
}
