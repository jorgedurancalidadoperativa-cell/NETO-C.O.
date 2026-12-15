import { neon } from "@neondatabase/serverless";

type NeonDB = ReturnType<typeof neon>;
let cached: NeonDB | null = null;

export function getDb(): NeonDB {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL no está configurada.");
  if (!cached) cached = neon(connectionString);
  return cached;
}
