import { Activity, AlertTriangle, Target, TrendingDown } from "lucide-react";
import { ErrorState, PageHeader, StatCard } from "@/components/ds";
import { api, fmt, type Labelled, type RegionIntel } from "@/lib/api";
import RegionTable from "./RegionTable";

export default async function Regions() {
  try {
    const res = await api<Labelled<RegionIntel[]>>("/api/regions");
    const rows = res.data;
    const critical = rows.filter((r) => r.pressure_level === "Critical").length;
    const priority = rows.filter((r) => r.strategic_segment === "Priority Intervention").length;
    const mean = rows.reduce((a, r) => a + r.pressure_index, 0) / (rows.length || 1);
    const gap = rows.reduce((a, r) => a + r.remaining_recovery_gap, 0) / (rows.length || 1);
    return (
      <>
        <PageHeader
          eyebrow="Healthcare Resource Pressure Index · 2024"
          title="Regional pressure & recovery"
          subtitle="HRPI (0–100, higher = more pressure) for 212 fictional health regions in 2024, with recovery since the pandemic peak and the recommended intervention."
        />
        <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Mean pressure index" value={fmt(mean)} unit="/ 100" icon={Activity} foot="Unweighted mean across regions." />
          <StatCard label="Critical regions" value={critical} unit={`of ${rows.length}`} icon={AlertTriangle} tone="danger" foot="Pressure level classified as Critical." />
          <StatCard label="Priority intervention" value={priority} unit={`of ${rows.length}`} icon={Target} tone="warning" foot="Elevated pressure with limited recovery." />
          <StatCard label="Mean recovery gap" value={fmt(gap)} unit="pts" icon={TrendingDown} tone="neutral" foot="2024 HRPI minus 2018–19 baseline." />
        </div>
        <RegionTable rows={rows} label={res.label} />
      </>
    );
  } catch (e) {
    return <ErrorState error={e} />;
  }
}
