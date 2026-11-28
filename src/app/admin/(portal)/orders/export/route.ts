import { and, desc, eq, gte, lte, inArray } from "drizzle-orm";
import { db, s } from "@/db";
import { ORDER_STATUSES, type OrderStatus } from "@/db/schema";
import { getCurrentUser, audit } from "@/lib/auth";
import { can } from "@/lib/permissions";

const csv = (v: unknown) => {
  const t = v === null || v === undefined ? "" : String(v);
  const safe = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t; // stop spreadsheet formula injection
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.mustChangePassword || !can(user.role, user.extraPermissions, "orders.export")) return new Response("Forbidden", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const conds = [eq(s.orders.isDemo, user.trainingMode)];
  const st = sp.get("status");
  if (st && (ORDER_STATUSES as readonly string[]).includes(st)) conds.push(eq(s.orders.status, st as OrderStatus));
  const from = sp.get("from"), to = sp.get("to");
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) conds.push(gte(s.orders.deliveryDate, from));
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) conds.push(lte(s.orders.deliveryDate, to));
  const id = sp.get("id");
  if (id) conds.push(eq(s.orders.id, id));

  const rows = await db.select({ o: s.orders, c: s.customers }).from(s.orders).innerJoin(s.customers, eq(s.orders.customerId, s.customers.id)).where(and(...conds)).orderBy(desc(s.orders.deliveryStart)).limit(5000);
  const items = rows.length ? await db.select().from(s.orderItems).where(inArray(s.orderItems.orderId, rows.map((r) => r.o.id))) : [];
  const header = ["Reference", "Status", "Payment", "Delivery date", "Slot", "Customer", "Organisation", "Email", "Phone", "Address", "Postcode", "Event", "Guests", "Items", "Dietary", "Delivery instructions", "Subtotal", "Delivery", "Discount", "Total", "Placed"];
  const lines = rows.map(({ o, c }) => [
    o.reference, o.status, o.paymentStatus, o.deliveryDate, o.slotLabel, c.name, c.organisation, c.email, c.phone,
    [o.addressLine1, o.addressLine2, o.town].filter(Boolean).join(", "), o.postcode, o.eventType, o.guests,
    items.filter((i) => i.orderId === o.id).map((i) => `${i.quantity} x ${i.name}${i.optionName ? ` (${i.optionName})` : ""}`).join("; "),
    o.dietaryNotes, o.deliveryInstructions, (o.subtotalPence / 100).toFixed(2), (o.deliveryFeePence / 100).toFixed(2), (o.discountPence / 100).toFixed(2), (o.totalPence / 100).toFixed(2), o.createdAt.toISOString(),
  ].map(csv).join(","));
  await audit(user.id, "orders.export", "order", id, { count: rows.length }, user.trainingMode);
  return new Response([header.join(","), ...lines].join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="catering-orders${id ? "-" + rows[0]?.o.reference : ""}.csv"`, "Cache-Control": "no-store" },
  });
}
