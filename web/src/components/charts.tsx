"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

export const DIM_COLORS: Record<string, string> = {
  operational_pressure: "#2563eb",
  workforce_pressure: "#f59e0b",
  resource_scarcity: "#8b5cf6",
  health_outcome_pressure: "#ef4444",
};

const axis = { fontSize: 11, fill: "#94a3b8", fontFamily: "inherit" };
const tip = { contentStyle: { borderRadius: 12, border: "1px solid #e7ebf1", fontSize: 12, boxShadow: "0 8px 24px rgb(15 23 42 / 0.08)" } };

export function PressureTrend({ data, baseline }: { data: { year: number; pressure_index: number; avg?: number }[]; baseline?: number }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="#eef1f6" strokeDasharray="4 4" vertical={false} />
        <XAxis dataKey="year" tick={axis} />
        <YAxis domain={[0, 100]} tick={axis} />
        <Tooltip {...tip} formatter={(v: number) => v.toFixed(1)} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {baseline !== undefined && <ReferenceLine y={baseline} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: "2018–19 baseline", fontSize: 10, fill: "#64748b", position: "insideBottomRight" }} />}
        <Line isAnimationActive={false} type="monotone" dataKey="pressure_index" name="This region" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 3 }} />
        {data[0]?.avg !== undefined && <Line isAnimationActive={false} type="monotone" dataKey="avg" name="All-region mean" stroke="#94a3b8" strokeWidth={1.5} dot={false} />}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function DimensionContributions({ data }: { data: Record<string, number | string>[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="#eef1f6" strokeDasharray="4 4" vertical={false} />
        <XAxis dataKey="year" tick={axis} />
        <YAxis domain={[0, 100]} tick={axis} />
        <Tooltip {...tip} formatter={(v: number) => v.toFixed(1)} />
        <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v: string) => v.replace(/_/g, " ")} />
        {Object.entries(DIM_COLORS).map(([k, c]) => (
          <Bar isAnimationActive={false} key={k} dataKey={`${k}_contribution`} name={k} stackId="a" fill={c} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MetricLine({ points, unit }: { points: { period: string; value: number }[]; unit: string }) {
  return (
    <ResponsiveContainer width="100%" height={150}>
      <LineChart data={points} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
        <CartesianGrid stroke="#eef1f6" strokeDasharray="4 4" vertical={false} />
        <XAxis dataKey="period" tick={{ ...axis, fontSize: 9 }} interval={3} />
        <YAxis tick={{ ...axis, fontSize: 9 }} domain={["auto", "auto"]} />
        <Tooltip {...tip} formatter={(v: number) => `${v.toFixed(1)} ${unit}`} />
        <Line isAnimationActive={false} type="monotone" dataKey="value" stroke="#2563eb" strokeWidth={1.8} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function CountryBars({ data }: { data: { country: string; mean_pressure: number; highlight?: boolean }[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, data.length * 22)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, left: 40, bottom: 0 }}>
        <CartesianGrid stroke="#eef1f6" strokeDasharray="4 4" horizontal={false} />
        <XAxis type="number" domain={[0, 100]} tick={axis} />
        <YAxis type="category" dataKey="country" tick={axis} width={110} />
        <Tooltip {...tip} formatter={(v: number) => v.toFixed(1)} />
        <Bar isAnimationActive={false} dataKey="mean_pressure" name="Mean 2024 pressure" radius={[0, 3, 3, 0]}>
          {data.map((d) => <Cell key={d.country} fill={d.highlight ? "#2563eb" : "#bfd2ff"} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Sparkline({ data, color = "#2563eb", height = 44 }: { data: number[]; color?: string; height?: number }) {
  const id = "spark" + color.replace("#", "");
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data.map((v, i) => ({ i, v }))} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.25} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#${id})`} dot={false} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
