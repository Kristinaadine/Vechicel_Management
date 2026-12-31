import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { requirePageUser } from "@/lib/page-auth";
import { getBranches, getUserOptions, getVehicleDetail } from "@/lib/queries";
import { VehicleDetailClient } from "./VehicleDetailClient";

export const metadata: Metadata = { title: "Detail Kendaraan" };

export default async function VehicleDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requirePageUser(`/vehicles/${encodeURIComponent(id)}`);

  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) notFound();

  let vehicle;
  try {
    vehicle = getVehicleDetail(user, numericId);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (error instanceof ForbiddenError) redirect("/vehicles?forbidden=1");
    throw error;
  }

  const branches = getBranches();
  const users = getUserOptions();
  const initialTab = typeof sp.tab === "string" ? sp.tab : "ringkasan";

  return <VehicleDetailClient user={user} vehicle={vehicle} branches={branches} users={users} initialTab={initialTab} />;
}
