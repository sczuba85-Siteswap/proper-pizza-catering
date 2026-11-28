import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { timingSafeEqual } from "crypto";
import { db, s } from "@/db";
import { audit, hashPassword, login, validatePasswordStrength } from "@/lib/auth";

export const metadata = { title: "First-time setup" };

/** Only works while there are NO admin accounts, and only with the SETUP_TOKEN set on the server. */
async function noUsersYet() {
  const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(s.users);
  return Number(n) === 0;
}
function tokenOk(t: string) {
  const want = process.env.SETUP_TOKEN ?? "";
  if (want.length < 24) return false;
  const a = Buffer.from(t), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function createOwner(fd: FormData) {
  "use server";
  const token = String(fd.get("token") ?? "");
  const back = (m: string) => redirect(`/admin/setup?token=${encodeURIComponent(token)}&err=${encodeURIComponent(m)}`);
  if (!(await noUsersYet())) redirect("/admin/login");
  if (!tokenOk(token)) back("This setup link isn't valid.");
  const name = String(fd.get("name") ?? "").trim(), email = String(fd.get("email") ?? "").trim().toLowerCase();
  const pw = String(fd.get("password") ?? ""), pw2 = String(fd.get("confirm") ?? "");
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) back("Enter your name and a valid email.");
  if (pw !== pw2) back("The passwords don't match.");
  const weak = validatePasswordStrength(pw); if (weak) back(weak);
  const id = crypto.randomUUID();
  await db.insert(s.users).values({ id, email, name, role: "OWNER", passwordHash: await hashPassword(pw), mustChangePassword: false });
  await audit(id, "setup.owner_created", "user", id, null);
  await login(email, pw);
  redirect("/admin?ok=" + encodeURIComponent("Welcome! Your owner account is ready. Work through the setup list below."));
}

export default async function Setup({ searchParams }: { searchParams: Promise<{ token?: string; err?: string }> }) {
  const sp = await searchParams;
  if (!(await noUsersYet())) redirect("/admin/login");
  if (!tokenOk(sp.token ?? "")) return <p className="p-10 text-center">This setup link isn&apos;t valid.</p>;
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="font-display text-3xl">Create the owner account</h1>
      <p className="mt-2 text-forno-soft">This page only works once. After this, the owner adds the operator from Admin accounts.</p>
      {sp.err && <p role="alert" className="mt-4 rounded-sm bg-pomodoro/10 p-3 text-sm font-medium text-pomodoro">{sp.err}</p>}
      <form action={createOwner} className="mt-6 space-y-4 rounded-sm bg-white p-6 shadow-sm">
        <input type="hidden" name="token" value={sp.token} />
        <div className="field"><label htmlFor="name">Your name</label><input id="name" name="name" className="input" required autoComplete="name" /></div>
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" required autoComplete="username" /></div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" minLength={12} className="input" required autoComplete="new-password" /><p className="hint">At least 12 characters, letters and numbers.</p></div>
        <div className="field"><label htmlFor="confirm">Type it again</label><input id="confirm" name="confirm" type="password" className="input" required autoComplete="new-password" /></div>
        <button className="btn btn-green w-full">Create owner account</button>
      </form>
    </div>
  );
}
