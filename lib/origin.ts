import type { NextRequest } from "next/server";
import { headers } from "next/headers";

/** Origin used inside QR payloads. Env override wins; otherwise derived from the request. */
export function appOriginFromRequest(req: NextRequest): string {
  const env = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (env) return env.replace(/\/+$/, "");
  return req.nextUrl.origin;
}

/** Same as appOriginFromRequest, for use inside Server Components. */
export async function getServerAppOrigin(): Promise<string> {
  const env = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (env) return env.replace(/\/+$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export function scanUrl(origin: string, token: string): string {
  return `${origin}/scan/${token}`;
}
