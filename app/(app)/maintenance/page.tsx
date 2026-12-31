import type { Metadata } from "next";
import { requirePageUser } from "@/lib/page-auth";
import { vehiclePermissions, toScopeUser } from "@/lib/permissions";
import { getBranches, getUserOptions, listVehicles } from "@/lib/queries";
import type { VehiclePermissions } from "@/lib/types";
import { MaintenanceClient } from "./MaintenanceClient";

export const metadata: Metadata = { title: "Pemeliharaan" };

export default async function MaintenancePage() {
  const user = await requirePageUser("/maintenance");
  const vehicles = listVehicles(user);
  const users = getUserOptions();
  const branches = getBranches();

  const scope = toScopeUser(user);
  const permsByVehicle: Record<number, VehiclePermissions> = {};
  for (const v of vehicles) {
    permsByVehicle[v.id] = vehiclePermissions(scope, { branchId: v.branchId, ownershipType: v.ownershipType });
  }

  return (
    <MaintenanceClient
      user={user}
      vehicles={vehicles}
      users={users}
      branches={branches}
      permsByVehicle={permsByVehicle}
    />
  );
}
