import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { readSession } from "@/lib/session";

export const runtime = "nodejs";

export async function GET() {
  try {
    const db = getDb();
    const rows = await db`
      SELECT count(*)::int AS count
      FROM app_admins
      WHERE status = 'active'
    `;
    const session = await readSession();
    return NextResponse.json({
      hasAdmin: Number(rows[0]?.count ?? 0) > 0,
      authenticated: session?.role === "admin",
      admin: session?.role === "admin"
        ? { name: session.name, employeeNumber: session.employeeNumber }
        : null,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "No se pudo consultar la configuración." }, { status: 500 });
  }
}
