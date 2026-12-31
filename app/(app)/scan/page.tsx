import type { Metadata } from "next";
import { requirePageUser } from "@/lib/page-auth";
import { getRecentScans } from "@/lib/queries";
import { ScanClient } from "./ScanClient";

export const metadata: Metadata = { title: "Scan QR" };

export default async function ScanPage() {
  const user = await requirePageUser("/scan");
  const recentScans = getRecentScans(user, 8);
  return <ScanClient user={user} recentScans={recentScans} />;
}
