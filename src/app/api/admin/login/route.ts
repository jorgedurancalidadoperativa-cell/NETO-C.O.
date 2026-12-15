import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { authenticateAdminByNumber, isBlockedUntil } from "@/lib/admin-access";
import { getDb } from "@/lib/db";
import { createSession } from "@/lib/session";
import { badRequest, serverError } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return badRequest("Ingresa tu número de empleado.");
    }

    const db = getDb();
    const ip = (request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown")
      .split(",")[0]
      .trim();
    const attemptKey = `admin:${createHash("sha256").update(ip).digest("hex")}`;

    const decision = await authenticateAdminByNumber(body.employeeNumber, {
      isRateLimited: async () => {
        const rows = await db`
          SELECT blocked_until
          FROM login_attempts
          WHERE attempt_key = ${attemptKey}
          LIMIT 1
        `;
        return isBlockedUntil(rows[0]?.blocked_until);
      },
      findActiveAdmin: async (employeeNumber) => {
        const rows = await db`
          SELECT id, employee_number, full_name
          FROM app_admins
          WHERE employee_number = ${employeeNumber}
            AND status = 'active'
          LIMIT 1
        `;
        return (rows[0] as { id: string; employee_number: string; full_name: string } | undefined) ?? null;
      },
      recordFailedAttempt: async () => {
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
      },
      clearFailedAttempts: async () => {
        await db`DELETE FROM login_attempts WHERE attempt_key = ${attemptKey}`;
      },
    });

    if (decision.status === "invalid-number") {
      return badRequest("Ingresa un número de empleado válido.");
    }
    if (decision.status === "rate-limited") {
      return NextResponse.json(
        { error: "Demasiados intentos. Espera 15 minutos y vuelve a intentar." },
        { status: 429 },
      );
    }
    if (decision.status === "not-authorized") {
      return NextResponse.json(
        { error: "Número no autorizado para administración." },
        { status: 401 },
      );
    }

    await createSession({
      sub: decision.admin.id,
      role: "admin",
      name: decision.admin.full_name,
      employeeNumber: decision.admin.employee_number,
    });

    return NextResponse.json({
      ok: true,
      admin: {
        name: decision.admin.full_name,
        employeeNumber: decision.admin.employee_number,
      },
    });
  } catch (error) {
    return serverError(error);
  }
}
