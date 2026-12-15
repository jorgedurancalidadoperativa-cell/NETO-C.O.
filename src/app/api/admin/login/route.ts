import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { createSession } from "@/lib/session";
import { badRequest, serverError } from "@/lib/http";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const db = getDb();
    const body = await request.json();
    const identifier = String(body.identifier ?? body.email ?? "").trim();
    const password = body.password;
    if (!identifier || typeof password !== "string") return badRequest("Ingresa tu número de empleado o correo y contraseña.");

    const normalizedIdentifier = /^\d+$/.test(identifier) ? identifier : identifier.toLowerCase();
    const isEmployeeNumber = /^\d+$/.test(normalizedIdentifier);
    const ip = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
    const attemptKey = `admin:${createHash("sha256").update(`${ip}|${normalizedIdentifier}`).digest("hex")}`;
    const attempt = await db`SELECT blocked_until FROM login_attempts WHERE attempt_key = ${attemptKey} LIMIT 1`;
    if (attempt.length && attempt[0].blocked_until && new Date(String(attempt[0].blocked_until)).getTime() > Date.now()) {
      return NextResponse.json({ error: "Demasiados intentos. Espera 15 minutos y vuelve a intentar." }, { status: 429 });
    }

    const rows = isEmployeeNumber
      ? await db`SELECT id, employee_number, email, full_name, password_hash FROM app_admins WHERE employee_number = ${normalizedIdentifier} AND status = 'active' AND setup_pending = false LIMIT 1`
      : await db`SELECT id, employee_number, email, full_name, password_hash FROM app_admins WHERE email = ${normalizedIdentifier} AND status = 'active' AND setup_pending = false LIMIT 1`;
    const valid = rows.length > 0 && await bcrypt.compare(password, String(rows[0].password_hash));
    if (!valid) {
      await db`
        INSERT INTO login_attempts(attempt_key, attempt_count, window_started_at)
        VALUES (${attemptKey}, 1, now())
        ON CONFLICT(attempt_key) DO UPDATE SET
          attempt_count = CASE WHEN login_attempts.window_started_at < now() - interval '15 minutes' THEN 1 ELSE login_attempts.attempt_count + 1 END,
          window_started_at = CASE WHEN login_attempts.window_started_at < now() - interval '15 minutes' THEN now() ELSE login_attempts.window_started_at END,
          blocked_until = CASE WHEN (CASE WHEN login_attempts.window_started_at < now() - interval '15 minutes' THEN 1 ELSE login_attempts.attempt_count + 1 END) >= 8 THEN now() + interval '15 minutes' ELSE NULL END,
          updated_at = now()
      `;
      return NextResponse.json({ error: "Credenciales incorrectas." }, { status: 401 });
    }

    await db`DELETE FROM login_attempts WHERE attempt_key = ${attemptKey}`;
    const admin = rows[0] as { id: string; employee_number: string | null; email: string | null; full_name: string };
    await createSession({ sub: admin.id, role: "admin", name: admin.full_name, employeeNumber: admin.employee_number ?? undefined, email: admin.email ?? undefined });
    return NextResponse.json({ ok: true, admin: { name: admin.full_name, employeeNumber: admin.employee_number, email: admin.email } });
  } catch (error) {
    return serverError(error);
  }
}
