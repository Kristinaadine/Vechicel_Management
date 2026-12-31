import { NextRequest } from "next/server";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { sendReminder } from "@/lib/mutations";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const result = sendReminder(user, { ...body, vehicleId: Number(id) });
    return ok({ ok: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}
