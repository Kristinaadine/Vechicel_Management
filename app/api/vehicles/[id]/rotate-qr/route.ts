import { NextRequest } from "next/server";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { rotateQr } from "@/lib/mutations";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const result = rotateQr(user, Number(id));
    return ok({ ok: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}
