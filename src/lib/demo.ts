import "server-only";
import { randomBytes } from "crypto";
import { eq } from "drizzle-orm";
import { db, s } from "@/db";
import type { OrderStatus, PaymentStatus } from "@/db/schema";
import { addDays, londonDateStr, londonToUtc } from "./time";

/**
 * Training data. Every record is flagged isDemo = true, so it:
 *  - only appears when a user is in training mode,
 *  - never counts towards real slot capacity or reports,
 *  - never sends emails (sendEmail skips demo) and can never be charged (createCheckoutSession refuses).
 * Prices here are invented sample figures for practice only.
 */
const SAMPLE: { name: string; org: string | null; event: string; guests: number; status: OrderStatus; pay: PaymentStatus; day: number; slot: [string, string]; manual?: boolean; items: [string, string | null, number, number][]; diet?: string }[] = [
  { name: "SAMPLE Sarah Office", org: "SAMPLE Accountants Ltd", event: "corporate", guests: 20, status: "PAYMENT_CONFIRMED", pay: "PAID", day: 1, slot: ["12:00", "13:00"], items: [["SAMPLE Margherita", '15.5"', 4, 1500], ["SAMPLE Proper", '15.5"', 3, 1800], ["SAMPLE Garlic Bread", null, 4, 500]], diet: "One vegetarian guest" },
  { name: "SAMPLE James Party", org: null, event: "birthday", guests: 15, status: "RECEIVED", pay: "UNPAID", day: 2, slot: ["17:00", "18:00"], items: [["SAMPLE Pepperoni Beast", '15.5"', 3, 1700], ["SAMPLE 4 Cheeses", '15.5"', 2, 1700]] },
  { name: "SAMPLE Head Teacher", org: "SAMPLE Primary School", event: "education", guests: 120, status: "AWAITING_CONFIRMATION", pay: "UNPAID", day: 6, slot: ["12:00", "13:00"], manual: true, items: [["SAMPLE Margherita", '15.5"', 20, 1500], ["SAMPLE Vegetarian", '15.5"', 10, 1600]], diet: "3 children with nut allergies. 10 vegetarian." },
  { name: "SAMPLE Imam Office", org: "SAMPLE Community Centre", event: "religious", guests: 40, status: "ACCEPTED", pay: "PAID", day: 0, slot: ["18:00", "19:00"], items: [["SAMPLE Chicken", '15.5"', 6, 1800], ["SAMPLE Margherita", '15.5"', 4, 1500]] },
  { name: "SAMPLE Priya Manager", org: "SAMPLE Tech Startup", event: "corporate", guests: 30, status: "PREPARING", pay: "PAID", day: 0, slot: ["12:00", "13:00"], items: [["SAMPLE Funghi Heaven", '15.5"', 4, 1600], ["SAMPLE Macho", '15.5"', 4, 1900]] },
  { name: "SAMPLE Tom Cancelled", org: null, event: "party", guests: 10, status: "CANCELLED", pay: "UNPAID", day: 3, slot: ["17:00", "18:00"], items: [["SAMPLE Tuna", '11.5"', 3, 1100]] },
];

export async function resetDemoData() {
  await db.delete(s.orders).where(eq(s.orders.isDemo, true));
  await db.delete(s.customers).where(eq(s.customers.isDemo, true));
  await db.delete(s.enquiries).where(eq(s.enquiries.isDemo, true));
  await db.delete(s.drivers).where(eq(s.drivers.isDemo, true));
}

export async function createDemoData() {
  await resetDemoData();
  const today = londonDateStr();
  await db.insert(s.drivers).values([{ name: "SAMPLE Driver Ali", phone: "07000 000001", isDemo: true }, { name: "SAMPLE Driver Ben", phone: "07000 000002", isDemo: true }]);
  let n = 0;
  for (const d of SAMPLE) {
    const cid = crypto.randomUUID();
    await db.insert(s.customers).values({ id: cid, name: d.name, organisation: d.org, email: `sample${++n}@example.com`, phone: "07000 000000", isDemo: true });
    const date = addDays(today, d.day);
    const sub = d.items.reduce((a, i) => a + i[2] * i[3], 0);
    const fee = 500;
    const oid = crypto.randomUUID();
    await db.insert(s.orders).values({
      id: oid, reference: "TRAIN-" + randomBytes(3).toString("hex").toUpperCase(), trackingToken: randomBytes(24).toString("base64url"),
      customerId: cid, eventType: d.event, guests: d.guests, status: d.status, paymentStatus: d.pay, requiresManualConfirmation: Boolean(d.manual),
      deliveryDate: date, slotLabel: `${d.slot[0]}–${d.slot[1]}`, deliveryStart: londonToUtc(date, d.slot[0]),
      addressLine1: "1 Sample Street", town: "London", postcode: "N3 1AA", deliveryInstructions: "SAMPLE: ring the bell at reception",
      dietaryNotes: d.diet ?? null, subtotalPence: sub, deliveryFeePence: fee, totalPence: sub + fee, isDemo: true,
      holdExpiresAt: d.status === "RECEIVED" ? new Date(Date.now() + 24 * 3600_000) : null,
      cancelReason: d.status === "CANCELLED" ? "SAMPLE: customer changed plans" : null,
    });
    await db.insert(s.orderItems).values(d.items.map(([name, opt, q, p]) => ({ orderId: oid, name, optionName: opt, quantity: q, unitPricePence: p, lineTotalPence: q * p })));
    await db.insert(s.orderStatusEvents).values({ orderId: oid, status: d.status, note: "SAMPLE training order" });
    if (d.pay === "PAID") await db.insert(s.payments).values({ orderId: oid, method: "bank_transfer", amountPence: sub + fee, status: "PAID", reference: "SAMPLE BANK REF" });
  }
  await db.insert(s.enquiries).values({ name: "SAMPLE Bride and Groom", email: "sample-wedding@example.com", phone: "07000 000009", eventType: "wedding", serviceType: "mobile_oven", eventDate: addDays(today, 60), guests: 90, message: "SAMPLE: Evening food for our wedding reception. Can the oven come to the venue?", isDemo: true });
}
