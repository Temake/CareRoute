"use client";

import type { FacilitySummary } from "@/lib/api";

const W = 40, H = 30, S = 16;
const TIER_COLOR: Record<string, string> = { primary: "#0ea5e9", general: "#17766a", specialist: "#7c3aed" };

type Props = {
  facilities: FacilitySummary[];
  origin: { x: number; y: number };
  ranks?: Record<string, number>;
  excluded?: Set<string>;
  onPick?: (x: number, y: number) => void;
};

export default function FacilityMap({ facilities, origin, ranks = {}, excluded = new Set(), onPick }: Props) {
  const toSvg = (x: number, y: number) => [x * S, (H - y) * S];

  function click(e: React.MouseEvent<SVGSVGElement>) {
    if (!onPick) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = H - ((e.clientY - r.top) / r.height) * H;
    onPick(Math.round(x * 2) / 2, Math.round(y * 2) / 2);
  }

  const [ox, oy] = toSvg(origin.x, origin.y);
  return (
    <div>
      <svg viewBox={`0 0 ${W * S} ${H * S}`} className="w-full cursor-crosshair rounded-lg border border-slate-200 bg-[#f8fbfa]" onClick={click} role="img" aria-label="Schematic map of fictional UK Region 09">
        {Array.from({ length: W / 5 + 1 }, (_, i) => <line key={`v${i}`} x1={i * 5 * S} y1={0} x2={i * 5 * S} y2={H * S} stroke="#e2e8f0" />)}
        {Array.from({ length: H / 5 + 1 }, (_, i) => <line key={`h${i}`} x1={0} y1={i * 5 * S} x2={W * S} y2={i * 5 * S} stroke="#e2e8f0" />)}
        {facilities.map((f) => {
          const [x, y] = toSvg(f.x_km, f.y_km);
          const rank = ranks[f.id];
          const out = excluded.has(f.id) || f.operating_status === "closed";
          const r = f.tier === "primary" ? 7 : f.tier === "general" ? 10 : 12;
          return (
            <g key={f.id} opacity={out ? 0.35 : rank || !Object.keys(ranks).length ? 1 : 0.45}>
              <circle cx={x} cy={y} r={r} fill={TIER_COLOR[f.tier]} stroke={f.freshness.state === "unverified" ? "#e11d48" : "white"} strokeWidth={f.freshness.state === "unverified" ? 3 : 2} strokeDasharray={f.freshness.state === "unverified" ? "3 2" : undefined} />
              {out && <line x1={x - r} y1={y - r} x2={x + r} y2={y + r} stroke="#475569" strokeWidth={2} />}
              {rank && <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="white">{rank}</text>}
              <title>{`${f.name} (${f.tier_label})${out ? " — not available" : ""}`}</title>
            </g>
          );
        })}
        <g>
          <circle cx={ox} cy={oy} r={14} fill="#f59e0b" opacity={0.25} />
          <circle cx={ox} cy={oy} r={6} fill="#f59e0b" stroke="white" strokeWidth={2} />
        </g>
        <text x={8} y={H * S - 8} fontSize={10} fill="#94a3b8">Grid = 5 km · fictional geography</text>
      </svg>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">
        {Object.entries(TIER_COLOR).map(([t, c]) => (
          <span key={t} className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />{t}</span>
        ))}
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-rose-600" />unverified data</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" />you</span>
      </div>
    </div>
  );
}
