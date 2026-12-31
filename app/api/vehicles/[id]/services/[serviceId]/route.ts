import { NextRequest } from "next/server";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { deleteService } from "@/lib/mutations";

type Ctx = { params: Promise<{ id: string; serviceId: string }> };

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const { id, serviceId } = await params;
    const result = deleteService(user, Number(id), Number(serviceId));
    return ok({ ok: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}
