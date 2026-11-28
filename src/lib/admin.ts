import "server-only";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ForbiddenError, requirePermission, type AdminUser } from "./auth";
import type { Permission } from "./permissions";

/**
 * Wraps an admin server action: enforces the permission on the server, runs the
 * work, then redirects back with a success or error message in the URL.
 */
export async function adminAction(
  permission: Permission,
  back: string,
  fn: (user: AdminUser) => Promise<string | void | { message: string; redirectTo: string }>,
): Promise<never> {
  let msg: string;
  let ok = true;
  try {
    const user = await requirePermission(permission);
    const r = await fn(user);
    if (r && typeof r === "object") { back = r.redirectTo; msg = r.message; }
    else msg = r || "Saved.";
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
    ok = false;
    msg = e instanceof ForbiddenError ? "You don't have permission to do that. Ask the owner." : e instanceof Error ? e.message : "Something went wrong.";
    if (!(e instanceof ForbiddenError) && !(e instanceof Error && e.message.length < 200)) console.error(e);
  }
  revalidatePath(back.split("?")[0]);
  const sep = back.includes("?") ? "&" : "?";
  redirect(`${back}${sep}${ok ? "ok" : "err"}=${encodeURIComponent(msg)}`);
}

export const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const optStr = (fd: FormData, k: string) => str(fd, k) || null;
export const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
export function int(fd: FormData, k: string, opts: { min?: number; max?: number; optional?: boolean } = {}): number | null {
  const v = str(fd, k);
  if (v === "") { if (opts.optional) return null; throw new Error(`${k} is required`); }
  if (!/^-?\d+$/.test(v)) throw new Error(`${k} must be a whole number`);
  const n = parseInt(v, 10);
  if (opts.min !== undefined && n < opts.min) throw new Error(`${k} must be at least ${opts.min}`);
  if (opts.max !== undefined && n > opts.max) throw new Error(`${k} must be at most ${opts.max}`);
  return n;
}
