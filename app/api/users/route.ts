import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { ForbiddenError } from "@/lib/errors";
import { canManageOwnFollowUps } from "@/lib/permissions";
import { getUserOptions } from "@/lib/queries";

/** PIC option list for follow-up forms (used by the standalone Vehicle Passport). */
export async function GET() {
  try {
    const user = await requireApiUser();
    if (!canManageOwnFollowUps(user)) {
      throw new ForbiddenError("Anda tidak memiliki akses ke daftar pengguna.");
    }
    return ok({ users: getUserOptions() });
  } catch (error) {
    return handleApiError(error);
  }
}
