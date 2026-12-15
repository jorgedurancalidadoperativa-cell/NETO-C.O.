import { createHmac } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export type AppSession = {
  sub: string;
  role: "employee" | "admin";
  name: string;
  employeeNumber?: string;
  email?: string;
};

const COOKIE_NAME = "netoco_session";

function key() {
  const configuredSecret = process.env.SESSION_SECRET?.trim();
  if (configuredSecret && configuredSecret.length >= 32) {
    return new TextEncoder().encode(configuredSecret);
  }

  // Backward-compatible fallback for deployments where SESSION_SECRET was not
  // configured. DATABASE_URL is already a server-only high-entropy credential;
  // derive a stable, purpose-specific signing key without exposing it to clients.
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl || databaseUrl.length < 32) {
    throw new Error("Configura SESSION_SECRET (mínimo 32 caracteres) o verifica DATABASE_URL.");
  }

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
  store.set(COOKIE_NAME, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
}

export async function requireRole(role: AppSession["role"]) {
  const session = await readSession();
  if (!session || session.role !== role) return null;
  return session;
}
