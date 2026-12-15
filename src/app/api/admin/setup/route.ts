import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST() {
  return NextResponse.json(
    {
      error: "El alta por correo y contraseña fue deshabilitada. El administrador ingresa únicamente con su número autorizado en /admin.",
    },
    { status: 410 },
  );
}
