import React from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext } from "@/lib/http";
import { SuperAdminConsoleClient } from "@/components/super-admin/SuperAdminConsoleClient";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  const ctx = await getServerAuthContext();
  if (!ctx) redirect("/login");
  if (ctx.user.platformRole !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }
  if (ctx.user.mfaEnabled && !ctx.session.mfaVerifiedAt) {
    redirect("/login");
  }

  return <SuperAdminConsoleClient adminName={ctx.user.name} />;
}
