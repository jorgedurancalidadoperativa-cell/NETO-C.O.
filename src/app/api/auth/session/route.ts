import { NextResponse } from "next/server";
import { readSession } from "@/lib/session";

export const runtime = "nodejs";

export async function GET() {
  const session = await readSession();
  if (!session) return NextResponse.json({ authenticated: false });
  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.sub,
      role: session.role,
      name: session.name,
      employeeNumber: session.employeeNumber,
    },
  });
}
