import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { ForbiddenError } from "@/lib/errors";
import { canViewUserOptions } from "@/lib/permissions";
import { getUserOptions } from "@/lib/queries";

/** Read-only option list for vehicle and follow-up forms. */
export async function GET() {
  try {
    const user = await requireApiUser();
    if (!canViewUserOptions(user)) {
      throw new ForbiddenError("Anda tidak memiliki akses ke daftar pengguna.");
    }
    return ok({ users: getUserOptions() });
  } catch (error) {
    return handleApiError(error);
  }
}
