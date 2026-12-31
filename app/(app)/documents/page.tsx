import type { Metadata } from "next";
import { requirePageUser } from "@/lib/page-auth";
import { toScopeUser, vehiclePermissions } from "@/lib/permissions";
import { getBranches, listDocuments, listVehicles } from "@/lib/queries";
import type { VehiclePermissions } from "@/lib/types";
import { DocumentsClient } from "./DocumentsClient";

export const metadata: Metadata = { title: "Dokumen" };

export default async function DocumentsPage() {
  const user = await requirePageUser("/documents");
  const documents = listDocuments(user);
  const vehicles = listVehicles(user);
  const branches = getBranches();

  const scope = toScopeUser(user);
  const permsByVehicle: Record<number, VehiclePermissions> = {};
  for (const v of vehicles) {
    permsByVehicle[v.id] = vehiclePermissions(scope, { branchId: v.branchId, ownershipType: v.ownershipType });
  }

  return (
    <DocumentsClient
      user={user}
      documents={documents}
      vehicles={vehicles}
      branches={branches}
      permsByVehicle={permsByVehicle}
    />
  );
}
