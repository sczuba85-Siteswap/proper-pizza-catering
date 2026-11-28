/**
 * Create an administrator account. No credentials are stored in the code.
 *   npm run admin:create -- --email you@example.com --name "Your Name" --role OWNER
 * A one-time temporary password is printed ONCE. The user must change it at first login.
 */
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, pool, s } from "../src/db";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = arg("email")?.trim().toLowerCase();
  const name = arg("name")?.trim();
  const role = (arg("role") ?? "OPERATOR").toUpperCase();
  if (!email || !name || !["OWNER", "OPERATOR"].includes(role)) {
    console.error('Usage: npm run admin:create -- --email a@b.com --name "Full Name" --role OWNER|OPERATOR');
    process.exit(1);
  }
  const [existing] = await db.select().from(s.users).where(eq(s.users.email, email));
  if (existing) { console.error("An account with that email already exists."); process.exit(1); }
  const temp = randomBytes(12).toString("base64url");
  await db.insert(s.users).values({ email, name, role: role as "OWNER" | "OPERATOR", passwordHash: await bcrypt.hash(temp, 12), mustChangePassword: true });
  console.log(`\nCreated ${role} account for ${email}`);
  console.log(`Temporary password (shown once): ${temp}`);
  console.log("They must set a new password the first time they sign in.\n");
}
main().then(() => pool.end()).catch((e) => { console.error(e); pool.end(); process.exit(1); });
