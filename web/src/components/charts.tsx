"use client";

import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

export const DIM_COLORS: Record<string, string> = {
  operational_pressure: "#17766a",
  workforce_pressure: "#d97706",
  resource_scarcity: "#6366f1",
  health_outcome_pressure: "#e11d48",
};

const axis = { fontSize: 11, fill: "#64748b" };

export function PressureTrend({ data, baseline }: { data: { year: number; pressure_index: number; avg?: number }[]; baseline?: number }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="year" tick={axis} />
        <YAxis domain={[0, 100]} tick={axis} />
        <Tooltip formatter={(v: number) => v.toFixed(1)} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {baseline !== undefined && <ReferenceLine y={baseline} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: "2018–19 baseline", fontSize: 10, fill: "#64748b", position: "insideBottomRight" }} />}
        <Line type="monotone" dataKey="pressure_index" name="This region" stroke="#17766a" strokeWidth={2.5} dot={{ r: 3 }} />
        {data[0]?.avg !== undefined && <Line type="monotone" dataKey="avg" name="All-region mean" stroke="#94a3b8" strokeWidth={1.5} dot={false} />}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function DimensionContributions({ data }: { data: Record<string, number | string>[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="year" tick={axis} />
        <YAxis domain={[0, 100]} tick={axis} />
        <Tooltip formatter={(v: number) => v.toFixed(1)} />
        <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v: string) => v.replace(/_/g, " ")} />
        {Object.entries(DIM_COLORS).map(([k, c]) => (
          <Bar key={k} dataKey={`${k}_contribution`} name={k} stackId="a" fill={c} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MetricLine({ points, unit }: { points: { period: string; value: number }[]; unit: string }) {
  return (
    <ResponsiveContainer width="100%" height={150}>
      <LineChart data={points} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
        <CartesianGrid stroke="#f1f5f9" vertical={false} />
        <XAxis dataKey="period" tick={{ ...axis, fontSize: 9 }} interval={3} />
        <YAxis tick={{ ...axis, fontSize: 9 }} domain={["auto", "auto"]} />
        <Tooltip formatter={(v: number) => `${v.toFixed(1)} ${unit}`} />
        <Line type="monotone" dataKey="value" stroke="#17766a" strokeWidth={1.8} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function CountryBars({ data }: { data: { country: string; mean_pressure: number; highlight?: boolean }[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, data.length * 22)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, left: 40, bottom: 0 }}>
        <CartesianGrid stroke="#e2e8f0" horizontal={false} />
        <XAxis type="number" domain={[0, 100]} tick={axis} />
        <YAxis type="category" dataKey="country" tick={axis} width={110} />
        <Tooltip formatter={(v: number) => v.toFixed(1)} />
        <Bar dataKey="mean_pressure" name="Mean 2024 pressure" radius={[0, 3, 3, 0]}>
          {data.map((d) => <Cell key={d.country} fill={d.highlight ? "#17766a" : "#a7c9c3"} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
