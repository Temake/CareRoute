"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity, Calendar, FlaskConical, HeartPulse, Inbox, KeyRound, Leaf, Pill, Printer, Search, ShieldAlert, ShieldCheck, Stethoscope,
} from "lucide-react";
import { Button, Callout, Card, Chip, DataNote, IconTile, cx, type Tone } from "@/components/ds";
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

const MED: Record<string, { label: string; hint: string; tone: Tone }> = {
  administered: { label: "Administered", hint: "Given to the patient", tone: "success" },
  dispensed: { label: "Dispensed", hint: "Supplied, not confirmed taken", tone: "primary" },
  prescribed: { label: "Prescribed only", hint: "Not confirmed given", tone: "warning" },
  unknown: { label: "Status unknown", hint: "Check with the patient", tone: "danger" },
};

export default function ReceiveReferral() {
  const [form, setForm] = useState({ code: "", dob: "", id_last4: "" });
  const [rec, setRec] = useState<Record_ | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [incoming, setIncoming] = useState<ListRow[]>([]);

  const loadIncoming = useCallback(() => api<ListRow[]>("/api/referrals").then(setIncoming).catch(() => {}), []);
  useEffect(() => { loadIncoming(); }, [loadIncoming]);

  async function open(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setRec(null); setBusy(true);
    try { setRec(await post<Record_>("/api/referrals/retrieve", form)); loadIncoming(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not open referral"); }
    finally { setBusy(false); }
  }

  const allergies = rec?.referral.allergies.split(/[,;]/).map((a) => a.trim()).filter(Boolean) ?? [];
  const unknownAllergy = rec?.referral.allergies.toLowerCase() === "unknown";

  return (
    <div className="space-y-4">
      <form onSubmit={open} className="card no-print">
        <div className="mb-4 flex items-center gap-2.5">
          <IconTile icon={KeyRound} />
          <div>
            <h2 className="text-[15px] font-semibold">Open a referral</h2>
            <p className="text-xs text-muted">Verify identity with the patient in person. Every attempt is logged; repeated failures are temporarily blocked.</p>
          </div>
        </div>
        <div className="grid items-end gap-3 md:grid-cols-[1.6fr_1.2fr_0.8fr_auto]">
          <label className="block">
            <span className="label">Referral code (from patient)</span>
            <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="XXXX-XXXX" className="field font-mono uppercase tracking-widest" />
          </label>
          <label className="block">
            <span className="label">Patient date of birth</span>
            <input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} className="field" />
          </label>
          <label className="block">
            <span className="label">Last 4 of patient ID</span>
            <input value={form.id_last4} maxLength={4} onChange={(e) => setForm({ ...form, id_last4: e.target.value })} className="field font-mono" />
          </label>
          <Button icon={Search} disabled={busy} className="h-[38px]">{busy ? "Checking…" : "Open referral"}</Button>
        </div>
      </form>

      {error && <Callout tone="danger" icon={ShieldAlert} title="Access denied">{error}</Callout>}

      {rec && (
        <div className="space-y-4">
          <Callout tone="primary" icon={ShieldCheck}>{rec.safety_note}</Callout>

          <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
            <section className="card">
              <div className="flex flex-wrap items-start gap-4">
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-primary-100 text-xl font-bold text-primary-700">
                  {rec.patient.name.split(" ").map((w) => w[0]).join("")}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-bold">{rec.patient.name}</h2>
                  <p className="text-sm text-muted">{rec.patient.age} years · {rec.patient.sex === "F" ? "Female" : "Male"}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Chip tone="neutral">{rec.patient.id}</Chip>
                    <Chip tone="neutral" icon={Calendar}>DOB {rec.patient.dob}</Chip>
                    <Chip tone="neutral">synthetic</Chip>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Chip tone={statusTone[rec.referral.status] ?? "neutral"}>{rec.referral.status}</Chip>
                  {rec.referral.urgency === "urgent" && <Chip tone="warning">urgent</Chip>}
                </div>
              </div>
              <div className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-faint">Referred for</p>
                  <p className="mt-1 font-semibold">{rec.referral.service}</p>
                  <p className="mt-1 text-sm text-ink-2">{rec.referral.reason}</p>
                </div>
                <div className="text-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-faint">Route</p>
                  <p className="mt-1 font-medium">{rec.referral.from} → {rec.referral.to}</p>
                  <p className="mt-1 text-xs text-muted">By {rec.referral.created_by} · {when(rec.referral.created_at)}</p>
                </div>
              </div>
              {rec.referral.notes && <p className="mt-4 rounded-xl bg-subtle p-3 text-sm"><span className="font-semibold">Notes: </span>{rec.referral.notes}</p>}
            </section>

            <Card title="Allergies" icon={Leaf}>
              <div className="flex flex-wrap gap-2">
                {allergies.map((a) => (
                  <span key={a} className={cx("rounded-full border px-3 py-1.5 text-xs font-semibold",
                    unknownAllergy ? "border-warning-600/30 bg-warning-50 text-warning-700" : a.toLowerCase() === "none known" ? "border-line bg-subtle text-ink-2" : "border-danger-600/25 bg-danger-50 text-danger-700")}>{a}</span>
                ))}
              </div>
              {unknownAllergy && <p className="mt-3 text-xs text-warning-700">Allergy status unknown — check with the patient before prescribing.</p>}
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Observations" icon={HeartPulse}>
              <div className="grid gap-2 sm:grid-cols-2">
                {rec.observations.map((o) => (
                  <div key={o.id} className="rounded-2xl border border-line bg-subtle/60 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-muted"><Activity className="h-3.5 w-3.5 text-primary-600" />{o.name}</p>
                    <p className="mt-1 text-xl font-bold">{o.value} <span className="text-xs font-medium text-muted">{o.unit}</span></p>
                    <p className="mt-1 text-[11px] text-faint">{when(o.measured_at)} · {o.author}</p>
                  </div>
                ))}
              </div>
            </Card>

            <Card title="Investigations" icon={FlaskConical}>
              {rec.investigations.length === 0 ? <p className="text-sm text-muted">None recorded.</p> : (
                <div className="-mx-1 overflow-x-auto">
                  <table className="table min-w-[420px]">
                    <thead><tr><th>Test</th><th>Result</th><th>Ref.</th><th>When / source</th></tr></thead>
                    <tbody>
                      {rec.investigations.map((t) => (
                        <tr key={t.id}>
                          <td className="font-semibold">{t.test_name}</td>
                          <td>{t.result} <span className="text-xs text-muted">{t.unit}</span></td>
                          <td className="text-xs text-muted">{t.reference_range ?? "—"}</td>
                          <td className="text-xs text-muted">{when(t.tested_at)}<span className="block">{t.source} · {t.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-3 text-[11px] text-muted">Check the test date and source before deciding whether repeat testing is clinically needed.</p>
            </Card>
          </div>

          <Card title="Medicines" icon={Pill} action={<Chip tone="neutral">Prescribed ≠ given</Chip>}>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {Object.entries(rec.medications).map(([status, list]) => {
                const m = MED[status];
                return (
                  <div key={status} className="rounded-2xl border border-line p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Chip tone={m.tone}>{m.label}</Chip>
                      <span className="text-[11px] text-faint">{list.length}</span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-muted">{m.hint}</p>
                    {list.length === 0 ? <p className="mt-2 text-sm text-faint">None</p> : (
                      <ul className="mt-2 space-y-2">
                        {list.map((x) => (
                          <li key={x.id} className="rounded-xl bg-subtle/70 p-2.5 text-sm">
                            <p className="font-semibold">{x.medication} <span className="font-normal text-ink-2">{[x.dose, x.route].filter(Boolean).join(" · ")}</span></p>
                            {x.at && <p className="text-[11px] text-muted">at {when(x.at)}</p>}
                            <p className="text-[11px] text-faint">{x.author}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          {rec.referral.warnings.length > 0 && <Issues errors={[]} warnings={rec.referral.warnings} />}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DataNote className="mt-0">{rec.label}</DataNote>
            <Button variant="secondary" icon={Printer} onClick={() => window.print()} className="no-print">Print summary</Button>
          </div>
        </div>
      )}

      <ReferralList rows={incoming} title="Referrals addressed to your facility" icon={Inbox} />
      {!rec && !error && incoming.length > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-muted"><Stethoscope className="h-3.5 w-3.5" />Ask the patient for their code to open a referral.</p>
      )}
    </div>
  );
}
