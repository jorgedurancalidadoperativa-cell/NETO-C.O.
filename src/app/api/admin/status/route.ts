import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { readSession } from "@/lib/session";

export const runtime = "nodejs";

const ADMIN_EMPLOYEE_NUMBER = "01180069";

export async function GET() {
  try {
    const db = getDb();
    const rows = await db`
      SELECT id, employee_number, full_name
      FROM app_admins
      WHERE employee_number = ${ADMIN_EMPLOYEE_NUMBER}
        AND status = 'active'
      LIMIT 1
    `;
    const session = await readSession();
    const authenticated = rows.length > 0
      && session?.role === "admin"
      && session.employeeNumber === ADMIN_EMPLOYEE_NUMBER;

    return NextResponse.json({
      hasAdmin: rows.length > 0,
      authenticated,
      admin: authenticated
        ? { name: session.name, employeeNumber: session.employeeNumber }
        : null,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "No se pudo consultar la configuración administrativa." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
