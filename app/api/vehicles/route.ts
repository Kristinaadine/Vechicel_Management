import { NextRequest, NextResponse } from "next/server";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { createVehicle } from "@/lib/mutations";
import { listVehicles } from "@/lib/queries";

export async function GET() {
  try {
    const user = await requireApiUser();
    return ok({ vehicles: listVehicles(user) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json().catch(() => ({}));
    const result = createVehicle(user, body);
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
