import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const row = db.prepare("SELECT COUNT(*) AS count FROM vehicles").get() as { count: number };
    return NextResponse.json({
      status: "ok",
      app: "VehiQ — Vehicle Management System",
      vehicles: Number(row.count),
      time: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
}
