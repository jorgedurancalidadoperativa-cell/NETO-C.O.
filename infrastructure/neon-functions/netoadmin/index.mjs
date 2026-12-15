import { neon } from "@neondatabase/serverless";
import { createHash, createPrivateKey, sign } from "node:crypto";

const ADMIN_EMPLOYEE_NUMBER = "01180069";
const ED25519_PKCS8_PREFIX = Buffer.from(
  "302e020100300506032b657004220420",
  "hex",
);

function base64url(value) {
  return Buffer.from(value).toString("base64url");
}

function getSigningKey(databaseUrl) {
  const parsed = new URL(databaseUrl);
  const seed = createHash("sha256")
    .update(parsed.username)
    .update(":")
    .update(decodeURIComponent(parsed.password))
    .update("|NETO-CO/admin-session-signing/v1")
    .digest();

  return createPrivateKey({
    key: Buffer.concat([ED25519_PKCS8_PREFIX, seed]),
    format: "der",
    type: "pkcs8",
  });
}

function createAdminToken(admin, databaseUrl) {
  const header = base64url(JSON.stringify({ alg: "EdDSA", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const payload = base64url(JSON.stringify({
    sub: String(admin.id),
    role: "admin",
    name: String(admin.full_name),
    employeeNumber: String(admin.employee_number),
    iss: "netoco-admin-auth",
    aud: "netoco-app",
    iat: now,
    exp: now + 60 * 60 * 12,
  }));
  const signingInput = `${header}.${payload}`;
  const signature = sign(
    null,
    Buffer.from(signingInput),
    getSigningKey(databaseUrl),
  ).toString("base64url");

  return `${signingInput}.${signature}`;
}

const handler = {
  async fetch(request) {
    const reply = (body, status = 200) => new Response(JSON.stringify(body), {
      status,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    });

    try {
      const databaseUrl = process.env.DATABASE_URL;
      if (!databaseUrl) {
        return reply({ ok: false, error: "Database unavailable." }, 503);
      }

      const sql = neon(databaseUrl);

      // Safe readiness probe. It reports only whether the configured admin row
      // is active; it never returns database credentials or user data.
      if (request.method === "GET" && new URL(request.url).pathname.endsWith("/health")) {
        const rows = await sql.query(
          "SELECT EXISTS (SELECT 1 FROM public.app_admins WHERE employee_number = $1 AND status = 'active') AS admin_active",
          [ADMIN_EMPLOYEE_NUMBER],
        );
        return reply({ ok: Boolean(rows[0]?.admin_active) });
      }

      if (request.method !== "POST") {
        return reply({ error: "Method not allowed." }, 405);
      }

      const body = await request.json().catch(() => null);
      const employeeNumber = String(body?.employeeNumber ?? "")
        .trim()
        .replace(/\s+/g, "");

      if (!/^\d{5,32}$/.test(employeeNumber)) {
        return reply({ error: "Ingresa un número de empleado válido." }, 400);
      }
      if (employeeNumber !== ADMIN_EMPLOYEE_NUMBER) {
        return reply({ error: "Número no autorizado para administración." }, 401);
      }

      const rows = await sql.query(
        "SELECT id, employee_number, full_name FROM public.app_admins WHERE employee_number = $1 AND status = 'active' LIMIT 1",
        [ADMIN_EMPLOYEE_NUMBER],
      );
      if (!rows.length) {
        return reply({ error: "La cuenta administrativa no está activa." }, 401);
      }

      const admin = rows[0];
      return reply({
        ok: true,
        token: createAdminToken(admin, databaseUrl),
        admin: {
          name: String(admin.full_name),
          employeeNumber: String(admin.employee_number),
        },
      });
    } catch (error) {
      console.error("[NETO C.O. admin auth]", error);
      return reply({ error: "No se pudo validar el acceso administrativo." }, 500);
    }
  },
};

export default handler;
