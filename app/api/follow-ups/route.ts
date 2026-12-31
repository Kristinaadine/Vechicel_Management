import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/api";
import { createFollowUp } from "@/lib/mutations";

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json().catch(() => ({}));
    const result = createFollowUp(user, body);
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
