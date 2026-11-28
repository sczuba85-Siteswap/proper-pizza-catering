"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { login } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";

export async function loginAction(_: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  const ip = ((await headers()).get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (!(await rateLimit(`login:${ip}`, 20, 900))) return { error: "Too many attempts. Wait 15 minutes and try again." };
  const res = await login(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""));
  if (!res.ok) return { error: res.error };
  redirect(res.mustChangePassword ? "/admin/account?first=1" : "/admin");
}
