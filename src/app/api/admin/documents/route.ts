import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { serverError, unauthorized } from "@/lib/http";
export const runtime = "nodejs";
export async function GET() {
  const admin = await requireRole("admin");
  if (!admin) return unauthorized();
  try {
    const db = getDb();
    const rows = await db`SELECT id, title, description, category, tags, file_name, mime_type, file_size, version, is_current, status, created_at FROM documents ORDER BY updated_at DESC LIMIT 1000`;
    return NextResponse.json({ documents: rows });
  } catch (error) { return serverError(error); }
}
