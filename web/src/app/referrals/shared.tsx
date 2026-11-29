"use client";

import { Badge, type Tone } from "@/components/ui";
import type { FieldIssue } from "@/lib/api";

export type ListRow = { id: string; patient: string; service: string; urgency: string; from: string; to: string; status: string; created_at: string; expires_at: string };

export const statusTone: Record<string, Tone> = { sent: "amber", received: "green", revoked: "slate", expired: "slate" };
export const when = (iso: string | null | undefined) => (iso ? new Date(iso.endsWith("Z") ? iso : iso + "Z").toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—");

export function Issues({ errors, warnings }: { errors: FieldIssue[]; warnings: FieldIssue[] }) {
  if (!errors.length && !warnings.length) return null;
  return (
    <div className="space-y-2">
      {errors.length > 0 && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <p className="font-medium">Required before sending</p>
          <ul className="mt-1 list-disc pl-5">{errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul>
        </div>
      )}
      {warnings.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-medium">Check these (can still send)</p>
          <ul className="mt-1 list-disc pl-5">{warnings.map((e, i) => <li key={i}>{e.message}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

export function ReferralList({ rows, title, action }: { rows: ListRow[]; title: string; action?: (r: ListRow) => React.ReactNode }) {
  return (
    <section className="card overflow-x-auto p-0">
      <h2 className="p-4 pb-2 font-medium">{title}</h2>
      {rows.length === 0 ? <p className="px-4 pb-4 text-sm text-slate-500">None yet.</p> : (
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="px-4 py-2">Patient</th><th className="px-4 py-2">Service</th><th className="px-4 py-2">From → To</th><th className="px-4 py-2">Created</th><th className="px-4 py-2">Code expires</th><th className="px-4 py-2">Status</th>{action && <th />}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2">{r.patient}</td>
                <td className="px-4 py-2">{r.service} {r.urgency === "urgent" && <Badge tone="amber">urgent</Badge>}</td>
                <td className="px-4 py-2 text-xs">{r.from} → {r.to}</td>
                <td className="px-4 py-2 text-xs">{when(r.created_at)}</td>
                <td className="px-4 py-2 text-xs">{when(r.expires_at)}</td>
                <td className="px-4 py-2"><Badge tone={statusTone[r.status] ?? "slate"}>{r.status}</Badge></td>
                {action && <td className="px-4 py-2">{action(r)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="px-4 pb-3 text-xs text-slate-500">Lists show initials only. Clinical details open only through the patient&apos;s code.</p>
    </section>
  );
}
