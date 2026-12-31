import type { Metadata } from "next";
import { requirePageUser } from "@/lib/page-auth";
import { getBranches, listVehicles } from "@/lib/queries";
import { VehiclesClient } from "./VehiclesClient";

export const metadata: Metadata = { title: "Kendaraan" };

export default async function VehiclesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; health?: string; ownership?: string; branch?: string }>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const health = typeof params.health === "string" ? params.health : "ALL";
  const ownership = typeof params.ownership === "string" ? params.ownership : "ALL";
  const branch = typeof params.branch === "string" ? params.branch : "ALL";

  const user = await requirePageUser(`/vehicles${q ? `?q=${encodeURIComponent(q)}` : ""}`);
  const vehicles = listVehicles(user);
  const branches = getBranches();

  return (
    <VehiclesClient
      key={`${q}|${health}|${ownership}|${branch}`}
      user={user}
      vehicles={vehicles}
      branches={branches}
      initialQuery={q}
      initialHealth={health}
      initialOwnership={ownership}
      initialBranch={branch}
    />
  );
}
