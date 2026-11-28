import { NextResponse } from "next/server";
import { getAvailability } from "@/lib/slots";

export async function GET(req: Request) {
  const date = new URL(req.url).searchParams.get("date") ?? "";
  const a = await getAvailability(date);
  return NextResponse.json({
    ok: a.date.ok, reason: a.date.ok ? null : a.date.reason,
    slots: a.slots.map((s) => ({ id: s.id, label: s.label, available: s.available, reason: s.reason, remaining: s.remaining })),
  }, { headers: { "Cache-Control": "no-store" } });
}
