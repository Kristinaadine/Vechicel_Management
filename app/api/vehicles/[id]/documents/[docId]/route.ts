import { NextRequest } from "next/server";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { deleteDocument, updateDocument } from "@/lib/mutations";

type Ctx = { params: Promise<{ id: string; docId: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const { id, docId } = await params;
    const body = await req.json().catch(() => ({}));
    const result = updateDocument(user, Number(id), Number(docId), body);
    return ok({ ok: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const { id, docId } = await params;
    const result = deleteDocument(user, Number(id), Number(docId));
    return ok({ ok: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}
