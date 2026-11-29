"use client";

import { RequireRole, useSession } from "@/components/session";
import { Chip, PageHeader } from "@/components/ds";
import { ShieldCheck } from "lucide-react";
import CreateReferral from "./CreateReferral";
import ReceiveReferral from "./ReceiveReferral";

export default function ReferralsPage() {
  const { user } = useSession();
  const referring = user?.role === "referring_clinician";
  return (
    <>
      <PageHeader
        eyebrow={user ? `${user.role_label} · ${user.facility}` : "Referral handover"}
        title={referring ? "Create a referral" : "Referral handover"}
        subtitle="A structured referral travels with the patient as an opaque code. Only an authenticated clinician at the receiving facility, after checking the patient's identity, can open it."
        actions={<Chip tone="primary" icon={ShieldCheck}>Code holds no medical data</Chip>}
      />
      <RequireRole roles={["referring_clinician", "receiving_clinician"]}>
        {referring ? <CreateReferral /> : <ReceiveReferral />}
      </RequireRole>
    </>
  );
}
