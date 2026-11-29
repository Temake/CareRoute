"use client";

import { useState } from "react";
import FacilityMap from "@/components/FacilityMap";
import { Badge, DataNote, FreshnessBadge } from "@/components/ui";
import { api, label, type Catalog, type FacilitySummary, type Labelled, type MatchResponse, type MatchResult } from "@/lib/api";

export default function FindCare({ catalog, facilities, dataLabel }: { catalog: Catalog; facilities: FacilitySummary[]; dataLabel: string }) {
  const [service, setService] = useState("");
  const [origin, setOrigin] = useState({ x: catalog.locations[1].x_km, y: catalog.locations[1].y_km, name: catalog.locations[1].name });
  const [res, setRes] = useState<MatchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function search(code = service, o = origin) {
    if (!code) return;
    setLoading(true);
    setError(null);
    try {
      const r = await api<Labelled<MatchResponse>>("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ service: code, x_km: o.x, y_km: o.y }),
      });
      setRes(r.data);
    } catch (e) {
      setRes(null);
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  const ranks = Object.fromEntries((res?.results ?? []).map((r) => [r.facility.id, r.rank]));
  const excluded = new Set((res?.excluded ?? []).map((e) => e.facility.id));

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-4 lg:col-span-2">
        <div className="card space-y-3">
          <label className="block text-sm font-medium">
            What care is needed?
            <select value={service} onChange={(e) => { setService(e.target.value); search(e.target.value); }} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal">
              <option value="">Select a service…</option>
              {catalog.services.map((s) => <option key={s.code} value={s.code}>{s.name}{s.emergency ? " (emergency)" : ""}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Starting from
            <select value={catalog.locations.find((l) => l.name === origin.name)?.id ?? ""} onChange={(e) => {
              const l = catalog.locations.find((x) => x.id === e.target.value)!;
              const o = { x: l.x_km, y: l.y_km, name: l.name };
              setOrigin(o);
              search(service, o);
            }} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal">
              {!catalog.locations.some((l) => l.name === origin.name) && <option value="">Map point ({origin.x}, {origin.y} km)</option>}
              {catalog.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
          <p className="text-xs text-slate-500">Or click the map to set a starting point.</p>
        </div>
        <FacilityMap facilities={facilities} origin={origin} ranks={ranks} excluded={excluded}
          onPick={(x, y) => { const o = { x, y, name: `Map point (${x}, ${y} km)` }; setOrigin(o); search(service, o); }} />
        <DataNote>{dataLabel}</DataNote>
      </div>

      <div className="space-y-4 lg:col-span-3">
        {loading && <div className="card text-sm text-slate-500">Searching…</div>}
        {error && <div className="card border-rose-200 bg-rose-50 text-sm text-rose-800">{error}. No results are shown rather than guessing availability.</div>}
        {!res && !loading && !error && <div className="card text-sm text-slate-500">Choose a service to see suitable facilities.</div>}

        {res?.emergency && (
          <div className="rounded-xl border-2 border-rose-500 bg-rose-50 p-5">
            <p className="text-lg font-semibold text-rose-800">This may be an emergency</p>
            <p className="mt-1 text-rose-900">{res.message}</p>
          </div>
        )}

        {res && !res.emergency && (
          <>
            {res.message && <div className="card border-amber-200 bg-amber-50 text-sm text-amber-900">{res.message}</div>}
            {res.results.map((r) => <ResultCard key={r.facility.id} r={r} />)}
            {res.excluded.length > 0 && (
              <div className="card">
                <h3 className="text-sm font-medium">Not recommended for {res.service.name.toLowerCase()} right now</h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {res.excluded.map((e) => (
                    <li key={e.facility.id} className="flex justify-between gap-4">
                      <span>{e.facility.name}</span>
                      <span className="text-right text-slate-500">{e.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <DataNote>
              Ranking weights: {Object.entries(res.weights).map(([k, w]) => `${k} ${w * 100}%`).join(", ")}. Facilities are
              never recommended on distance alone. Always confirm with the facility before travelling.
            </DataNote>
          </>
        )}
      </div>
    </div>
  );
}

function ResultCard({ r }: { r: MatchResult }) {
  const stale = r.freshness.state === "unverified";
  return (
    <article className={`card ${stale ? "border-rose-200" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-semibold text-white ${stale ? "bg-slate-400" : "bg-brand-600"}`}>{r.rank}</span>
          <div>
            <h3 className="font-semibold">{r.facility.name}</h3>
            <p className="text-xs text-slate-500">{r.facility.tier_label} · {r.distance_km} km</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge tone={stale ? "slate" : "brand"}>Fit score {r.score}</Badge>
          <FreshnessBadge f={r.freshness} />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2">
        {Object.entries(r.components).map(([k, c]) => (
          <div key={k} title={c.detail}>
            <div className="flex justify-between text-[11px] text-slate-500"><span>{label(k)}</span><span>{Math.round(c.score * 100)}</span></div>
            <div className="mt-0.5 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${c.score * 100}%` }} /></div>
          </div>
        ))}
      </div>

      {r.reasons.length > 0 && (
        <ul className="mt-3 space-y-0.5 text-sm text-slate-700">
          {r.reasons.map((x) => <li key={x}>✓ {x}</li>)}
        </ul>
      )}
      {r.warnings.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-sm text-amber-800">
          {r.warnings.map((x) => <li key={x}>⚠ {x}</li>)}
        </ul>
      )}
      <p className="mt-3 text-xs text-slate-500">{r.confirm}</p>
    </article>
  );
}
