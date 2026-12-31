import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createSessionToken, SESSION_COOKIE, SESSION_TTL_SECONDS } from "@/lib/auth";
import type { Role } from "@/lib/types";

const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

interface LoginRow {
  id: number;
  name: string;
  email: string;
  role: Role;
  title: string | null;
  branch_id: number | null;
  branch_name: string | null;
  password_hash: string;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid." }, { status: 400 });
  }

  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.title, u.branch_id, u.password_hash, b.name AS branch_name
       FROM users u LEFT JOIN branches b ON b.id = u.branch_id
       WHERE LOWER(u.email) = LOWER(?)`,
    )
    .get(parsed.data.email) as unknown as LoginRow | undefined;

  if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
    return NextResponse.json({ error: "Email atau kata sandi salah. Periksa kembali akun demo Anda." }, { status: 401 });
  }

  const token = createSessionToken(Number(row.id));
  const res = NextResponse.json({
    ok: true,
    user: {
      id: Number(row.id),
      name: row.name,
      email: row.email,
      role: row.role,
      title: row.title,
      branchId: row.branch_id === null ? null : Number(row.branch_id),
      branchName: row.branch_name,
    },
  });

  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: proto === "https" || process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return res;
}
