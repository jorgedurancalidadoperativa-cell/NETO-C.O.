import { neon } from "@neondatabase/serverless";

// Vercel integrations and Neon projects can expose the same Postgres URL under
// different environment-variable names. Prefer the canonical pooled URL, then
// accept the common provider aliases without ever exposing a URL to the client.
const DATABASE_URL_KEYS = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "POSTGRES_PRISMA_URL",
  "NEON_DATABASE_URL",
  "NEON_POSTGRES_URL",
  "NEON_URL",
  "NETO_DATABASE_URL",
  "PGDATABASE_URL",
  "POSTGRES_CONNECTION_STRING",
  "POSTGRES_URL_NON_POOLING",
  "POSTGRES_PRISMA_URL_NON_POOLING",
  "DATABASE_URL_UNPOOLED",
] as const;

type NeonDB = ReturnType<typeof neon<false, false>>;
let cached: NeonDB | null = null;
let cachedUrl: string | null = null;

export function getDatabaseConnectionString(): string {
  for (const key of DATABASE_URL_KEYS) {
    const value = process.env[key]?.trim();
    if (!value) continue;

    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      throw new Error(`${key} no contiene una URL PostgreSQL válida.`);
    }

    if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
      throw new Error(`${key} debe usar el protocolo postgres:// o postgresql://.`);
    }

    return value;
  }

  throw new Error(
    `No hay conexión PostgreSQL configurada. Se revisaron: ${DATABASE_URL_KEYS.join(", ")}.`,
  );
}

export function getDb(): NeonDB {
  const connectionString = getDatabaseConnectionString();
  // Rebuild the client if the runtime configuration changes between invocations.
  if (!cached || cachedUrl !== connectionString) {
    cached = neon<false, false>(connectionString, {
      arrayMode: false,
      fullResults: false,
    });
    cachedUrl = connectionString;
  }
  return cached;
}
