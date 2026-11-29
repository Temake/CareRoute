"use client";

import { RequireRole, useSession } from "@/components/session";
import { PageHeader } from "@/components/ui";
import CreateReferral from "./CreateReferral";
import ReceiveReferral from "./ReceiveReferral";

export default function ReferralsPage() {
  const { user } = useSession();
  return (
    <>
      <PageHeader
        title="Referral handover"
        subtitle="A structured referral travels with the patient as an opaque code. Only an authenticated clinician at the receiving facility, after checking the patient's identity, can open it."
      />
      <RequireRole roles={["referring_clinician", "receiving_clinician"]}>
        {user?.role === "referring_clinician" ? <CreateReferral /> : <ReceiveReferral />}
      </RequireRole>
    </>
  );
}
