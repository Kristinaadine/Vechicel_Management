import { redirect } from "next/navigation";
import { getSession } from "./auth";
import type { SessionUser } from "./types";

/** For Server Components inside pages: redirect to login (with optional return path). */
export async function requirePageUser(nextPath?: string): Promise<SessionUser> {
  const user = await getSession();
  if (!user) {
    redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  }
  return user;
}

/** Only allow same-origin relative return paths. */
export function safeNextPath(next: string | string[] | undefined): string {
  const raw = Array.isArray(next) ? next[0] : next;
  if (!raw || typeof raw !== "string") return "/dashboard";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "/dashboard";
  if (raw.startsWith("/login") || raw.startsWith("/api/")) return "/dashboard";
  return raw;
}
