import type { Metadata } from "next";
import { requirePageUser } from "@/lib/page-auth";
import type { ScanMethod } from "@/lib/types";
import { PassportClient } from "./PassportClient";

export const metadata: Metadata = {
  title: "Vehicle Passport",
  robots: { index: false, follow: false },
};

const VIA_VALUES: ScanMethod[] = ["QR_CAMERA", "QR_UPLOAD", "QR_URL", "MANUAL_PLATE", "MANUAL_TOKEN"];

export default async function PassportPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ via?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  const user = await requirePageUser(`/scan/${token}`);
  const via = VIA_VALUES.includes(sp.via as ScanMethod) ? (sp.via as ScanMethod) : undefined;

  return <PassportClient token={token} via={via} user={user} />;
}
