import { NextRequest, NextResponse } from "next/server";
import { badRequest } from "@/lib/http";

export const runtime = "nodejs";

const ADMIN_EMPLOYEE_NUMBER = "01180069";
const ADMIN_AUTH_FUNCTION_URL = "https://br-late-sound-beeod0zx-netoadmin.compute.c-9.us-east-2.aws.neon.tech/";
const SESSION_COOKIE = "netoco_session";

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
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    stage = "neon_auth_function";
    const upstream = await fetch(ADMIN_AUTH_FUNCTION_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeNumber }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const result = await upstream.json().catch(() => null);

    if (!upstream.ok) {
      return NextResponse.json(
        { error: result?.error || "Neon no pudo validar la cuenta administrativa." },
        { status: upstream.status, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (
      !result?.ok ||
      typeof result.token !== "string" ||
      result.admin?.employeeNumber !== ADMIN_EMPLOYEE_NUMBER
    ) {
      throw new Error("La función de autenticación devolvió una respuesta incompleta.");
    }

    const response = NextResponse.json({ ok: true, admin: result.admin });
    response.cookies.set(SESSION_COOKIE, result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return response;
  } catch (error) {
    console.error(`[NETO C.O. admin login:${stage}]`, error);
    return NextResponse.json(
      {
        error: "No se pudo completar el inicio de sesión administrativo.",
        code: `ADMIN_LOGIN_${stage.toUpperCase()}`,
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
