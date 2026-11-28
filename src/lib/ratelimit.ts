import { eq, sql } from "drizzle-orm";
import { db, s } from "@/db";

/** Fixed-window limiter stored in the DB (works across app restarts and multiple workers). */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const now = new Date();
  const end = new Date(now.getTime() + windowSeconds * 1000);
  await db.execute(sql`INSERT INTO rate_limits (\`key\`, count, window_end) VALUES (${key}, 1, ${end})
    ON DUPLICATE KEY UPDATE count = IF(window_end < ${now}, 1, count + 1), window_end = IF(window_end < ${now}, ${end}, window_end)`);
  const [row] = await db.select().from(s.rateLimits).where(eq(s.rateLimits.key, key));
  return (row?.count ?? 0) <= limit;
}
