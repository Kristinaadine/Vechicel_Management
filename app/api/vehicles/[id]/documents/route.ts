import { NextRequest, NextResponse } from "next/server";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { addDocument } from "@/lib/mutations";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const result = addDocument(user, Number(id), body);
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
