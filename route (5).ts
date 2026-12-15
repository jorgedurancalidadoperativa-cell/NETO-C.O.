import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { createSession } from "@/lib/session";
import { badRequest, serverError } from "@/lib/http";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const db = getDb();
    const { setupKey, email, fullName, password } = await request.json();
    const configuredKey = process.env.ADMIN_SETUP_KEY;
    if (!configuredKey || String(setupKey ?? "") !== configuredKey) return NextResponse.json({ error: "Clave de configuración incorrecta." }, { status: 403 });
    if (!email || !fullName || typeof password !== "string" || password.length < 12) return badRequest("Completa los datos. La contraseña debe tener al menos 12 caracteres.");
    const current = await db`SELECT count(*)::int AS count FROM app_admins`;
    if (Number(current[0]?.count ?? 0) > 0) return NextResponse.json({ error: "El administrador inicial ya fue creado. Usa el inicio de sesión." }, { status: 409 });
    const hash = await bcrypt.hash(password, 12);
    const rows = await db`
      INSERT INTO app_admins(email, full_name, password_hash)
      VALUES (${String(email).trim().toLowerCase()}, ${String(fullName).trim().slice(0,180)}, ${hash})
      RETURNING id, email, full_name
    `;
    const admin = rows[0] as { id: string; email: string; full_name: string };
    await createSession({ sub: admin.id, role: "admin", name: admin.full_name, email: admin.email });
    return NextResponse.json({ ok: true, admin: { name: admin.full_name, email: admin.email } });
  } catch (error) { return serverError(error); }
}
