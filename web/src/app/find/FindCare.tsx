"use client";

import {
  AlertTriangle, Ban, CheckCircle2, Loader2, Map as MapIcon, MapPin, Navigation, Phone, Search, Siren, Stethoscope,
} from "lucide-react";
import { useState } from "react";
import FacilityMap from "@/components/FacilityMap";
import { Callout, Card, Chip, DataNote, EmptyState, FreshnessChip, Meter, cx } from "@/components/ds";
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
  const locId = catalog.locations.find((l) => l.name === origin.name)?.id ?? "";

  return (
    <div className="space-y-4">
      <section className="card flex flex-col gap-3 p-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Stethoscope className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary-600" />
          <select aria-label="Care needed" value={service} onChange={(e) => { setService(e.target.value); search(e.target.value); }} className="field h-11 rounded-full pl-10">
            <option value="">What care is needed?</option>
            {catalog.services.map((s) => <option key={s.code} value={s.code}>{s.name}{s.emergency ? " (emergency)" : ""}</option>)}
          </select>
        </div>
        <div className="relative flex-1">
          <Navigation className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary-600" />
          <select aria-label="Starting from" value={locId} onChange={(e) => {
            const l = catalog.locations.find((x) => x.id === e.target.value)!;
            const o = { x: l.x_km, y: l.y_km, name: l.name };
            setOrigin(o);
            search(service, o);
          }} className="field h-11 rounded-full pl-10">
            {!locId && <option value="">Map point ({origin.x}, {origin.y} km)</option>}
            {catalog.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </div>
        <button onClick={() => search()} disabled={!service || loading} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary-600 px-6 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}Search
        </button>
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          <Card title="Region 09 map" icon={MapIcon} action={<Chip tone="neutral" icon={MapPin}>{origin.name}</Chip>}>
            <FacilityMap facilities={facilities} origin={origin} ranks={ranks} excluded={excluded}
              onPick={(x, y) => { const o = { x, y, name: `Map point (${x}, ${y} km)` }; setOrigin(o); search(service, o); }} />
            <p className="mt-3 text-xs text-muted">Click the map to set a starting point.</p>
            <DataNote>{dataLabel}</DataNote>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-3">
          {loading && <div className="card flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" />Searching…</div>}
          {error && <Callout tone="danger" icon={AlertTriangle} title="Search failed">{error}. No results are shown rather than guessing availability.</Callout>}
          {!res && !loading && !error && (
            <EmptyState icon={Search} title="Choose a service to see suitable facilities">
              Results are filtered on readiness first, then ranked — never on distance alone.
            </EmptyState>
          )}

          {res?.emergency && (
            <div className="flex gap-4 rounded-[var(--radius-card)] border-2 border-danger-600 bg-danger-50 p-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-danger-600 text-white"><Siren className="h-5 w-5" /></span>
              <div>
                <p className="text-lg font-bold text-danger-700">This may be an emergency</p>
                <p className="mt-1 text-sm text-danger-700">{res.message}</p>
              </div>
            </div>
          )}

          {res && !res.emergency && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold">{res.results.length} suitable for {res.service.name.toLowerCase()}</h2>
                {res.excluded.length > 0 && <Chip tone="neutral" icon={Ban}>{res.excluded.length} not recommended</Chip>}
              </div>
              {res.message && <Callout tone="warning" icon={AlertTriangle}>{res.message}</Callout>}
              {res.results.map((r) => <ResultCard key={r.facility.id} r={r} />)}
              {res.excluded.length > 0 && (
                <Card title={`Not recommended for ${res.service.name.toLowerCase()} right now`} icon={Ban}>
                  <ul className="divide-y divide-line">
                    {res.excluded.map((e) => (
                      <li key={e.facility.id} className="flex flex-col gap-1 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                        <span className="font-medium">{e.facility.name} <span className="text-xs font-normal text-muted">· {e.facility.tier_label}</span></span>
                        <Chip tone="danger">{e.reason}</Chip>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              <DataNote>
                Ranking weights: {Object.entries(res.weights).map(([k, w]) => `${k} ${w * 100}%`).join(", ")}. Facilities are
                never recommended on distance alone. Always confirm with the facility before travelling.
              </DataNote>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ResultCard({ r }: { r: MatchResult }) {
  const stale = r.freshness.state === "unverified";
  return (
    <article className={cx("card", stale && "border-danger-600/30")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className={cx("grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-bold text-white", stale ? "bg-faint" : "bg-primary-600")}>{r.rank}</span>
          <div className="min-w-0">
            <h3 className="font-semibold leading-tight">{r.facility.name}</h3>
            <p className="mt-0.5 text-xs text-muted">{r.facility.tier_label} · {r.distance_km} km</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip tone={stale ? "neutral" : "primary"}>Fit score {r.score}</Chip>
          <FreshnessChip f={r.freshness} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {Object.entries(r.components).map(([k, c]) => (
          <div key={k} title={c.detail}>
            <div className="mb-1 flex justify-between text-[11px] font-medium text-muted"><span>{label(k)}</span><span className="text-ink-2">{Math.round(c.score * 100)}</span></div>
            <Meter value={c.score * 100} tone={c.score >= 0.7 ? "primary" : c.score >= 0.4 ? "warning" : "danger"} />
          </div>
        ))}
      </div>

      {(r.reasons.length > 0 || r.warnings.length > 0) && (
        <ul className="mt-4 space-y-1.5 text-sm">
          {r.reasons.map((x) => (
            <li key={x} className="flex items-start gap-2 text-ink-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success-600" />{x}</li>
          ))}
          {r.warnings.map((x) => (
            <li key={x} className="flex items-start gap-2 text-warning-700"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{x}</li>
          ))}
        </ul>
      )}
      <p className="mt-4 flex items-center gap-2 rounded-xl bg-subtle px-3 py-2 text-xs text-ink-2"><Phone className="h-3.5 w-3.5 text-primary-600" />{r.confirm}</p>
    </article>
  );
}
