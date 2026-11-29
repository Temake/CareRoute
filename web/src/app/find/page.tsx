import { ErrorState, PageHeader } from "@/components/ds";
import { api, type Catalog, type FacilitySummary, type Labelled } from "@/lib/api";
import FindCare from "./FindCare";

export default async function FindPage() {
  try {
    const [catalog, facilities] = await Promise.all([
      api<Catalog>("/api/catalog"),
      api<Labelled<FacilitySummary[]>>("/api/facilities"),
    ]);
    return (
      <>
        <PageHeader
          eyebrow="UK Region 09 · synthetic facilities"
          title="Find appropriate care"
          subtitle="Facilities are first filtered on whether the service is available and ready, then ranked on reported capacity, essential supplies, distance and how recently the information was confirmed."
        />
        <FindCare catalog={catalog} facilities={facilities.data} dataLabel={facilities.label} />
      </>
    );
  } catch (e) {
    return <ErrorState error={e} />;
  }
}
