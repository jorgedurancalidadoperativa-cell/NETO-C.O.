import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { badRequest, serverError, unauthorized } from "@/lib/http";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const employee = await requireRole("employee");
  if (!employee) return unauthorized();
  try {
    const db = getDb();
    const q = (request.nextUrl.searchParams.get("q") || "").trim();
    if (!q) return badRequest("Escribe qué documento necesitas.");
    const rows = await db`
      SELECT id, title, description, category, tags, file_name, mime_type, file_size, version
      FROM documents
      WHERE status = 'active' AND is_current = true AND (
        search_vector @@ websearch_to_tsquery('spanish', ${q})
        OR title ILIKE ${`%${q}%`}
        OR coalesce(description,'') ILIKE ${`%${q}%`}
        OR array_to_string(tags, ' ') ILIKE ${`%${q}%`}
      )
      ORDER BY ts_rank(search_vector, websearch_to_tsquery('spanish', ${q})) DESC, updated_at DESC
      LIMIT 8
    `;
    return NextResponse.json({ documents: rows });
  } catch (error) { return serverError(error); }
}
