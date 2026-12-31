import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSession } from "./auth";
import { AppError, UnauthorizedError } from "./errors";
import type { SessionUser } from "./types";

export async function requireApiUser(): Promise<SessionUser> {
  const user = await getSession();
  if (!user) throw new UnauthorizedError();
  return user;
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      { error: error.message, field: error.field, details: error.details },
      { status: error.status },
    );
  }
  if (error instanceof ZodError) {
    const flat = error.flatten().fieldErrors;
    const first = error.issues[0];
    return NextResponse.json(
      { error: first?.message ?? "Data yang dikirim tidak valid.", field: first?.path.join("."), details: flat },
      { status: 400 },
    );
  }
  // SQLite constraint errors can happen on race conditions (e.g. duplicate plate).
  if (error instanceof Error && /UNIQUE constraint failed/i.test(error.message)) {
    return NextResponse.json(
      { error: "Data duplikat terdeteksi. Periksa kembali nomor polisi atau data unik lainnya." },
      { status: 409 },
    );
  }
  console.error("[api]", error);
  return NextResponse.json({ error: "Terjadi kesalahan pada server. Silakan coba lagi." }, { status: 500 });
}

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}
