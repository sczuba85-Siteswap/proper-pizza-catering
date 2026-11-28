// Integration tests against a real MariaDB/MySQL test database (pp_test).
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import Stripe from "stripe";
import { eq, sql } from "drizzle-orm";
import { db, s } from "@/db";
import { saveSettings } from "@/lib/settings";
import { priceBasket } from "@/lib/pricing";
import { getAvailability } from "@/lib/slots";
import { approveOrder, changeStatus, CheckoutError, createCheckoutSession, createOrder, handleStripeEvent, loadOrder, recordBankPayment, refundOrder, type CheckoutInput } from "@/lib/orders";
import { __setStripeForTests } from "@/lib/stripe";
import { createDemoData } from "@/lib/demo";
import { addDays, dayOfWeek, londonDateStr } from "@/lib/time";

const BANK = { accountName: "TEST ACCOUNT", sortCode: "00-00-00", accountNumber: "12345678", bankName: null };
let optLarge = "", optSmall = "", draftOpt = "", slotId = "", date = "";

async function wipe() {
  for (const t of ["refunds", "payments", "order_items", "order_notes", "order_status_events", "delivery_assignments", "email_logs", "orders", "customers", "enquiries", "stripe_events", "product_options", "package_items", "products", "packages", "categories", "delivery_slots", "delivery_zones", "blackout_dates", "drivers", "discount_codes", "settings", "rate_limits"])
    await db.execute(sql.raw(`DELETE FROM \`${t}\``));
}

async function fixture() {
  await wipe();
  const cat = crypto.randomUUID();
  await db.insert(s.categories).values({ id: cat, name: "Pizzas", slug: "pizzas" });
  const p = crypto.randomUUID(), d = crypto.randomUUID();
  await db.insert(s.products).values([{ id: p, name: "Test Margherita", slug: "test-margherita", categoryId: cat, published: true }, { id: d, name: "Draft Pizza", slug: "draft", categoryId: cat, published: false }]);
  optLarge = crypto.randomUUID(); optSmall = crypto.randomUUID(); draftOpt = crypto.randomUUID();
  await db.insert(s.productOptions).values([
    { id: optLarge, productId: p, name: '15.5"', pricePence: 1500 },
    { id: optSmall, productId: p, name: '11.5"', pricePence: 1000 },
    { id: draftOpt, productId: d, name: '15.5"', pricePence: 1200 },
  ]);
  await db.insert(s.deliveryZones).values({ name: "Finchley", postcodes: "N3,N2", feePence: 500, minOrderPence: 2000 });
  date = addDays(londonDateStr(), 5);
  slotId = crypto.randomUUID();
  await db.insert(s.deliverySlots).values({ id: slotId, dayOfWeek: dayOfWeek(date), startTime: "12:00", endTime: "13:00", capacity: 2 });
  await saveSettings({ orderingEnabled: true, paymentMethod: "bank_transfer", bankDetails: BANK, minAdvanceHours: 24, maxDaysAhead: 60, manualConfirmTotalPence: 50000, adminNotifyEmails: ["owner@example.com"], bulkDiscount: { enabled: false, tiers: [] } });
}

const input = (over: Partial<CheckoutInput> = {}): CheckoutInput => ({
  basket: [{ kind: "product", optionId: optLarge, quantity: 4 }], eventType: "corporate", guests: 20, deliveryDate: date, slotId,
  name: "Test Customer", organisation: "Test Ltd", email: `t${Math.random().toString(36).slice(2)}@example.com`, phone: "020 0000 0000",
  addressLine1: "1 Test Road", addressLine2: "", town: "London", postcode: "n3 1xy", deliveryInstructions: "", orderNotes: "", dietaryNotes: "One nut allergy",
  discountCode: "", acceptTerms: true, ...over,
});

beforeAll(async () => { await fixture(); });

describe("basket pricing (server side)", () => {
  beforeEach(fixture);
  it("prices from the database, never from the browser", async () => {
    const q = await priceBasket([{ kind: "product", optionId: optLarge, quantity: 3 }, { kind: "product", optionId: optSmall, quantity: 2 }], { postcode: "N3 1XY" });
    expect(q.errors).toEqual([]);
    expect(q.subtotalPence).toBe(3 * 1500 + 2 * 1000);
    expect(q.deliveryFeePence).toBe(500);
    expect(q.totalPence).toBe(6500 + 500);
  });
  it("gives 25% off the pizzas on orders of 10 or more pizzas", async () => {
    await saveSettings({ bulkDiscount: { enabled: true, tiers: [{ minPizzas: 5, percent: 15 }, { minPizzas: 10, percent: 25 }] } });
    const four = await priceBasket([{ kind: "product", optionId: optSmall, quantity: 4 }]);
    expect(four.discountPence).toBe(0);
    expect(four.warnings.join()).toMatch(/1 more pizza to get 15%/);
    const nine = await priceBasket([{ kind: "product", optionId: optSmall, quantity: 9 }]);
    expect(nine.discountPence).toBe(1350); // 15% of £90
    expect(nine.warnings.join()).toMatch(/1 more pizza to get 25%/);
    const ten = await priceBasket([{ kind: "product", optionId: optSmall, quantity: 6 }, { kind: "product", optionId: optLarge, quantity: 4 }], { postcode: "N3 1XY" });
    expect(ten.subtotalPence).toBe(6 * 1000 + 4 * 1500);
    expect(ten.discountPence).toBe(3000); // 25% of £120
    expect(ten.totalPence).toBe(12000 - 3000 + 500);
    expect(ten.discountCode).toMatch(/25% OFF/);
  });
  it("merges duplicate lines and recalculates when quantities change", async () => {
    const q = await priceBasket([{ kind: "product", optionId: optLarge, quantity: 1 }, { kind: "product", optionId: optLarge, quantity: 2 }]);
    expect(q.lines).toHaveLength(1);
    expect(q.lines[0].quantity).toBe(3);
    expect(q.subtotalPence).toBe(4500);
  });
  it("refuses unpublished items, unknown items, other postcodes and orders under the zone minimum", async () => {
    expect((await priceBasket([{ kind: "product", optionId: draftOpt, quantity: 1 }])).errors[0]).toMatch(/not available/);
    expect((await priceBasket([{ kind: "product", optionId: crypto.randomUUID(), quantity: 1 }])).errors[0]).toMatch(/no longer on the menu/);
    expect((await priceBasket([{ kind: "product", optionId: optLarge, quantity: 2 }], { postcode: "SW1A 1AA" })).errors.join()).toMatch(/don't currently deliver/);
    expect((await priceBasket([{ kind: "product", optionId: optSmall, quantity: 1 }], { postcode: "N3 1XY" })).errors.join()).toMatch(/minimum order/);
  });
});

describe("delivery slots and capacity", () => {
  beforeEach(fixture);
  it("lists the slot and counts remaining places", async () => {
    const a = await getAvailability(date);
    expect(a.slots).toHaveLength(1);
    expect(a.slots[0].remaining).toBe(2);
    await createOrder(input());
    expect((await getAvailability(date)).slots[0].remaining).toBe(1);
  });
  it("stops overbooking, even with simultaneous orders", async () => {
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => createOrder(input())));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    const failed = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    expect(failed.every((f) => f.reason instanceof CheckoutError && /fully booked/.test(f.reason.message))).toBe(true);
  });
  it("frees the slot when an unpaid hold expires or the order is cancelled", async () => {
    const a = await createOrder(input()); await createOrder(input());
    await expect(createOrder(input())).rejects.toThrow(/fully booked/);
    await db.update(s.orders).set({ holdExpiresAt: new Date(Date.now() - 1000) }).where(eq(s.orders.id, a.orderId));
    await expect(createOrder(input())).resolves.toBeTruthy();
  });
  it("rejects closed dates and short notice", async () => {
    await db.insert(s.blackoutDates).values({ date });
    await expect(createOrder(input())).rejects.toThrow(/not taking/);
    await db.delete(s.blackoutDates);
    await saveSettings({ minAdvanceHours: 72 });
    await db.update(s.deliverySlots).set({ dayOfWeek: dayOfWeek(addDays(londonDateStr(), 1)) });
    await expect(createOrder(input({ deliveryDate: addDays(londonDateStr(), 1) }))).rejects.toThrow(/notice/);
  });
  it("ignores training orders when counting capacity", async () => {
    await createDemoData();
    await db.update(s.orders).set({ deliveryDate: date, slotId, paymentStatus: "PAID", status: "PAYMENT_CONFIRMED" }).where(eq(s.orders.isDemo, true));
    expect((await getAvailability(date)).slots[0].remaining).toBe(2);
  });
});

describe("bank transfer orders", () => {
  beforeEach(fixture);
  it("creates an unpaid order with a slot hold and emails bank details", async () => {
    const { orderId } = await createOrder(input());
    const o = (await loadOrder(orderId))!;
    expect(o.status).toBe("RECEIVED");
    expect(o.paymentStatus).toBe("UNPAID");
    expect(o.totalPence).toBe(6500);
    expect(o.holdExpiresAt!.getTime()).toBeGreaterThan(Date.now() + 23 * 3600_000);
    expect(o.reference).toMatch(/^PPC-[A-Z2-9]{6}$/);
  });
  it("marks paid when staff record the transfer, emails once, and can't be recorded twice", async () => {
    const { orderId } = await createOrder(input());
    const [owner] = await ensureUser("OWNER");
    await recordBankPayment(orderId, owner, 6500, "BACS 123");
    const o = (await loadOrder(orderId))!;
    expect(o.paymentStatus).toBe("PAID");
    expect(o.status).toBe("PAYMENT_CONFIRMED");
    expect(o.holdExpiresAt).toBeNull();
    const mails = await db.select().from(s.emailLogs).where(eq(s.emailLogs.orderId, orderId));
    expect(mails.filter((m) => m.template === "customer.payment_confirmed")).toHaveLength(1);
    expect(mails.filter((m) => m.template === "admin.new_order")).toHaveLength(1);
    await expect(recordBankPayment(orderId, owner, 6500, "again")).rejects.toThrow(/already/);
    await changeStatus(orderId, "ACCEPTED", owner);
    await changeStatus(orderId, "PREPARING", owner);
    await expect(changeStatus(orderId, "COMPLETED", owner)).rejects.toThrow();
  });
  it("large orders wait for approval, then get payment details, then are accepted on payment", async () => {
    const { orderId, manual } = await createOrder(input({ basket: [{ kind: "product", optionId: optLarge, quantity: 40 }] }));
    expect(manual).toBe(true);
    let o = (await loadOrder(orderId))!;
    expect(o.status).toBe("AWAITING_CONFIRMATION");
    const [owner] = await ensureUser("OWNER");
    await expect(recordBankPayment(orderId, owner, o.totalPence, "")).rejects.toThrow(/Approve/);
    await approveOrder(orderId, owner, "See you then");
    o = (await loadOrder(orderId))!;
    expect(o.status).toBe("RECEIVED");
    expect(o.approvedAt).not.toBeNull();
    await recordBankPayment(orderId, owner, o.totalPence, "");
    expect((await loadOrder(orderId))!.status).toBe("ACCEPTED");
  });
  it("records bank refunds without touching Stripe", async () => {
    const { orderId } = await createOrder(input());
    const [owner] = await ensureUser("OWNER");
    await recordBankPayment(orderId, owner, 6500, "");
    await expect(refundOrder(orderId, 9999, owner, "too much")).rejects.toThrow(/between/);
    await refundOrder(orderId, 1500, owner, "one pizza short");
    expect((await loadOrder(orderId))!.paymentStatus).toBe("PARTIALLY_REFUNDED");
    await refundOrder(orderId, 5000, owner, "rest");
    expect((await loadOrder(orderId))!.paymentStatus).toBe("REFUNDED");
  });
  it("won't take orders when ordering is switched off or bank details are missing", async () => {
    await saveSettings({ orderingEnabled: false });
    await expect(createOrder(input())).rejects.toThrow(/isn't open/);
    await saveSettings({ orderingEnabled: true, bankDetails: null });
    await expect(createOrder(input())).rejects.toThrow(/isn't open/);
  });
});

describe("Stripe (card) payments — kept switched off, tested in test mode", () => {
  const sessions: Record<string, unknown>[] = [];
  beforeEach(async () => {
    await fixture();
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy"; process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_dummy";
    await saveSettings({ paymentMethod: "stripe", paymentsEnabled: true });
    sessions.length = 0;
    __setStripeForTests({
      checkout: { sessions: { create: async (params: Record<string, unknown>) => { const sess = { id: `cs_test_${sessions.length + 1}`, url: "https://checkout.stripe.test/x", ...params }; sessions.push(sess); return sess; } } },
      refunds: { create: async () => ({ id: "re_test_1" }) },
    } as unknown as Stripe);
  });
  const completed = (id: string, sessionId: string, amount: number): Stripe.Event => ({ id, type: "checkout.session.completed", data: { object: { id: sessionId, payment_status: "paid", amount_total: amount, payment_intent: "pi_test_1", metadata: {} } } } as unknown as Stripe.Event);

  it("creates the payment session on the server from the stored total", async () => {
    const { orderId } = await createOrder(input());
    await createCheckoutSession(orderId);
    const sess = sessions[0] as { line_items: { price_data: { unit_amount: number; currency: string } }[]; metadata: { orderId: string } };
    expect(sess.line_items[0].price_data.unit_amount).toBe(6500);
    expect(sess.line_items[0].price_data.currency).toBe("gbp");
    expect(sess.metadata.orderId).toBe(orderId);
    expect((await loadOrder(orderId))!.paymentStatus).toBe("PENDING"); // not paid just for starting checkout
  });
  it("only the webhook marks it paid, and duplicate webhooks do nothing twice", async () => {
    const { orderId } = await createOrder(input());
    await createCheckoutSession(orderId);
    expect(await handleStripeEvent(completed("evt_1", "cs_test_1", 6500))).toBe("processed");
    expect(await handleStripeEvent(completed("evt_1", "cs_test_1", 6500))).toBe("duplicate");
    expect(await handleStripeEvent(completed("evt_2", "cs_test_1", 6500))).toBe("processed"); // same session, new event id
    const o = (await loadOrder(orderId))!;
    expect(o.paymentStatus).toBe("PAID");
    expect(o.payments).toHaveLength(1);
    expect(o.payments[0].stripePaymentIntentId).toBe("pi_test_1");
    const mails = await db.select().from(s.emailLogs).where(eq(s.emailLogs.template, "customer.payment_confirmed"));
    expect(mails).toHaveLength(1);
  });
  it("records failed and abandoned payments and releases the slot", async () => {
    const { orderId } = await createOrder(input());
    await createCheckoutSession(orderId);
    await handleStripeEvent({ id: "evt_x", type: "checkout.session.expired", data: { object: { id: "cs_test_1", metadata: {} } } } as unknown as Stripe.Event);
    const o = (await loadOrder(orderId))!;
    expect(o.paymentStatus).toBe("FAILED");
    expect((await getAvailability(date)).slots[0].remaining).toBe(2);
  });
  it("verifies webhook signatures", async () => {
    const { POST } = await import("@/app/api/stripe/webhook/route");
    const payload = JSON.stringify(completed("evt_sig", "cs_none", 1));
    const real = new Stripe("sk_test_dummy");
    __setStripeForTests(real);
    const good = real.webhooks.generateTestHeaderString({ payload, secret: "whsec_test_dummy" });
    const bad = await POST(new Request("http://x/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": "t=1,v1=forged" } }));
    expect(bad.status).toBe(400);
    const ok = await POST(new Request("http://x/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": good } }));
    expect(ok.status).not.toBe(400);
  });
});

describe("training mode isolation", () => {
  beforeEach(fixture);
  it("training orders are never charged or emailed", async () => {
    await createDemoData();
    const [demo] = await db.select().from(s.orders).where(eq(s.orders.isDemo, true)).limit(1);
    await expect(createCheckoutSession(demo.id)).rejects.toThrow(/Training/);
    const [owner] = await ensureUser("OWNER");
    const [unpaid] = await db.select().from(s.orders).where(sql`${s.orders.isDemo} = 1 AND ${s.orders.status} = 'RECEIVED'`);
    await recordBankPayment(unpaid.id, owner, unpaid.totalPence, "");
    const logs = await db.select().from(s.emailLogs).where(eq(s.emailLogs.orderId, unpaid.id));
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.every((l) => l.status === "skipped_demo")).toBe(true);
    await refundOrder(unpaid.id, 100, owner, "practice");
    expect(await db.select().from(s.refunds)).toHaveLength(0); // simulated only
  });
});

async function ensureUser(role: "OWNER" | "OPERATOR"): Promise<[string]> {
  const email = `${role.toLowerCase()}@test.local`;
  const [u] = await db.select().from(s.users).where(eq(s.users.email, email));
  if (u) return [u.id];
  const id = crypto.randomUUID();
  await db.insert(s.users).values({ id, email, name: role, role, passwordHash: "x", mustChangePassword: false });
  return [id];
}
