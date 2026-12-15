import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST() {
  return NextResponse.json(
    { error: "La configuración con contraseña fue deshabilitada. El administrador ingresa únicamente con su número de empleado autorizado." },
    { status: 410 },
  );
}
