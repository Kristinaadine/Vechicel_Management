import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/page-auth";
import { canCreateVehicle } from "@/lib/permissions";
import { getBranches } from "@/lib/queries";
import { NewVehicleClient } from "./NewVehicleClient";

export const metadata: Metadata = { title: "Registrasi Kendaraan" };

export default async function NewVehiclePage() {
  const user = await requirePageUser("/vehicles/new");
  if (!canCreateVehicle(user)) redirect("/vehicles");
  const branches = getBranches();
  return <NewVehicleClient user={user} branches={branches} />;
}
