import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { createSession } from "@/lib/session";
import { badRequest, serverError } from "@/lib/http";

export const runtime = "nodejs";

const ADMIN_EMPLOYEE_NUMBER = "01180069";

export async function POST(request: NextRequest) {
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

    const db = getDb();
    const ip = (request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown")
      .split(",")[0]
      .trim();
    const attemptKey = `admin:${createHash("sha256").update(ip).digest("hex")}`;

    const attempts = await db`
      SELECT blocked_until
      FROM login_attempts
      WHERE attempt_key = ${attemptKey}
      LIMIT 1
    `;
    const blockedUntil = attempts[0]?.blocked_until;
    if (blockedUntil && new Date(String(blockedUntil)).getTime() > Date.now()) {
      return NextResponse.json(
        { error: "Demasiados intentos. Espera 15 minutos y vuelve a intentar." },
        { status: 429 },
      );
    }

    // This login intentionally does not depend on legacy email/password/setup columns.
    const rows = await db`
      SELECT id, employee_number, full_name
      FROM app_admins
      WHERE employee_number = ${ADMIN_EMPLOYEE_NUMBER}
        AND status = 'active'
      LIMIT 1
    `;

    if (!rows.length) {
      await db`
        INSERT INTO login_attempts(attempt_key, attempt_count, window_started_at)
        VALUES (${attemptKey}, 1, now())
        ON CONFLICT(attempt_key) DO UPDATE SET
          attempt_count = CASE
            WHEN login_attempts.window_started_at < now() - interval '15 minutes' THEN 1
            ELSE login_attempts.attempt_count + 1
          END,
          window_started_at = CASE
            WHEN login_attempts.window_started_at < now() - interval '15 minutes' THEN now()
            ELSE login_attempts.window_started_at
          END,
          blocked_until = CASE
            WHEN (CASE
              WHEN login_attempts.window_started_at < now() - interval '15 minutes' THEN 1
              ELSE login_attempts.attempt_count + 1
            END) >= 8 THEN now() + interval '15 minutes'
            ELSE NULL
          END,
          updated_at = now()
      `;
      return NextResponse.json(
        { error: "La cuenta administrativa 01180069 no está activa. Revisa el registro del administrador en la base de datos." },
        { status: 401 },
      );
    }

    await db`DELETE FROM login_attempts WHERE attempt_key = ${attemptKey}`;

    const admin = rows[0] as {
      id: string;
      employee_number: string;
      full_name: string;
    };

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
    return serverError(error);
  }
}
