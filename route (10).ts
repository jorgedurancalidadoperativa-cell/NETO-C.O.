import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { badRequest, serverError, unauthorized } from "@/lib/http";
export const runtime = "nodejs";

/**
 * Returns the employee's most recent conversation, creating one when needed.
 * Each query result remains in its own constant so TypeScript never widens a
 * mutable variable into a union of unrelated Neon result shapes.
 */
async function getOrCreateConversationId(
  db: ReturnType<typeof getDb>,
  employeeId: string,
): Promise<string> {
  const existingRows = await db`
    SELECT id
    FROM conversations
    WHERE employee_id = ${employeeId}::uuid
    ORDER BY updated_at DESC
    LIMIT 1
  `;

  const existing = existingRows[0];
  if (existing?.id) return String(existing.id);

  const createdRows = await db`
    INSERT INTO conversations(employee_id)
    VALUES (${employeeId}::uuid)
    RETURNING id
  `;

  const created = createdRows[0];
  if (!created?.id) {
    throw new Error("No se pudo crear la conversación del colaborador.");
  }

  return String(created.id);
}

export async function GET() {
  const employee = await requireRole("employee");
  if (!employee) return unauthorized();
  try {
    const db = getDb();
    const conversationId = await getOrCreateConversationId(db, employee.sub);
    const rows = await db`
      SELECT m.id, m.sender_type, m.content, m.created_at,
        COALESCE(
          json_agg(json_build_object('id', d.id, 'title', d.title, 'category', d.category, 'file_name', d.file_name, 'mime_type', d.mime_type, 'file_size', d.file_size, 'version', d.version))
          FILTER (WHERE d.id IS NOT NULL), '[]'::json
        ) AS documents
      FROM messages m
      LEFT JOIN message_documents md ON md.message_id = m.id
      LEFT JOIN documents d ON d.id = md.document_id AND d.status = 'active' AND d.is_current = true
      WHERE m.conversation_id = ${conversationId}::uuid
      GROUP BY m.id
      ORDER BY m.created_at ASC LIMIT 100
    `;
    return NextResponse.json({ conversationId, messages: rows });
  } catch (error) { return serverError(error); }
}

export async function POST(request: NextRequest) {
  const employee = await requireRole("employee");
  if (!employee) return unauthorized();
  try {
    const db = getDb();
    const { message } = await request.json();
    const text = String(message ?? "").trim().slice(0,1500);
    if (!text) return badRequest("Escribe un mensaje.");
    const conversationId = await getOrCreateConversationId(db, employee.sub);
    await db`INSERT INTO messages(conversation_id, sender_type, content) VALUES (${conversationId}::uuid, 'employee', ${text})`;

    const documents = await db`
      SELECT d.id, d.title, d.description, d.category, d.tags, d.file_name, d.mime_type, d.file_size, d.version
      FROM documents d
      WHERE d.status = 'active' AND d.is_current = true AND (
        d.search_vector @@ websearch_to_tsquery('spanish', ${text})
        OR d.title ILIKE ${`%${text}%`}
        OR coalesce(d.description,'') ILIKE ${`%${text}%`}
        OR array_to_string(d.tags, ' ') ILIKE ${`%${text}%`}
        OR EXISTS (
          SELECT 1 FROM regexp_split_to_table(${text}, '\\s+') token
          WHERE length(token) > 2 AND (
            d.title ILIKE '%' || token || '%'
            OR coalesce(d.description,'') ILIKE '%' || token || '%'
            OR array_to_string(d.tags, ' ') ILIKE '%' || token || '%'
            OR d.category ILIKE '%' || token || '%'
          )
        )
      )
      ORDER BY ts_rank(d.search_vector, websearch_to_tsquery('spanish', ${text})) DESC, d.updated_at DESC
      LIMIT 5
    `;
    const reply = documents.length
      ? `Encontré ${documents.length === 1 ? "un documento" : `${documents.length} documentos`} que pueden ayudarte. Te comparto las versiones vigentes:`
      : "No encontré un documento que coincida con tu solicitud. No voy a inventar ni sustituir formatos. Puedes probar con otro nombre o palabra clave, o pedir apoyo a Calidad Operativa.";
    const assistantRows = await db`INSERT INTO messages(conversation_id, sender_type, content) VALUES (${conversationId}::uuid, 'demian', ${reply}) RETURNING id`;
    for (const document of documents) {
      await db`INSERT INTO message_documents(message_id, document_id) VALUES (${assistantRows[0].id}::uuid, ${document.id}::uuid) ON CONFLICT DO NOTHING`;
    }
    await db`UPDATE conversations SET updated_at = now() WHERE id = ${conversationId}::uuid`;
    return NextResponse.json({ conversationId, reply, documents });
  } catch (error) { return serverError(error); }
}
