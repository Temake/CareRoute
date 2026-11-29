"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, DataNote, levelTone } from "@/components/ui";
import { fmt, label, type RegionIntel } from "@/lib/api";

export default function RegionTable({ rows, label: dataLabel }: { rows: RegionIntel[]; label: string }) {
  const [country, setCountry] = useState("");
  const [segment, setSegment] = useState("");
  const countries = useMemo(() => [...new Set(rows.map((r) => r.country_name))].sort(), [rows]);
  const segments = useMemo(() => [...new Set(rows.map((r) => r.strategic_segment))].sort(), [rows]);
  const shown = rows.filter((r) => (!country || r.country_name === country) && (!segment || r.strategic_segment === segment));

  return (
    <div className="card overflow-hidden p-0">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4 text-sm">
        <select value={country} onChange={(e) => setCountry(e.target.value)} className="rounded-md border border-slate-300 px-2 py-1.5">
          <option value="">All countries</option>
          {countries.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={segment} onChange={(e) => setSegment(e.target.value)} className="rounded-md border border-slate-300 px-2 py-1.5">
          <option value="">All segments</option>
          {segments.map((s) => <option key={s}>{s}</option>)}
        </select>
        <span className="text-slate-500">{shown.length} regions</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2">Rank</th>
              <th className="px-4 py-2">Region</th>
              <th className="px-4 py-2 text-right">HRPI</th>
              <th className="px-4 py-2">Dominant driver</th>
              <th className="px-4 py-2 text-right">Recovery gap</th>
              <th className="px-4 py-2">Segment</th>
              <th className="px-4 py-2">Recommended intervention</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((r) => (
              <tr key={r.system_id} className="hover:bg-brand-50/50">
                <td className="px-4 py-2 text-slate-400">{r.pressure_rank}</td>
                <td className="px-4 py-2">
                  <Link href={`/regions/${r.system_id}`} className="font-medium text-brand-700 hover:underline">{r.region_name}</Link>
                </td>
                <td className="px-4 py-2 text-right"><Badge tone={levelTone(r.pressure_level)}>{fmt(r.pressure_index)} · {r.pressure_level}</Badge></td>
                <td className="px-4 py-2">{label(r.dominant_pressure)}</td>
                <td className="px-4 py-2 text-right">{fmt(r.remaining_recovery_gap)}</td>
                <td className="px-4 py-2">{r.strategic_segment}</td>
                <td className="px-4 py-2 text-slate-600">{r.recommended_intervention}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-4 pb-4"><DataNote>{dataLabel} Recovery gap = 2024 HRPI minus 2018–19 baseline.</DataNote></div>
    </div>
  );
}
