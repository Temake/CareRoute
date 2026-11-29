"use client";

import { Filter, Globe2, Layers, Search, Table2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Card, Chip, DataNote, levelTone } from "@/components/ds";
import { fmt, label, type RegionIntel } from "@/lib/api";

export default function RegionTable({ rows, label: dataLabel }: { rows: RegionIntel[]; label: string }) {
  const [country, setCountry] = useState("");
  const [segment, setSegment] = useState("");
  const [q, setQ] = useState("");
  const countries = useMemo(() => [...new Set(rows.map((r) => r.country_name))].sort(), [rows]);
  const segments = useMemo(() => [...new Set(rows.map((r) => r.strategic_segment))].sort(), [rows]);
  const shown = rows.filter((r) =>
    (!country || r.country_name === country) && (!segment || r.strategic_segment === segment) &&
    (!q || r.region_name.toLowerCase().includes(q.toLowerCase())));

  return (
    <Card title="All regions" icon={Table2} bodyClassName="-mx-5 -mb-5"
      action={<Chip tone="primary" icon={Filter}>{shown.length} regions</Chip>}>
      <div className="flex flex-wrap gap-2 px-5 pb-4">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search region" className="field rounded-full pl-9" />
        </div>
        <div className="relative">
          <Globe2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <select value={country} onChange={(e) => setCountry(e.target.value)} className="field w-auto rounded-full pl-9 pr-8">
            <option value="">All countries</option>
            {countries.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="relative">
          <Layers className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <select value={segment} onChange={(e) => setSegment(e.target.value)} className="field w-auto rounded-full pl-9 pr-8">
            <option value="">All segments</option>
            {segments.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <div className="overflow-x-auto px-3">
        <table className="table min-w-[860px]">
          <thead>
            <tr>
              <th>Rank</th><th>Region</th><th className="!text-right">HRPI</th><th>Dominant driver</th>
              <th className="!text-right">Recovery gap</th><th>Segment</th><th>Recommended intervention</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.system_id}>
                <td><span className="grid h-7 w-7 place-items-center rounded-lg bg-subtle text-xs font-bold text-muted">{r.pressure_rank}</span></td>
                <td>
                  <Link href={`/regions/${r.system_id}`} className="font-semibold text-ink hover:text-primary-600">{r.region_name}</Link>
                  <span className="block text-[11px] text-muted">{r.country_name}</span>
                </td>
                <td className="text-right"><Chip tone={levelTone(r.pressure_level)}>{fmt(r.pressure_index)} · {r.pressure_level}</Chip></td>
                <td className="text-ink-2">{label(r.dominant_pressure)}</td>
                <td className="text-right font-medium">{fmt(r.remaining_recovery_gap)}</td>
                <td className="text-ink-2">{r.strategic_segment}</td>
                <td className="text-muted">{r.recommended_intervention}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-5 pb-5"><DataNote>{dataLabel} Recovery gap = 2024 HRPI minus 2018–19 baseline.</DataNote></div>
    </Card>
  );
}
