import { ErrorState, PageHeader } from "@/components/ui";
import { api, type Labelled, type RegionIntel } from "@/lib/api";
import RegionTable from "./RegionTable";

export default async function Regions() {
  try {
    const res = await api<Labelled<RegionIntel[]>>("/api/regions");
    return (
      <>
        <PageHeader
          title="Regional pressure & recovery"
          subtitle="Healthcare Resource Pressure Index (HRPI, 0–100, higher = more pressure) for 212 fictional health regions in 2024, with recovery since the pandemic peak and the recommended intervention."
        />
        <RegionTable rows={res.data} label={res.label} />
      </>
    );
  } catch (e) {
    return <ErrorState error={e} />;
  }
}
