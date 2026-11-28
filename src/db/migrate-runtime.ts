import { sql } from "drizzle-orm";
import { db } from "./index";
import { MIGRATIONS } from "./migrations.generated";

/** Applies embedded migrations. Uses the same bookkeeping table as drizzle-kit, so both stay compatible. */
export async function runMigrations() {
  await db.execute(sql`CREATE TABLE IF NOT EXISTS \`__drizzle_migrations\` (id serial primary key, hash text not null, created_at bigint)`);
  const [rows] = (await db.execute(sql`SELECT created_at FROM \`__drizzle_migrations\` ORDER BY created_at DESC LIMIT 1`)) as unknown as [{ created_at: number | string }[]];
  const last = rows[0] ? Number(rows[0].created_at) : 0;
  let applied = 0;
  for (const m of MIGRATIONS) {
    if (m.when <= last) continue;
    for (const stmt of m.statements) await db.execute(sql.raw(stmt));
    await db.execute(sql`INSERT INTO \`__drizzle_migrations\` (hash, created_at) VALUES (${m.hash}, ${m.when})`);
    applied++;
  }
  return applied;
}
