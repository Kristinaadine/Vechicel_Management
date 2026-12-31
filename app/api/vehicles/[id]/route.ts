import { NextRequest } from "next/server";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { deleteVehicle, updateVehicle } from "@/lib/mutations";
import { getVehicleDetail } from "@/lib/queries";

type Ctx = { params: Promise<{ id: string }> };

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) return NaN;
  return id;
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const vehicle = getVehicleDetail(user, parseId(id));
    return ok({ vehicle });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const result = updateVehicle(user, parseId(id), body);
    return ok({ ok: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const result = deleteVehicle(user, parseId(id));
    return ok({ ok: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}
