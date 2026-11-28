"use server";
import { randomBytes } from "crypto";
import { eq } from "drizzle-orm";
import { db, s } from "@/db";
import { adminAction, bool, str } from "@/lib/admin";
import { audit, hashPassword, requirePermission } from "@/lib/auth";
import { GRANTABLE_TO_OPERATOR } from "@/lib/permissions";

export type TempPwState = { error?: string; email?: string; password?: string };
const temp = () => randomBytes(12).toString("base64url");

export async function createUser(_: TempPwState, fd: FormData): Promise<TempPwState> {
  const u = await requirePermission("users.manage");
  const email = str(fd, "email").toLowerCase(), name = str(fd, "name").slice(0, 120);
  const role = str(fd, "role") === "OWNER" ? "OWNER" : "OPERATOR";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) return { error: "Enter a name and a valid email." };
  const [dup] = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, email));
  if (dup) return { error: "Someone already uses that email." };
  const pw = temp();
  await db.insert(s.users).values({ email, name, role, passwordHash: await hashPassword(pw), mustChangePassword: true });
  await audit(u.id, "user.create", "user", email, { role });
  return { email, password: pw };
}

export async function resetPassword(_: TempPwState, fd: FormData): Promise<TempPwState> {
  const u = await requirePermission("users.manage");
  const id = str(fd, "id");
  const [t] = await db.select().from(s.users).where(eq(s.users.id, id));
  if (!t) return { error: "Account not found." };
  const pw = temp();
  await db.update(s.users).set({ passwordHash: await hashPassword(pw), mustChangePassword: true, failedLogins: 0, lockedUntil: null }).where(eq(s.users.id, id));
  await db.delete(s.sessions).where(eq(s.sessions.userId, id));
  await audit(u.id, "user.reset_password", "user", id, null);
  return { email: t.email, password: pw };
}

export async function updateUser(fd: FormData) {
  await adminAction("users.manage", "/admin/users", async (u) => {
    const id = str(fd, "id");
    const [t] = await db.select().from(s.users).where(eq(s.users.id, id));
    if (!t) throw new Error("Account not found.");
    const active = bool(fd, "active");
    if (t.id === u.id && !active) throw new Error("You can't deactivate your own account.");
    const extra = t.role === "OPERATOR" ? GRANTABLE_TO_OPERATOR.filter((p) => bool(fd, `perm_${p}`)) : [];
    await db.update(s.users).set({ active, extraPermissions: extra, name: str(fd, "name") || t.name }).where(eq(s.users.id, id));
    if (!active) await db.delete(s.sessions).where(eq(s.sessions.userId, id));
    await audit(u.id, "user.update", "user", id, { active, extra });
    return `${t.name}'s account saved.`;
  });
}
