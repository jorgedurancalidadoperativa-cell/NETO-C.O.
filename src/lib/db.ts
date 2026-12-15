import { neon } from "@neondatabase/serverless";

// Fix both Neon HTTP result generics: object rows, without the full-result
// metadata wrapper. This keeps every route's SQL result type consistent.
type NeonDB = ReturnType<typeof neon<false, false>>;
let cached: NeonDB | null = null;

export function getDb(): NeonDB {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL no está configurada.");
  if (!cached) {
    cached = neon<false, false>(connectionString, {
      arrayMode: false,
      fullResults: false,
    });
  }
  return cached;
}
