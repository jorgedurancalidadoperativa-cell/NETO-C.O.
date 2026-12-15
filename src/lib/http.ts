import { NextResponse } from "next/server";

export function unauthorized(message = "No autorizado.") {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function serverError(error: unknown) {
  console.error("NETO C.O. API error:", error);
  return NextResponse.json({ error: "Ocurrió un error interno. Intenta nuevamente." }, { status: 500 });
}

export function cleanText(value: unknown, max = 200) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
