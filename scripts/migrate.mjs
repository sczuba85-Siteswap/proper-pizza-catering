// Applies database migrations, then loads the starter menu (safe to run on every deploy).
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";
import { execSync } from "node:child_process";

const url = process.env.DATABASE_URL;
if (!url) { console.log("DATABASE_URL not set: skipping migrations"); process.exit(0); }
const conn = await mysql.createConnection({ uri: url, multipleStatements: true });
await migrate(drizzle(conn), { migrationsFolder: "./drizzle" });
await conn.end();
console.log("Database migrations applied.");
execSync("npx tsx scripts/seed.ts", { stdio: "inherit" });
