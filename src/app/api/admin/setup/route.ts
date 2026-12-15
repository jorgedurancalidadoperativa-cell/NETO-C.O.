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
    const setupKey = String(body.setupKey ?? "");
    const employeeNumber = String(body.employeeNumber ?? "").trim().replace(/\s+/g, "");
    const fullName = String(body.fullName ?? "").trim().slice(0, 180);
    const email = String(body.email ?? "").trim().toLowerCase() || null;
    const password = body.password;
    const configuredKey = process.env.ADMIN_SETUP_KEY;

    if (!configuredKey || setupKey !== configuredKey) {
      return NextResponse.json({ error: "Clave de configuración incorrecta." }, { status: 403 });
    }
    if (!/^\d{5,32}$/.test(employeeNumber) || !fullName || typeof password !== "string" || password.length < 12) {
      return badRequest("Ingresa un número de empleado válido, nombre completo y contraseña de al menos 12 caracteres.");
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return badRequest("El correo electrónico no tiene un formato válido.");
    }

    const pendingRows = await db`
      SELECT id, employee_number FROM app_admins
      WHERE setup_pending = true AND status = 'active'
      ORDER BY created_at ASC LIMIT 2
    `;
    const readyRows = await db`
      SELECT id FROM app_admins
      WHERE setup_pending = false AND status = 'active' LIMIT 1
    `;
    if (pendingRows.length > 0) {
      if (pendingRows.length !== 1 || String(pendingRows[0].employee_number) !== employeeNumber) {
        return NextResponse.json({ error: "Hay una cuenta administrativa pendiente con otro número. Contacta a Calidad Operativa." }, { status: 409 });
      }
    } else if (readyRows.length > 0) {
      return NextResponse.json({ error: "El administrador inicial ya fue configurado. Usa el inicio de sesión." }, { status: 409 });
    }

    const hash = await bcrypt.hash(password, 12);
    const rows = pendingRows.length
      ? await db`
          UPDATE app_admins
          SET full_name = ${fullName}, email = ${email}, password_hash = ${hash}, setup_pending = false, updated_at = now()
          WHERE id = ${pendingRows[0].id}::uuid AND employee_number = ${employeeNumber} AND setup_pending = true
          RETURNING id, employee_number, email, full_name
        `
      : await db`
          INSERT INTO app_admins(employee_number, email, full_name, password_hash, setup_pending)
          VALUES (${employeeNumber}, ${email}, ${fullName}, ${hash}, false)
          RETURNING id, employee_number, email, full_name
        `;
    if (!rows.length) throw new Error("No fue posible activar la cuenta administrativa.");
    const admin = rows[0] as { id: string; employee_number: string; email: string | null; full_name: string };
    await createSession({ sub: admin.id, role: "admin", name: admin.full_name, employeeNumber: admin.employee_number, email: admin.email ?? undefined });
    return NextResponse.json({ ok: true, admin: { name: admin.full_name, employeeNumber: admin.employee_number, email: admin.email } });
  } catch (error) {
    return serverError(error);
  }
}
