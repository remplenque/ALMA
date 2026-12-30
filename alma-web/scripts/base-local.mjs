// Base de datos de mentira (Postgres en memoria) para desarrollar y probar sin tocar la de verdad.
// Se borra al cerrar. Estas claves solo existen aquí.
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { createAccount } from "../api/_accounts.js";

export const LOCAL_ACCOUNTS = [
  { id: "admin", kind: "admin", email: "admin@local.test", storeName: "Equipo Alma", owner: "Admin", password: "admin-local" },
  { id: "demo", kind: "demo", email: "demo@local.test", storeName: "Almacén Don Mario", owner: "Mario", password: "demo-local" },
];

export async function localDb() {
  const pg = new PGlite();
  await pg.exec(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  const db = { query: async (text, values = []) => (await pg.query(text, values)).rows };
  for (const account of LOCAL_ACCOUNTS) await createAccount(db, account);
  return db;
}
