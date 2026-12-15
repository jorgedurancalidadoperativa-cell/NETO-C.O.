import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { createSession } from "@/lib/session";
import { badRequest, serverError } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const db = getDb();
    const body = await request.json();
    const employeeNumber = String(body.employeeNumber ?? "").trim().replace(/\s+/g, "");
    if (!employeeNumber || employeeNumber.length > 32) return badRequest("Ingresa tu número de empleado.");

    const adminRows = await db`SELECT id FROM app_admins WHERE employee_number = ${employeeNumber} AND status = 'active' LIMIT 1`;
    if (adminRows.length) {
      return NextResponse.json({ error: "Este número tiene acceso administrativo. Ingresa desde /admin." }, { status: 403 });
    }

    const ip = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
    const attemptKey = `employee:${createHash("sha256").update(ip).digest("hex")}`;
    const currentAttempt = await db`SELECT blocked_until FROM login_attempts WHERE attempt_key = ${attemptKey} LIMIT 1`;
    if (currentAttempt.length && currentAttempt[0].blocked_until && new Date(String(currentAttempt[0].blocked_until)).getTime() > Date.now()) {
      return NextResponse.json({ error: "Demasiados intentos. Espera 15 minutos y vuelve a intentar." }, { status: 429 });
    }

    const rows = await db`
      SELECT id, employee_number, full_name
      FROM employees
      WHERE employee_number = ${employeeNumber} AND status = 'active'
      LIMIT 1
    `;
    if (!rows.length) {
      await db`
        INSERT INTO login_attempts(attempt_key, attempt_count, window_started_at)
        VALUES (${attemptKey}, 1, now())
        ON CONFLICT(attempt_key) DO UPDATE SET
          attempt_count = CASE WHEN login_attempts.window_started_at < now() - interval '15 minutes' THEN 1 ELSE login_attempts.attempt_count + 1 END,
          window_started_at = CASE WHEN login_attempts.window_started_at < now() - interval '15 minutes' THEN now() ELSE login_attempts.window_started_at END,
          blocked_until = CASE WHEN (CASE WHEN login_attempts.window_started_at < now() - interval '15 minutes' THEN 1 ELSE login_attempts.attempt_count + 1 END) >= 8 THEN now() + interval '15 minutes' ELSE NULL END,
          updated_at = now()
      `;
      return NextResponse.json({ error: "Número no válido o colaborador inactivo. Verifica tu número con Calidad Operativa." }, { status: 401 });
    }

    await db`DELETE FROM login_attempts WHERE attempt_key = ${attemptKey}`;
    const employee = rows[0] as { id: string; employee_number: string; full_name: string };
    await createSession({ sub: employee.id, role: "employee", name: employee.full_name, employeeNumber: employee.employee_number });
    return NextResponse.json({ ok: true, employee: { name: employee.full_name, employeeNumber: employee.employee_number } });
  } catch (error) {
    return serverError(error);
  }
}
