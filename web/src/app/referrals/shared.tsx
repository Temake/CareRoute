"use client";

import { AlertTriangle, Inbox, XCircle, type LucideIcon } from "lucide-react";
import { Callout, Card, Chip, type Tone } from "@/components/ds";
import type { FieldIssue } from "@/lib/api";

export type ListRow = { id: string; patient: string; service: string; urgency: string; from: string; to: string; status: string; created_at: string; expires_at: string };

export const statusTone: Record<string, Tone> = { sent: "warning", received: "success", revoked: "neutral", expired: "neutral" };
export const when = (iso: string | null | undefined) =>
  iso ? new Date(iso.endsWith("Z") ? iso : iso + "Z").toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—";

export function Issues({ errors, warnings }: { errors: FieldIssue[]; warnings: FieldIssue[] }) {
  if (!errors.length && !warnings.length) return null;
  return (
    <div className="space-y-2">
      {errors.length > 0 && (
        <Callout tone="danger" icon={XCircle} title="Required before sending">
          <ul className="list-disc space-y-0.5 pl-4">{errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul>
        </Callout>
      )}
      {warnings.length > 0 && (
        <Callout tone="warning" icon={AlertTriangle} title="Check these (can still send)">
          <ul className="list-disc space-y-0.5 pl-4">{warnings.map((e, i) => <li key={i}>{e.message}</li>)}</ul>
        </Callout>
      )}
    </div>
  );
}

export function ReferralList({ rows, title, icon = Inbox, action }: { rows: ListRow[]; title: string; icon?: LucideIcon; action?: (r: ListRow) => React.ReactNode }) {
  return (
    <Card title={title} icon={icon} action={<Chip tone="neutral">{rows.length}</Chip>}>
      {rows.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">No referrals yet.</p>
      ) : (
        <div className="-mx-1 overflow-x-auto">
          <table className="table min-w-[640px]">
            <thead>
              <tr><th>Patient</th><th>Service</th><th>Route</th><th>Created</th><th>Code expires</th><th>Status</th>{action && <th />}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span className="inline-flex items-center gap-2">
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-primary-50 text-[10px] font-bold text-primary-700">{r.patient.replace(/\./g, "").replace(/\s/g, "")}</span>
                      <span className="font-semibold">{r.patient}</span>
                    </span>
                  </td>
                  <td>
                    <span className="block font-medium">{r.service}</span>
                    {r.urgency === "urgent" && <Chip tone="warning" className="mt-0.5">urgent</Chip>}
                  </td>
                  <td className="text-xs text-muted">{r.from} → {r.to}</td>
                  <td className="text-xs text-muted">{when(r.created_at)}</td>
                  <td className="text-xs text-muted">{when(r.expires_at)}</td>
                  <td><Chip tone={statusTone[r.status] ?? "neutral"}>{r.status}</Chip></td>
                  {action && <td className="text-right">{action(r)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-[11px] text-faint">Lists show initials only. Clinical details open only through the patient&apos;s code.</p>
    </Card>
  );
}
