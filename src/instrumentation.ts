// Runs once when the server starts: applies any new database migrations and loads the
// starter (unpublished) menu if it isn't there yet. Safe to run on every start.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) return;
  try {
    const { runMigrations } = await import("./db/migrate-runtime");
    const n = await runMigrations();
    const { seedBaseData } = await import("./db/seed");
    await seedBaseData();
    const { runPatches } = await import("./db/patches");
    const patched = await runPatches();
    if (patched) console.log(`[startup] applied ${patched} content update(s)`);
    console.log(`[startup] database ready (${n} new migration${n === 1 ? "" : "s"} applied)`);
  } catch (e) {
    console.error("[startup] database migration failed", e);
  }
}
