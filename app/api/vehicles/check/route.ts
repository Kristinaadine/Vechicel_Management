import { NextRequest } from "next/server";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { canonicalPlate, PLATE_REGEX } from "@/lib/format";
import { findDuplicatePlate } from "@/lib/queries";

export async function GET(req: NextRequest) {
  try {
    await requireApiUser();
    const raw = req.nextUrl.searchParams.get("plate") ?? "";
    const plate = canonicalPlate(raw);
    if (!PLATE_REGEX.test(plate)) {
      return ok({ available: false, valid: false, plate, existing: null, message: "Format nomor polisi belum valid." });
    }
    const existing = findDuplicatePlate(plate);
    return ok({
      available: existing === null,
      valid: true,
      plate,
      existing,
      message: existing
        ? `Nomor polisi sudah terdaftar atas ${existing.brand} ${existing.model} di cabang ${existing.branchName}.`
        : "Nomor polisi tersedia.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
