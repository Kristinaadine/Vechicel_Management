import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import type { Role, SessionUser } from "./types";

export const SESSION_COOKIE = "vehiq_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

let warnedAboutDefaultSecret = false;

function getSecret(): string {
  const configured = process.env.AUTH_SECRET;
  if (configured) return configured;
  if (process.env.NODE_ENV === "production" && !warnedAboutDefaultSecret) {
    warnedAboutDefaultSecret = true;
    console.warn("[VehiQ] AUTH_SECRET belum diatur — memakai secret pengembangan. Set AUTH_SECRET di produksi.");
  }
  return "vehiq-local-development-secret-change-me-in-production";
}

function sign(value: string): string {
  return createHmac("sha256", getSecret()).update(value).digest("base64url");
}

export function createSessionToken(userId: number): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function verifySessionToken(token: string): number | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { uid: number; exp: number };
    if (!data.uid || !data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data.uid;
  } catch {
    return null;
  }
}

interface SessionRow {
  id: number;
  name: string;
  email: string;
  role: Role;
  title: string | null;
  branch_id: number | null;
  branch_name: string | null;
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const userId = verifySessionToken(token);
  if (!userId) return null;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.title, u.branch_id, b.name AS branch_name
       FROM users u LEFT JOIN branches b ON b.id = u.branch_id
       WHERE u.id = ?`,
    )
    .get(userId) as SessionRow | undefined;
  if (!row) return null;

  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    role: row.role,
    title: row.title,
    branchId: row.branch_id === null ? null : Number(row.branch_id),
    branchName: row.branch_name,
  };
}

export async function getSessionFromToken(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const userId = verifySessionToken(token);
  if (!userId) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.title, u.branch_id, b.name AS branch_name
       FROM users u LEFT JOIN branches b ON b.id = u.branch_id WHERE u.id = ?`,
    )
    .get(userId) as SessionRow | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    role: row.role,
    title: row.title,
    branchId: row.branch_id === null ? null : Number(row.branch_id),
    branchName: row.branch_name,
  };
}
