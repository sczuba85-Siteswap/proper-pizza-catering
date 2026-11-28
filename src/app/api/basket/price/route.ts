import { NextResponse } from "next/server";
import { z } from "zod";
import { basketSchema, priceBasket } from "@/lib/pricing";
import { rateLimit } from "@/lib/ratelimit";

const body = z.object({
  basket: basketSchema,
  postcode: z.string().max(10).optional().nullable(),
  discountCode: z.string().max(40).optional().nullable(),
  guests: z.number().int().min(1).max(10000).optional().nullable(),
});

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (!(await rateLimit(`price:${ip}`, 240, 600))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ errors: parsed.error.issues.map((i) => i.message) }, { status: 400 });
  const q = await priceBasket(parsed.data.basket, { postcode: parsed.data.postcode, discountCode: parsed.data.discountCode, guests: parsed.data.guests });
  return NextResponse.json({
    lines: q.lines, subtotalPence: q.subtotalPence, deliveryFeePence: q.deliveryFeePence, discountPence: q.discountPence,
    totalPence: q.totalPence, zone: q.zone ? { name: q.zone.name } : null, discountCode: q.discountCode,
    errors: q.errors, warnings: q.warnings, requiresManualConfirmation: q.requiresManualConfirmation,
  });
}
