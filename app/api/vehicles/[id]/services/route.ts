import { NextRequest, NextResponse } from "next/server";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { addService } from "@/lib/mutations";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const result = addService(user, Number(id), body);
    return ok({ ok: true, ...result }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
