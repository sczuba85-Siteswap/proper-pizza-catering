import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, s } from "@/db";
import { can, permissionsFor, type Permission } from "./permissions";
import type { Role } from "@/db/schema";

export const SESSION_COOKIE = "ppc_admin";
const SESSION_HOURS = 12;
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export type AdminUser = {
  id: string; email: string; name: string; role: Role;
  extraPermissions: string[] | null; mustChangePassword: boolean;
  sessionId: string; trainingMode: boolean; permissions: Set<Permission>;
};

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export async function hashPassword(pw: string) { return bcrypt.hash(pw, 12); }

export function validatePasswordStrength(pw: string): string | null {
  if (pw.length < 12) return "Password must be at least 12 characters.";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Use a mix of letters and numbers.";
  return null;
}

async function clientMeta() {
  const h = await headers();
  return {
    ip: (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim() || null,
    userAgent: h.get("user-agent")?.slice(0, 400) ?? null,
  };
}

export type LoginResult = { ok: true; mustChangePassword: boolean } | { ok: false; error: string };

export async function login(email: string, password: string): Promise<LoginResult> {
  const generic = "Email or password is incorrect.";
  const [user] = await db.select().from(s.users).where(eq(s.users.email, email.trim().toLowerCase()));
  const meta = await clientMeta();
  if (!user) {
    await bcrypt.compare(password, "$2a$12$CwTycUXWue0Thq9StjUM0uJ8.9yCW/7nKgKoyEvl6tPFxEfM5ZcUa"); // timing
    return { ok: false, error: generic };
  }
  if (!user.active) return { ok: false, error: "This account has been deactivated. Contact the owner." };
  if (user.lockedUntil && user.lockedUntil > new Date())
    return { ok: false, error: "Too many attempts. Try again in 15 minutes." };

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    const failed = user.failedLogins + 1;
    await db.update(s.users).set({
      failedLogins: failed >= MAX_FAILED ? 0 : failed,
      lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60000) : null,
    }).where(eq(s.users.id, user.id));
    await audit(user.id, "auth.login_failed", "user", user.id, { ip: meta.ip });
    return { ok: false, error: generic };
  }

  const token = randomBytes(32).toString("base64url");
  await db.insert(s.sessions).values({
    tokenHash: sha256(token), userId: user.id,
    expiresAt: new Date(Date.now() + SESSION_HOURS * 3600_000), ip: meta.ip, userAgent: meta.userAgent,
  });
  await db.update(s.users).set({ failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() }).where(eq(s.users.id, user.id));
  await db.delete(s.sessions).where(lt(s.sessions.expiresAt, new Date()));
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_HOURS * 3600,
  });
  await audit(user.id, "auth.login", "user", user.id, { ip: meta.ip });
  return { ok: true, mustChangePassword: user.mustChangePassword };
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(s.sessions).where(eq(s.sessions.tokenHash, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<AdminUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({ u: s.users, sess: s.sessions })
    .from(s.sessions)
    .innerJoin(s.users, eq(s.sessions.userId, s.users.id))
    .where(and(eq(s.sessions.tokenHash, sha256(token)), gt(s.sessions.expiresAt, new Date())));
  const row = rows[0];
  if (!row || !row.u.active) return null;
  const u = row.u;
  return {
    id: u.id, email: u.email, name: u.name, role: u.role, extraPermissions: u.extraPermissions ?? null,
    mustChangePassword: u.mustChangePassword, sessionId: row.sess.id, trainingMode: row.sess.trainingMode,
    permissions: permissionsFor(u.role, u.extraPermissions),
  };
}

/** Use at the top of every admin page and server action. Redirects if not signed in. */
export async function requireUser(opts: { allowPasswordChange?: boolean } = {}): Promise<AdminUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  if (user.mustChangePassword && !opts.allowPasswordChange) redirect("/admin/account?first=1");
  return user;
}

export class ForbiddenError extends Error {
  constructor(public permission: string) { super(`Forbidden: missing permission ${permission}`); }
}

/** Server-side permission enforcement. Throws (never just hides UI). */
export async function requirePermission(p: Permission): Promise<AdminUser> {
  const user = await requireUser();
  if (!can(user.role, user.extraPermissions, p)) {
    await audit(user.id, "auth.forbidden", "permission", p, null);
    redirect(`/admin/no-access?p=${encodeURIComponent(p)}`); // nothing is done; works for pages and actions

  }
  return user;
}

export async function setTrainingMode(sessionId: string, on: boolean) {
  await db.update(s.sessions).set({ trainingMode: on }).where(eq(s.sessions.id, sessionId));
}

export async function audit(userId: string | null, action: string, entity: string | null, entityId: string | null, details: unknown, isDemo = false) {
  try {
    const { ip } = await clientMeta().catch(() => ({ ip: null }));
    await db.insert(s.auditLogs).values({ userId, action, entity, entityId, details: details ?? null, ip, isDemo });
  } catch (e) {
    console.error("audit log failed", e);
  }
}
