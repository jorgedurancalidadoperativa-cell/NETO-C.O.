import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { badRequest, serverError, unauthorized } from "@/lib/http";
export const runtime = "nodejs";

export async function GET() {
  const admin = await requireRole("admin");
  if (!admin) return unauthorized();
  try {
    const db = getDb();
    const rows = await db`SELECT id, employee_number, full_name, region, store_or_area, position, status, created_at FROM employees ORDER BY full_name LIMIT 5000`;
    return NextResponse.json({ employees: rows });
  } catch (error) { return serverError(error); }
}

export async function POST(request: NextRequest) {
  const admin = await requireRole("admin");
  if (!admin) return unauthorized();
  try {
    const db = getDb();
    const body = await request.json();
    const list = Array.isArray(body.employees) ? body.employees : [body];
    if (!list.length || list.length > 5000) return badRequest("El archivo debe contener entre 1 y 5,000 colaboradores.");
    const normalized = list.map((item: Record<string, unknown>) => {
      const number = String(item.employeeNumber ?? item.employee_number ?? "").trim().replace(/\s+/g, "").slice(0,32);
      const fullName = String(item.fullName ?? item.full_name ?? "").trim().slice(0,180);
      const rawStatus = String(item.status ?? "").toLowerCase();
      const status = rawStatus === "active" || rawStatus === "inactive" ? rawStatus : null;
      return {
        employee_number: number,
        full_name: fullName,
        region: String(item.region ?? "").trim() || null,
        store_or_area: String(item.storeOrArea ?? item.store_or_area ?? "").trim() || null,
        position: String(item.position ?? "").trim() || null,
        status,
      };
    }).filter((item: { employee_number: string; full_name: string }) => item.employee_number && item.full_name);
    if (!normalized.length) return badRequest("No se encontraron filas válidas con número y nombre de empleado.");
    const adminNumberConflicts = await db`
      SELECT a.employee_number
      FROM app_admins AS a
      WHERE a.status = 'active'
        AND EXISTS (
          SELECT 1
          FROM jsonb_to_recordset(${JSON.stringify(normalized)}::jsonb) AS x(employee_number text)
          WHERE x.employee_number = a.employee_number
        )
      LIMIT 1
    `;
    if (adminNumberConflicts.length) {
      return badRequest("El número de empleado del administrador está reservado y no puede registrarse como colaborador.");
    }
    await db`
      INSERT INTO employees(employee_number, full_name, region, store_or_area, position, status)
      SELECT x.employee_number, x.full_name, x.region, x.store_or_area, x.position, COALESCE(x.status, (SELECT e.status FROM employees e WHERE e.employee_number = x.employee_number), 'active')
      FROM jsonb_to_recordset(${JSON.stringify(normalized)}::jsonb) AS x(
        employee_number text, full_name text, region text, store_or_area text, position text, status text
      )
      ON CONFLICT(employee_number) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        region = EXCLUDED.region,
        store_or_area = EXCLUDED.store_or_area,
        position = EXCLUDED.position,
        status = EXCLUDED.status,
        updated_at = now()
    `;
    const saved = normalized.length;
    return NextResponse.json({ ok: true, saved });
  } catch (error) { return serverError(error); }
}

export async function PATCH(request: NextRequest) {
  const admin = await requireRole("admin");
  if (!admin) return unauthorized();
  try {
    const db = getDb();
    const { id, status } = await request.json();
    if (!id || !["active", "inactive"].includes(String(status))) return badRequest("Datos de actualización no válidos.");
    const rows = await db`UPDATE employees SET status = ${status}, updated_at = now() WHERE id = ${id}::uuid RETURNING id, employee_number, full_name, status`;
    if (!rows.length) return NextResponse.json({ error: "No se encontró el colaborador." }, { status: 404 });
    return NextResponse.json({ ok: true, employee: rows[0] });
  } catch (error) { return serverError(error); }
}
