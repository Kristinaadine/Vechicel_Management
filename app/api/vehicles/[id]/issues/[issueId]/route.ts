import { NextRequest } from "next/server";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { updateIssue } from "@/lib/mutations";

type Ctx = { params: Promise<{ id: string; issueId: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const { id, issueId } = await params;
    const body = await req.json().catch(() => ({}));
    const result = updateIssue(user, Number(id), Number(issueId), body);
    return ok({ ok: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}
