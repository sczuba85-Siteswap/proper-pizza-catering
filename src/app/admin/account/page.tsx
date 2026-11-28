import Link from "next/link";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { eq, ne, and } from "drizzle-orm";
import { db, s } from "@/db";
import { audit, hashPassword, requireUser, validatePasswordStrength } from "@/lib/auth";

export const metadata = { title: "Your account" };

async function changePassword(fd: FormData) {
  "use server";
  const user = await requireUser({ allowPasswordChange: true });
  const current = String(fd.get("current") ?? ""), next = String(fd.get("next") ?? ""), confirm = String(fd.get("confirm") ?? "");
  const [row] = await db.select().from(s.users).where(eq(s.users.id, user.id));
  const back = (m: string) => redirect(`/admin/account?err=${encodeURIComponent(m)}${user.mustChangePassword ? "&first=1" : ""}`);
  if (!(await bcrypt.compare(current, row.passwordHash))) back("Your current password is wrong.");
  if (next !== confirm) back("The new passwords don't match.");
  const weak = validatePasswordStrength(next); if (weak) back(weak);
  if (await bcrypt.compare(next, row.passwordHash)) back("Choose a password you haven't used here before.");
  await db.update(s.users).set({ passwordHash: await hashPassword(next), mustChangePassword: false }).where(eq(s.users.id, user.id));
  // Sign out every other device
  await db.delete(s.sessions).where(and(eq(s.sessions.userId, user.id), ne(s.sessions.id, user.sessionId)));
  await audit(user.id, "auth.password_changed", "user", user.id, null);
  redirect("/admin?ok=" + encodeURIComponent("Password changed."));
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ first?: string; err?: string }> }) {
  const user = await requireUser({ allowPasswordChange: true });
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      {!user.mustChangePassword && <Link href="/admin" className="text-sm underline">Back to dashboard</Link>}
      <h1 className="font-display mt-3 text-3xl">{user.mustChangePassword ? "Set your password" : "Change your password"}</h1>
      <p className="mt-2 text-forno-soft">Signed in as {user.name} ({user.email}).</p>
      {user.mustChangePassword && <p className="mt-4 rounded-sm bg-farina p-3 text-sm">You&apos;re using a temporary password. Choose your own to continue. Use at least 12 characters with letters and numbers.</p>}
      {sp.err && <p role="alert" className="mt-4 rounded-sm bg-pomodoro/10 p-3 text-sm font-medium text-pomodoro">{sp.err}</p>}
      <form action={changePassword} className="mt-6 space-y-4 rounded-sm bg-white p-6 shadow-sm">
        <div className="field"><label htmlFor="current">{user.mustChangePassword ? "Temporary password" : "Current password"}</label><input id="current" name="current" type="password" autoComplete="current-password" required className="input" /></div>
        <div className="field"><label htmlFor="next">New password</label><input id="next" name="next" type="password" autoComplete="new-password" minLength={12} required className="input" /></div>
        <div className="field"><label htmlFor="confirm">Type it again</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" required className="input" /></div>
        <button className="btn btn-green w-full">Save password</button>
      </form>
    </div>
  );
}
