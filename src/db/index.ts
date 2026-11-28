import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

// The connection is created on first use, so the app can be built without a database.
const g = globalThis as unknown as { pool?: mysql.Pool; db?: MySql2Database<typeof schema> };

function getPool() {
  if (!g.pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    g.pool = mysql.createPool({ uri: url, connectionLimit: 10, timezone: "Z", dateStrings: ["DATE"] });
  }
  return g.pool;
}
function getDb() {
  if (!g.db) g.db = drizzle(getPool(), { schema, mode: "default" });
  return g.db;
}

export const db = new Proxy({} as MySql2Database<typeof schema>, {
  get(_t, prop) { const real = getDb() as unknown as Record<string | symbol, unknown>; const v = real[prop]; return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(real) : v; },
});
export const pool = new Proxy({} as mysql.Pool, {
  get(_t, prop) { const real = getPool() as unknown as Record<string | symbol, unknown>; const v = real[prop]; return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(real) : v; },
});
export type DB = MySql2Database<typeof schema>;
export * as s from "./schema";
