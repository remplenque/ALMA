// Base de datos de las cuentas: Postgres (Neon) por HTTP, sirve igual en Vercel y en Cloudflare.
// Las pruebas y el modo desarrollo entregan la suya en env.ALMA_DB, con la misma forma: query(sql, valores) → filas.
import { neon } from "@neondatabase/serverless";

let cached = null;

export function getDb(env) {
  if (env.ALMA_DB) return env.ALMA_DB;
  if (!env.DATABASE_URL) return null;
  if (cached?.url !== env.DATABASE_URL) {
    const sql = neon(env.DATABASE_URL);
    cached = { url: env.DATABASE_URL, db: { query: (text, values = []) => sql.query(text, values) } };
  }
  return cached.db;
}
