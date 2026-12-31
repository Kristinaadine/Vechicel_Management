import { NextRequest } from "next/server";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getNotifications } from "@/lib/queries";

export async function GET() {
  try {
    const user = await requireApiUser();
    const notifications = getNotifications(user.id, 30);
    return ok({ notifications, unread: notifications.filter((n) => !n.isRead).length });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = (await req.json().catch(() => ({}))) as { id?: number; all?: boolean };
    const db = getDb();
    if (body.all) {
      db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(user.id);
    } else if (Number.isInteger(body.id)) {
      db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?").run(Number(body.id), user.id);
    }
    const notifications = getNotifications(user.id, 30);
    return ok({ ok: true, notifications, unread: notifications.filter((n) => !n.isRead).length });
  } catch (error) {
    return handleApiError(error);
  }
}
