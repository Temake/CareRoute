import { RequireRole } from "@/components/session";
import { PageHeader } from "@/components/ds";
import Optimizer from "./Optimizer";

export default function OptimizerPage() {
  return (
    <>
      <PageHeader
        eyebrow="UK Region 09 · synthetic stock"
        title="Supply redistribution"
        subtitle="Before buying new stock, CareRoute looks for safe surplus nearby — prioritising stock that would otherwise expire — and proposes transfers for an officer to approve."
      />
      <RequireRole><Optimizer /></RequireRole>
    </>
  );
}
