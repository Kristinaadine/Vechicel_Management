import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { canViewAudit } from "@/lib/permissions";
import { requirePageUser } from "@/lib/page-auth";
import { getActivityLogs } from "@/lib/queries";
import { ActivityClient } from "./ActivityClient";

export const metadata: Metadata = { title: "Aktivitas" };

export default async function ActivityPage() {
  const user = await requirePageUser("/activity");
  if (!canViewAudit(user)) redirect("/dashboard");
  const logs = getActivityLogs(user, 300);
  return <ActivityClient logs={logs} />;
}
