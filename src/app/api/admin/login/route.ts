import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { createSession } from "@/lib/session";
import { badRequest } from "@/lib/http";

export const runtime = "nodejs";

const ADMIN_EMPLOYEE_NUMBER = "01180069";

export async function POST(request: NextRequest) {
  let stage = "parse_request";
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return badRequest("Ingresa tu número de empleado.");
    }

    const employeeNumber = String(body.employeeNumber ?? body.identifier ?? "")
      .trim()
      .replace(/\s+/g, "");

    if (!/^\d{5,32}$/.test(employeeNumber)) {
      return badRequest("Ingresa un número de empleado válido.");
    }

    if (employeeNumber !== ADMIN_EMPLOYEE_NUMBER) {
      return NextResponse.json(
        { error: "Número no autorizado para administración." },
        { status: 401 },
      );
    }

    stage = "database_connection";
    const db = getDb();
    // This login intentionally does not depend on legacy email/password/setup columns.
    stage = "admin_lookup";
    const rows = await db`
      SELECT id, employee_number, full_name
      FROM app_admins
      WHERE employee_number = ${ADMIN_EMPLOYEE_NUMBER}
        AND status = 'active'
      LIMIT 1
    `;

    if (!rows.length) {
      return NextResponse.json(
        { error: "La cuenta administrativa 01180069 no está activa. Revisa el registro del administrador en la base de datos." },
        { status: 401 },
      );
    }

    const admin = rows[0] as {
      id: string;
      employee_number: string;
      full_name: string;
    };

    stage = "session_create";
    await createSession({
      sub: String(admin.id),
      role: "admin",
      name: String(admin.full_name),
      employeeNumber: String(admin.employee_number),
    });

    return NextResponse.json({
      ok: true,
      admin: {
        name: String(admin.full_name),
        employeeNumber: String(admin.employee_number),
      },
    });
  } catch (error) {
    // Keep database credentials and internal stack details in server logs only.
    console.error(`[NETO C.O. admin login:${stage}]`, error);
    return NextResponse.json(
      {
        error: "Ocurrió un error interno. Intenta nuevamente.",
        code: `ADMIN_LOGIN_${stage.toUpperCase()}`,
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
