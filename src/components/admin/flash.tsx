"use client";
import { useSearchParams } from "next/navigation";
export function Flash() {
  const sp = useSearchParams();
  const ok = sp.get("ok"), err = sp.get("err");
  if (!ok && !err) return null;
  return <p role={err ? "alert" : "status"} className={`mb-5 rounded-sm px-4 py-3 text-sm font-medium ${err ? "bg-pomodoro/10 text-pomodoro" : "bg-basilico-soft text-basilico"}`}>{err ?? ok}</p>;
}
