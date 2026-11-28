import "server-only";
import { randomBytes } from "crypto";
import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import type Stripe from "stripe";
import { z } from "zod";
import { db, s } from "@/db";
import type { OrderStatus } from "@/db/schema";
import { basketSchema, priceBasket } from "./pricing";
import { getSettings, onlineOrderingOpen } from "./settings";
import { capacityHoldingCondition, checkDateRules, checkSlotTiming } from "./slots";
import { dayOfWeek, londonToUtc } from "./time";
import { normalisePostcode } from "./postcode";
import { emailAdmins, emailCustomer, siteUrl, type OrderForEmail } from "./email";
import { canTransition } from "./order-status";
import { stripe } from "./stripe";
import { audit } from "./auth";

export const checkoutSchema = z.object({
  basket: basketSchema,
  eventType: z.string().min(1).max(40),
  guests: z.number().int().min(1).max(5000).nullable(),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotId: z.string().min(1).max(36),
  name: z.string().trim().min(2, "Please enter your name").max(160),
  organisation: z.string().trim().max(200).optional().default(""),
  email: z.string().trim().toLowerCase().email("Please enter a valid email"),
  phone: z.string().trim().min(7, "Please enter a phone number").max(40).regex(/^[+\d\s()-]+$/, "Please enter a valid phone number"),
  addressLine1: z.string().trim().min(3, "Please enter the delivery address").max(200),
  addressLine2: z.string().trim().max(200).optional().default(""),
  town: z.string().trim().min(2, "Please enter the town or city").max(100),
  postcode: z.string().trim().min(5).max(10),
  deliveryInstructions: z.string().trim().max(1000).optional().default(""),
  orderNotes: z.string().trim().max(2000).optional().default(""),
  dietaryNotes: z.string().trim().max(2000).optional().default(""),
  discountCode: z.string().trim().max(40).optional().default(""),
  acceptTerms: z.literal(true, { message: "Please accept the terms to continue" }),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

const refAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function makeReference() {
  const b = randomBytes(6);
  return "PPC-" + Array.from(b, (x) => refAlphabet[x % refAlphabet.length]).join("");
}

export class CheckoutError extends Error { constructor(public errors: string[]) { super(errors.join(" ")); } }

/**
 * Creates the order inside a transaction that locks the slot row, so two customers
 * can never both take the last place in a slot.
 */
export async function createOrder(input: CheckoutInput, opts: { isDemo?: boolean; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const settings = await getSettings();
  const postcode = normalisePostcode(input.postcode);
  if (!postcode) throw new CheckoutError(["Please enter a valid UK postcode."]);

  const quote = await priceBasket(input.basket, { postcode, discountCode: input.discountCode || null, guests: input.guests, settings });
  if (quote.errors.length) throw new CheckoutError(quote.errors);
  const zone = quote.zone;
  if (!zone) throw new CheckoutError(["We don't deliver to that postcode online yet."]);

  const blackout = new Set((await db.select().from(s.blackoutDates)).map((b) => String(b.date)));
  const dateCheck = checkDateRules(input.deliveryDate, settings, blackout, now);
  if (!dateCheck.ok) throw new CheckoutError([dateCheck.reason]);

  const manual = quote.requiresManualConfirmation;
  if (!opts.isDemo && !onlineOrderingOpen(settings))
    throw new CheckoutError(["Online ordering isn't open yet. Please request a quote and we'll confirm by email."]);
  const bank = settings.paymentMethod === "bank_transfer";

  return db.transaction(async (tx) => {
    // Lock the slot row for the rest of the transaction
    const [locked] = await tx.execute(sql`SELECT id, day_of_week, start_time, end_time, capacity, active FROM delivery_slots WHERE id = ${input.slotId} FOR UPDATE`) as unknown as [Array<{ id: string; day_of_week: number; start_time: string; end_time: string; capacity: number; active: number }>];
    const slot = locked[0];
    if (!slot || !slot.active || slot.day_of_week !== dayOfWeek(input.deliveryDate))
      throw new CheckoutError(["That delivery time isn't available. Please choose another."]);
    const timing = checkSlotTiming(input.deliveryDate, slot.start_time, settings, now);
    if (timing) throw new CheckoutError([`That delivery time isn't available: ${timing}.`]);

    if (!opts.isDemo) {
      const [{ n }] = await tx.select({ n: sql<number>`count(*)` }).from(s.orders)
        .where(and(eq(s.orders.deliveryDate, input.deliveryDate), eq(s.orders.slotId, slot.id), capacityHoldingCondition(now)));
      if (Number(n) >= slot.capacity) throw new CheckoutError(["Sorry — that delivery slot has just been fully booked. Please choose another time."]);
    }

    // Customer record (matched by email so order history builds up)
    let [customer] = await tx.select().from(s.customers).where(and(eq(s.customers.email, input.email), eq(s.customers.isDemo, Boolean(opts.isDemo))));
    if (customer) {
      await tx.update(s.customers).set({ name: input.name, phone: input.phone, organisation: input.organisation || null }).where(eq(s.customers.id, customer.id));
    } else {
      const cid = crypto.randomUUID();
      await tx.insert(s.customers).values({ id: cid, name: input.name, email: input.email, phone: input.phone, organisation: input.organisation || null, isDemo: Boolean(opts.isDemo) });
      [customer] = await tx.select().from(s.customers).where(eq(s.customers.id, cid));
    }

    const orderId = crypto.randomUUID();
    const status: OrderStatus = manual ? "AWAITING_CONFIRMATION" : "RECEIVED";
    await tx.insert(s.orders).values({
      id: orderId, reference: makeReference(), trackingToken: randomBytes(24).toString("base64url"),
      customerId: customer.id, eventType: input.eventType, guests: input.guests, status,
      paymentStatus: "UNPAID", requiresManualConfirmation: manual,
      deliveryDate: input.deliveryDate, slotId: slot.id, slotLabel: `${slot.start_time}–${slot.end_time}`,
      deliveryStart: londonToUtc(input.deliveryDate, slot.start_time), zoneId: zone.id,
      addressLine1: input.addressLine1, addressLine2: input.addressLine2 || null, town: input.town, postcode,
      deliveryInstructions: input.deliveryInstructions || null, orderNotes: input.orderNotes || null, dietaryNotes: input.dietaryNotes || null,
      subtotalPence: quote.subtotalPence, deliveryFeePence: quote.deliveryFeePence, discountPence: quote.discountPence, totalPence: quote.totalPence,
      discountCode: quote.discountCode, isDemo: Boolean(opts.isDemo),
      holdExpiresAt: manual ? null : new Date(Math.min(
        now.getTime() + (bank ? settings.paymentWindowHours * 3600_000 : settings.holdMinutes * 60000),
        londonToUtc(input.deliveryDate, slot.start_time).getTime(),
      )),
    });
    if (quote.lines.length)
      await tx.insert(s.orderItems).values(quote.lines.map((l) => ({
        orderId, productId: l.productId, optionId: l.optionId, packageId: l.packageId, name: l.name, optionName: l.optionName,
        unitPricePence: l.unitPricePence, quantity: l.quantity, lineTotalPence: l.lineTotalPence,
      })));
    await tx.insert(s.orderStatusEvents).values({ orderId, status, note: manual ? "Large order — needs manual confirmation" : "Order placed online" });
    if (quote.discountCode) await tx.update(s.discountCodes).set({ uses: sql`${s.discountCodes.uses} + 1` }).where(eq(s.discountCodes.code, quote.discountCode));
    return { orderId, manual };
  });
}

// Plain queries only: MariaDB (used by many hosts) doesn't support the LATERAL joins
// that Drizzle's relational query builder generates.
export async function loadOrder(id: string) {
  const [o] = await db.select().from(s.orders).where(eq(s.orders.id, id));
  if (!o) return undefined;
  const [[customer], items, pays, events, notes, [assignment], zoneRows] = await Promise.all([
    db.select().from(s.customers).where(eq(s.customers.id, o.customerId)),
    db.select().from(s.orderItems).where(eq(s.orderItems.orderId, id)),
    db.select().from(s.payments).where(eq(s.payments.orderId, id)).orderBy(s.payments.createdAt),
    db.select({ e: s.orderStatusEvents, u: s.users }).from(s.orderStatusEvents).leftJoin(s.users, eq(s.orderStatusEvents.userId, s.users.id)).where(eq(s.orderStatusEvents.orderId, id)).orderBy(s.orderStatusEvents.createdAt),
    db.select({ n: s.orderNotes, u: s.users }).from(s.orderNotes).leftJoin(s.users, eq(s.orderNotes.userId, s.users.id)).where(eq(s.orderNotes.orderId, id)).orderBy(s.orderNotes.createdAt),
    db.select({ a: s.deliveryAssignments, d: s.drivers }).from(s.deliveryAssignments).leftJoin(s.drivers, eq(s.deliveryAssignments.driverId, s.drivers.id)).where(eq(s.deliveryAssignments.orderId, id)),
    o.zoneId ? db.select().from(s.deliveryZones).where(eq(s.deliveryZones.id, o.zoneId)) : Promise.resolve([]),
  ]);
  const refundRows = pays.length ? await db.select().from(s.refunds).where(inArray(s.refunds.paymentId, pays.map((p) => p.id))) : [];
  const safeUser = (u: typeof s.users.$inferSelect | null) => (u ? { id: u.id, name: u.name } : null);
  return {
    ...o, customer, items, zone: zoneRows[0] ?? null,
    payments: pays.map((p) => ({ ...p, refunds: refundRows.filter((r) => r.paymentId === p.id) })),
    events: events.map((r) => ({ ...r.e, user: safeUser(r.u) })),
    notes: notes.map((r) => ({ ...r.n, user: safeUser(r.u) })),
    assignment: assignment ? { ...assignment.a, driver: assignment.d } : null,
  };
}

/** Orders with customer and delivery assignment, for lists. */
export async function listOrders(where: SQL | undefined, opts: { limit?: number } = {}) {
  const rows = await db.select({ o: s.orders, c: s.customers, a: s.deliveryAssignments, d: s.drivers }).from(s.orders)
    .innerJoin(s.customers, eq(s.orders.customerId, s.customers.id))
    .leftJoin(s.deliveryAssignments, eq(s.deliveryAssignments.orderId, s.orders.id))
    .leftJoin(s.drivers, eq(s.deliveryAssignments.driverId, s.drivers.id))
    .where(where).orderBy(s.orders.deliveryStart).limit(opts.limit ?? 500);
  const ids = rows.map((r) => r.o.id);
  const items = ids.length ? await db.select().from(s.orderItems).where(inArray(s.orderItems.orderId, ids)) : [];
  return rows.map((r) => ({ ...r.o, customer: r.c, assignment: r.a ? { ...r.a, driver: r.d } : null, items: items.filter((i) => i.orderId === r.o.id) }));
}

export type FullOrder = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

export function toEmailOrder(o: FullOrder): OrderForEmail {
  return { ...o, customer: o.customer, items: o.items };
}

/** Server-created Stripe Checkout session. Amounts come from the stored order, never the browser. */
export async function createCheckoutSession(orderId: string): Promise<string> {
  const o = await loadOrder(orderId);
  if (!o) throw new Error("Order not found");
  if (o.isDemo) throw new Error("Training orders can never be charged.");
  if ((await getSettings()).paymentMethod !== "stripe") throw new Error("Card payments are switched off — this order is paid by bank transfer.");
  if (o.paymentStatus === "PAID") throw new Error("This order is already paid.");
  if (o.status !== "RECEIVED") throw new Error("This order is not awaiting payment.");
  if (o.requiresManualConfirmation && !o.approvedAt) throw new Error("This order must be approved before payment.");
  if (o.deliveryStart.getTime() < Date.now()) throw new Error("The delivery time for this order has passed.");
  // If the slot hold has lapsed, make sure the slot still has room before taking payment
  if (!o.holdExpiresAt || o.holdExpiresAt < new Date()) {
    const [slot] = o.slotId ? await db.select().from(s.deliverySlots).where(eq(s.deliverySlots.id, o.slotId)) : [];
    const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(s.orders)
      .where(and(eq(s.orders.deliveryDate, o.deliveryDate), eq(s.orders.slotId, o.slotId ?? ""), capacityHoldingCondition(), sql`${s.orders.id} <> ${o.id}`));
    if (!slot || Number(n) >= slot.capacity) throw new Error("Sorry — this delivery slot is now fully booked. Please contact us to rearrange.");
  }

  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [{
    quantity: 1,
    price_data: { currency: "gbp", unit_amount: o.totalPence, product_data: { name: `Proper Pizza Catering — order ${o.reference}`, description: `${o.items.length} item(s), delivery ${o.deliveryDate} ${o.slotLabel}` } },
  }];
  const expiresAt = Math.floor(Date.now() / 1000) + 31 * 60; // Stripe minimum is 30 minutes
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    line_items: lineItems,
    customer_email: o.customer.email,
    client_reference_id: o.id,
    metadata: { orderId: o.id, reference: o.reference },
    payment_intent_data: { metadata: { orderId: o.id, reference: o.reference } },
    success_url: `${siteUrl()}/track/${o.trackingToken}?paid=1`,
    cancel_url: `${siteUrl()}/track/${o.trackingToken}?cancelled=1`,
    expires_at: expiresAt,
  }, { idempotencyKey: `checkout-${o.id}-${o.totalPence}-${Math.floor(Date.now() / 600000)}` });

  await db.insert(s.payments).values({ orderId: o.id, stripeSessionId: session.id, amountPence: o.totalPence, status: "PENDING" })
    .onDuplicateKeyUpdate({ set: { status: "PENDING" } });
  await db.update(s.orders).set({ paymentStatus: "PENDING", holdExpiresAt: new Date(expiresAt * 1000 + 60000) }).where(eq(s.orders.id, o.id));
  if (!session.url) throw new Error("Stripe did not return a checkout URL");
  return session.url;
}

/**
 * Process a verified Stripe event. Idempotent: each event id is recorded once;
 * duplicates are ignored. This is the ONLY place an order becomes "paid".
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<"processed" | "duplicate" | "ignored"> {
  try {
    await db.insert(s.stripeEvents).values({ id: event.id, type: event.type });
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } };
    if (err?.code === "ER_DUP_ENTRY" || err?.cause?.code === "ER_DUP_ENTRY") return "duplicate";
    throw e;
  }
  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.payment_status !== "paid") return "ignored";
        await markPaid(session);
        return "processed";
      }
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        await markPaymentFailed(session, event.type === "checkout.session.expired" ? "Checkout expired or was abandoned" : "Payment failed");
        return "processed";
      }
      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        await syncRefund(charge);
        return "processed";
      }
      default:
        return "ignored";
    }
  } catch (e) {
    // Allow Stripe to retry: remove the idempotency record if processing failed
    await db.delete(s.stripeEvents).where(eq(s.stripeEvents.id, event.id));
    throw e;
  }
}

async function orderIdFromSession(session: Stripe.Checkout.Session) {
  const [p] = await db.select().from(s.payments).where(eq(s.payments.stripeSessionId, session.id));
  return p?.orderId ?? session.metadata?.orderId ?? session.client_reference_id ?? null;
}

async function markPaid(session: Stripe.Checkout.Session) {
  const orderId = await orderIdFromSession(session);
  if (!orderId) throw new Error(`No order for session ${session.id}`);
  const o = await loadOrder(orderId);
  if (!o) throw new Error(`Order ${orderId} missing`);
  if (o.isDemo) return; // never possible, but be safe
  if (session.amount_total !== null && session.amount_total !== o.totalPence) {
    await audit(null, "payment.amount_mismatch", "order", o.id, { expected: o.totalPence, got: session.amount_total, session: session.id });
  }
  const pi = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null;
  await db.insert(s.payments).values({ orderId: o.id, stripeSessionId: session.id, stripePaymentIntentId: pi, amountPence: session.amount_total ?? o.totalPence, status: "PAID" })
    .onDuplicateKeyUpdate({ set: { status: "PAID", stripePaymentIntentId: pi, amountPence: session.amount_total ?? o.totalPence } });
  if (o.paymentStatus === "PAID") return; // already handled (e.g. a second session) — no duplicate emails
  await applyPaid(o.id, `Payment confirmed by Stripe (${session.id})`, null);
}

/** Shared "order is now paid" logic for Stripe webhooks and bank transfers. */
async function applyPaid(orderId: string, note: string, userId: string | null) {
  const o = (await loadOrder(orderId))!;
  const cancelledMeanwhile = o.status === "CANCELLED" || o.status === "REJECTED";
  const newStatus: OrderStatus = cancelledMeanwhile ? o.status : o.approvedAt ? "ACCEPTED" : "PAYMENT_CONFIRMED";
  await db.update(s.orders).set({ paymentStatus: "PAID", status: newStatus, holdExpiresAt: null }).where(eq(s.orders.id, o.id));
  await db.insert(s.orderStatusEvents).values({ orderId: o.id, status: newStatus, userId, note });
  await audit(userId, "payment.paid", "order", o.id, { note }, o.isDemo);
  const fresh = (await loadOrder(o.id))!;
  if (cancelledMeanwhile) {
    await emailAdmins("payment_failed", toEmailOrder(fresh), { note: "Payment arrived for an order that was already cancelled — please refund." });
    return;
  }
  await emailCustomer("payment_confirmed", toEmailOrder(fresh));
  await emailAdmins("new_order", toEmailOrder(fresh));
  const st = await getSettings();
  if (st.largeBookingAlertPence !== null && fresh.totalPence >= st.largeBookingAlertPence) await emailAdmins("large_booking", toEmailOrder(fresh));
}

/** Staff confirm a bank transfer has arrived. Caller must hold payments.record. */
export async function recordBankPayment(orderId: string, userId: string, amountPence: number, reference: string) {
  const o = await loadOrder(orderId);
  if (!o) throw new Error("Order not found");
  if (o.paymentStatus === "PAID") throw new Error("This order is already marked as paid.");
  if (o.status === "AWAITING_CONFIRMATION") throw new Error("Approve the order before recording payment.");
  if (!Number.isInteger(amountPence) || amountPence <= 0) throw new Error("Enter the amount received.");
  await db.insert(s.payments).values({ orderId, method: "bank_transfer", amountPence, status: "PAID", reference: reference.slice(0, 120) || null, recordedById: userId });
  const note = `Bank transfer of £${(amountPence / 100).toFixed(2)} recorded${reference ? ` (ref: ${reference})` : ""}${amountPence !== o.totalPence ? ` — order total is £${(o.totalPence / 100).toFixed(2)}` : ""}`;
  await applyPaid(orderId, note, userId);
}

async function markPaymentFailed(session: Stripe.Checkout.Session, reason: string) {
  const orderId = await orderIdFromSession(session);
  if (!orderId) return;
  const [p] = await db.select().from(s.payments).where(eq(s.payments.stripeSessionId, session.id));
  if (p?.status === "PAID") return;
  await db.update(s.payments).set({ status: "FAILED", failureMessage: reason }).where(eq(s.payments.stripeSessionId, session.id));
  const o = await loadOrder(orderId);
  if (!o || o.paymentStatus === "PAID") return;
  await db.update(s.orders).set({ paymentStatus: "FAILED", holdExpiresAt: new Date() }).where(eq(s.orders.id, o.id));
  await audit(null, "payment.failed", "order", o.id, { session: session.id, reason });
  if (reason === "Payment failed") await emailAdmins("payment_failed", toEmailOrder((await loadOrder(o.id))!), { note: reason });
}

async function syncRefund(charge: Stripe.Charge) {
  const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  if (!pi) return;
  const [p] = await db.select().from(s.payments).where(eq(s.payments.stripePaymentIntentId, pi));
  if (!p) return;
  const refunded = charge.amount_refunded;
  const status = refunded >= charge.amount ? "REFUNDED" : refunded > 0 ? "PARTIALLY_REFUNDED" : "PAID";
  await db.update(s.payments).set({ status }).where(eq(s.payments.id, p.id));
  await db.update(s.orders).set({ paymentStatus: status }).where(eq(s.orders.id, p.orderId));
}

// ───────────── Staff actions ─────────────

export async function changeStatus(orderId: string, to: OrderStatus, userId: string, note?: string, notify = true) {
  const o = await loadOrder(orderId);
  if (!o) throw new Error("Order not found");
  if (!canTransition(o.status, to)) throw new Error(`Can't move an order from ${o.status} to ${to}`);
  if (to === "ACCEPTED" && o.paymentStatus !== "PAID") throw new Error("Only paid orders can be accepted.");
  await db.update(s.orders).set({ status: to, ...(to === "CANCELLED" ? { cancelReason: note ?? null, holdExpiresAt: null } : {}) }).where(eq(s.orders.id, orderId));
  await db.insert(s.orderStatusEvents).values({ orderId, status: to, userId, note: note ?? null });
  if (to === "OUT_FOR_DELIVERY" || to === "COMPLETED") {
    const map = { OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY", COMPLETED: "DELIVERED" } as const;
    await db.insert(s.deliveryAssignments).values({ orderId, status: map[to] }).onDuplicateKeyUpdate({ set: { status: map[to] } });
  }
  await audit(userId, "order.status", "order", orderId, { from: o.status, to, note }, o.isDemo);
  const fresh = (await loadOrder(orderId))!;
  if (notify) {
    if (to === "CANCELLED") await emailCustomer("cancelled", toEmailOrder(fresh), { note });
    else if (["ACCEPTED", "OUT_FOR_DELIVERY", "COMPLETED"].includes(to)) await emailCustomer("status_update", toEmailOrder(fresh), { note });
  }
  return fresh;
}

export async function approveOrder(orderId: string, userId: string, note?: string) {
  const o = await loadOrder(orderId);
  if (!o || o.status !== "AWAITING_CONFIRMATION") throw new Error("Order is not awaiting confirmation");
  const hours = (await getSettings()).paymentWindowHours || 48;
  const hold = new Date(Math.min(Date.now() + hours * 3600_000, o.deliveryStart.getTime()));
  await db.update(s.orders).set({ status: "RECEIVED", approvedAt: new Date(), holdExpiresAt: hold }).where(eq(s.orders.id, orderId));
  await db.insert(s.orderStatusEvents).values({ orderId, status: "RECEIVED", userId, note: note ?? "Approved — payment link sent to customer" });
  await audit(userId, "order.approve", "order", orderId, { note }, o.isDemo);
  await emailCustomer("booking_approved", toEmailOrder((await loadOrder(orderId))!), { note });
}

export async function rejectOrder(orderId: string, userId: string, note?: string) {
  const o = await loadOrder(orderId);
  if (!o || o.status !== "AWAITING_CONFIRMATION") throw new Error("Order is not awaiting confirmation");
  await db.update(s.orders).set({ status: "REJECTED", cancelReason: note ?? null }).where(eq(s.orders.id, orderId));
  await db.insert(s.orderStatusEvents).values({ orderId, status: "REJECTED", userId, note: note ?? null });
  await audit(userId, "order.reject", "order", orderId, { note }, o.isDemo);
  await emailCustomer("booking_rejected", toEmailOrder((await loadOrder(orderId))!), { note });
}

/** Refund — caller must hold payments.refund. Training orders are simulated, never sent to Stripe. */
export async function refundOrder(orderId: string, amountPence: number, userId: string, reason: string) {
  const o = await loadOrder(orderId);
  if (!o) throw new Error("Order not found");
  const paid = o.payments.find((p) => p.status === "PAID" || p.status === "PARTIALLY_REFUNDED");
  if (!paid && !o.isDemo) throw new Error("No captured payment to refund.");
  const already = o.payments.flatMap((p) => p.refunds).reduce((a, r) => a + r.amountPence, 0);
  const max = (paid?.amountPence ?? o.totalPence) - already;
  if (!Number.isInteger(amountPence) || amountPence <= 0 || amountPence > max) throw new Error(`Refund must be between £0.01 and £${(max / 100).toFixed(2)}.`);

  if (o.isDemo) {
    await audit(userId, "refund.simulated", "order", orderId, { amountPence, reason }, true);
    await db.insert(s.orderNotes).values({ orderId, userId, body: `TRAINING: simulated refund of £${(amountPence / 100).toFixed(2)} — nothing was sent to Stripe.` });
    return;
  }
  if (paid!.method === "bank_transfer") {
    // Bank refunds are sent from the business bank account; here we record that it was done.
    await db.insert(s.refunds).values({ paymentId: paid!.id, amountPence, reason, userId });
    const totalB = already + amountPence;
    const statusB = totalB >= paid!.amountPence ? "REFUNDED" : "PARTIALLY_REFUNDED";
    await db.update(s.payments).set({ status: statusB }).where(eq(s.payments.id, paid!.id));
    await db.update(s.orders).set({ paymentStatus: statusB }).where(eq(s.orders.id, orderId));
    await audit(userId, "refund.recorded", "order", orderId, { amountPence, reason, method: "bank_transfer" });
    await emailCustomer("refunded", toEmailOrder((await loadOrder(orderId))!), { amountPence });
    return;
  }
  if (!paid!.stripePaymentIntentId) throw new Error("Payment reference missing — refund in the Stripe dashboard.");
  const refund = await stripe().refunds.create({ payment_intent: paid!.stripePaymentIntentId, amount: amountPence, metadata: { orderId, reason: reason.slice(0, 400) } },
    { idempotencyKey: `refund-${orderId}-${already}-${amountPence}` });
  await db.insert(s.refunds).values({ paymentId: paid!.id, stripeRefundId: refund.id, amountPence, reason, userId });
  const total = already + amountPence;
  const status = total >= paid!.amountPence ? "REFUNDED" : "PARTIALLY_REFUNDED";
  await db.update(s.payments).set({ status }).where(eq(s.payments.id, paid!.id));
  await db.update(s.orders).set({ paymentStatus: status }).where(eq(s.orders.id, orderId));
  await audit(userId, "refund.issued", "order", orderId, { amountPence, reason, refund: refund.id });
  await emailCustomer("refunded", toEmailOrder((await loadOrder(orderId))!), { amountPence });
}

/** Release slot holds for abandoned unpaid orders (also handled lazily by holdExpiresAt). */
export async function expireStaleOrders(now = new Date()) {
  const res = await db.execute(sql`UPDATE orders SET status='CANCELLED', cancel_reason='Payment not completed in time'
    WHERE status='RECEIVED' AND payment_status IN ('UNPAID','PENDING','FAILED') AND hold_expires_at IS NOT NULL AND hold_expires_at < ${now}
    AND approved_at IS NULL AND created_at < ${new Date(now.getTime() - 24 * 3600_000)}`);
  return res;
}
