import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { badRequest, serverError, unauthorized } from "@/lib/http";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const admin = await requireRole("admin");
  if (!admin) return unauthorized();
  try {
    const db = getDb();
    const body = await request.json();
    const title = String(body.title ?? "").trim();
    const category = String(body.category ?? "").trim();
    const storageKey = String(body.storageKey ?? "").trim();
    const fileName = String(body.fileName ?? "").trim();
    const mimeType = String(body.mimeType ?? "").trim();
    const fileSize = Number(body.fileSize ?? 0);
    const tags = Array.isArray(body.tags) ? body.tags.map((x: unknown) => String(x).trim()).filter(Boolean).slice(0,30) : [];
    if (!title || !category || !storageKey.startsWith("documentos/") || !fileName || !mimeType || !fileSize) return badRequest("Faltan datos para registrar el documento.");

    const previous = await db`SELECT document_group_id, version FROM documents WHERE title = ${title} AND category = ${category} AND is_current = true LIMIT 1`;
    const groupId = previous.length ? String(previous[0].document_group_id) : randomUUID();
    const version = previous.length ? Number(previous[0].version) + 1 : 1;
    if (previous.length) await db`UPDATE documents SET is_current = false, updated_at = now() WHERE document_group_id = ${groupId} AND is_current = true`;
    const rows = await db`
      INSERT INTO documents(document_group_id, title, description, category, tags, file_name, storage_key, mime_type, file_size, version, uploaded_by)
      VALUES (${groupId}::uuid, ${title}, ${String(body.description ?? "").slice(0,2000)}, ${category}, ${tags}, ${fileName}, ${storageKey}, ${mimeType}, ${fileSize}, ${version}, ${admin.sub}::uuid)
      RETURNING id, title, category, version, created_at
    `;
    return NextResponse.json({ ok: true, document: rows[0] });
  } catch (error) { return serverError(error); }
}
