import { RequireRole } from "@/components/session";
import { PageHeader } from "@/components/ui";
import Optimizer from "./Optimizer";

export default function OptimizerPage() {
  return (
    <>
      <PageHeader
        title="Supply redistribution"
        subtitle="Before buying new stock, CareRoute looks for safe surplus nearby — prioritising stock that would otherwise expire — and proposes transfers for an officer to approve."
      />
      <RequireRole><Optimizer /></RequireRole>
    </>
  );
}
