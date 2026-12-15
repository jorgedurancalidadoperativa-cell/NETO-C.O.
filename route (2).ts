import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireRole } from "@/lib/session";
import { createUploadUrl } from "@/lib/storage";
import { badRequest, serverError, unauthorized } from "@/lib/http";
export const runtime = "nodejs";

const allowed = new Set(["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "image/jpeg", "image/png", "image/webp", "text/plain"]);
export async function POST(request: NextRequest) {
  const admin = await requireRole("admin");
  if (!admin) return unauthorized();
  try {
    const { fileName, contentType, size } = await request.json();
    if (!fileName || typeof fileName !== "string" || !allowed.has(String(contentType))) return badRequest("Tipo de archivo no permitido. Usa PDF, Word, Excel, PowerPoint, imagen o TXT.");
    if (!Number.isFinite(Number(size)) || Number(size) <= 0 || Number(size) > 25 * 1024 * 1024) return badRequest("El archivo debe pesar máximo 25 MB.");
    const safeName = fileName.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g, "-").slice(-120);
    const key = `documentos/${randomUUID()}/${safeName}`;
    const uploadUrl = await createUploadUrl(key, String(contentType));
    return NextResponse.json({ uploadUrl, storageKey: key, expiresIn: 600 });
  } catch (error) { return serverError(error); }
}
