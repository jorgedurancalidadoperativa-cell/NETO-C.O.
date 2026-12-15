import { NextResponse } from "next/server";
import { readSession } from "@/lib/session";

export const runtime = "nodejs";

const ADMIN_EMPLOYEE_NUMBER = "01180069";

export async function GET() {
  const session = await readSession();
  const authenticated = session?.role === "admin"
    && session.employeeNumber === ADMIN_EMPLOYEE_NUMBER;

  return NextResponse.json({
    hasAdmin: true,
    authenticated: Boolean(authenticated),
    admin: authenticated
      ? { name: session.name, employeeNumber: session.employeeNumber }
      : null,
  }, { headers: { "Cache-Control": "no-store" } });
}
