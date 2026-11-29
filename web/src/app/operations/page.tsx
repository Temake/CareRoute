import { RequireRole } from "@/components/session";
import { PageHeader } from "@/components/ui";
import Operations from "./Operations";

export default function OperationsPage() {
  return (
    <>
      <PageHeader
        title="Facility operations — UK Region 09"
        subtitle="Capacity, essential-supply and data-freshness alerts across the region's facilities. Staff confirm status here; every change is attributed and timestamped."
      />
      <RequireRole><Operations /></RequireRole>
    </>
  );
}
