import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { createDownloadUrl } from "@/lib/storage";
import { serverError, unauthorized } from "@/lib/http";
export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const employee = await requireRole("employee");
  if (!employee) return unauthorized();
  try {
    const db = getDb();
    const { id } = await params;
    const rows = await db`SELECT storage_key, file_name FROM documents WHERE id = ${id}::uuid AND status = 'active' AND is_current = true LIMIT 1`;
    if (!rows.length) return NextResponse.json({ error: "Documento no disponible." }, { status: 404 });
    const url = await createDownloadUrl(String(rows[0].storage_key));
    return NextResponse.json({ url, fileName: rows[0].file_name });
  } catch (error) { return serverError(error); }
}
