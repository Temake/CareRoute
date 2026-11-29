import { RequireRole } from "@/components/session";
import { PageHeader } from "@/components/ds";
import Operations from "./Operations";

export default function OperationsPage() {
  return (
    <>
      <PageHeader
        eyebrow="UK Region 09 · synthetic facilities"
        title="Facility operations"
        subtitle="Capacity, essential-supply and data-freshness alerts across the region's facilities. Staff confirm status here; every change is attributed and timestamped."
      />
      <RequireRole><Operations /></RequireRole>
    </>
  );
}
