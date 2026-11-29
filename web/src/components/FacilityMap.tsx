"use client";

import type { FacilitySummary } from "@/lib/api";

const W = 40, H = 30, S = 16;
const TIER_COLOR: Record<string, string> = { primary: "#3f78f6", general: "#1d4fd0", specialist: "#8b5cf6" };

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
  const hasRanks = Object.keys(ranks).length > 0;
  return (
    <div>
      <svg viewBox={`0 0 ${W * S} ${H * S}`} className="w-full cursor-crosshair rounded-2xl border border-line bg-subtle" onClick={click} role="img" aria-label="Schematic map of fictional UK Region 09">
        {Array.from({ length: W / 5 + 1 }, (_, i) => <line key={`v${i}`} x1={i * 5 * S} y1={0} x2={i * 5 * S} y2={H * S} stroke="#e7ebf1" />)}
        {Array.from({ length: H / 5 + 1 }, (_, i) => <line key={`h${i}`} x1={0} y1={i * 5 * S} x2={W * S} y2={i * 5 * S} stroke="#e7ebf1" />)}
        {facilities.map((f) => {
          const [x, y] = toSvg(f.x_km, f.y_km);
          const rank = ranks[f.id];
          const out = excluded.has(f.id) || f.operating_status === "closed";
          const stale = f.freshness.state === "unverified";
          const r = f.tier === "primary" ? 7 : f.tier === "general" ? 10 : 12;
          return (
            <g key={f.id} opacity={out ? 0.35 : rank || !hasRanks ? 1 : 0.4}>
              {rank && <circle cx={x} cy={y} r={r + 6} fill={TIER_COLOR[f.tier]} opacity={0.15} />}
              <circle cx={x} cy={y} r={r} fill={TIER_COLOR[f.tier]} stroke={stale ? "#e11d48" : "white"} strokeWidth={stale ? 3 : 2} strokeDasharray={stale ? "3 2" : undefined} />
              {out && <line x1={x - r} y1={y - r} x2={x + r} y2={y + r} stroke="#334155" strokeWidth={2} />}
              {rank && <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="white">{rank}</text>}
              <title>{`${f.name} (${f.tier_label})${out ? " — not available" : ""}`}</title>
            </g>
          );
        })}
        <circle cx={ox} cy={oy} r={16} fill="#f59e0b" opacity={0.2} />
        <circle cx={ox} cy={oy} r={7} fill="#f59e0b" stroke="white" strokeWidth={2.5} />
        <text x={10} y={H * S - 10} fontSize={10} fill="#94a3b8">Grid = 5 km · fictional geography</text>
      </svg>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {Object.entries(TIER_COLOR).map(([t, c]) => (
          <span key={t} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-semibold capitalize text-ink-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />{t}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink-2">
          <span className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-danger-600" />unverified data
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink-2">
          <span className="h-2.5 w-2.5 rounded-full bg-warning-600" />you
        </span>
      </div>
    </div>
  );
}
