import { createHmac } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getDatabaseConnectionString } from "@/lib/db";

export type AppSession = {
  sub: string;
  role: "employee" | "admin";
  name: string;
  employeeNumber?: string;
  email?: string;
};

const COOKIE_NAME = "netoco_session";
const SESSION_SECRET_KEYS = ["SESSION_SECRET", "AUTH_SECRET", "NEXTAUTH_SECRET", "JWT_SECRET"] as const;

function key() {
  for (const name of SESSION_SECRET_KEYS) {
    const value = process.env[name]?.trim();
    if (value && value.length >= 32) return new TextEncoder().encode(value);
  }

  // A stable signing key is derived from the server-only Postgres credential.
  // This avoids a second mandatory Vercel setting while preserving signed,
  // HttpOnly sessions. Rotating the database URL invalidates existing cookies.
  const databaseUrl = getDatabaseConnectionString();
  return createHmac("sha256", databaseUrl)
    .update("NETO-CO/session-signing-key/v1")
    .digest();
}

export async function createSession(payload: AppSession) {
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key());
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function readSession(): Promise<AppSession | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const verified = await jwtVerify(token, key());
    return verified.payload as unknown as AppSession;
  } catch {
    return null;
  }
}

export async function clearSession() {
  const store = await cookies();
  store.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function requireRole(role: AppSession["role"]) {
  const session = await readSession();
  if (!session || session.role !== role) return null;
  return session;
}
