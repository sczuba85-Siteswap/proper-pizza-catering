import { redirect } from "next/navigation";
import { getSettings, onlineOrderingOpen } from "@/lib/settings";

export default async function OrderPage({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  const { event } = await searchParams;
  const st = await getSettings();
  const open = onlineOrderingOpen(st);
  const ev = event && /^[a-z]{2,20}$/.test(event) ? event : "";
  redirect(open ? `/menu${ev ? `?event=${ev}` : ""}` : `/quote${ev ? `?event=${ev}` : ""}`);
}
