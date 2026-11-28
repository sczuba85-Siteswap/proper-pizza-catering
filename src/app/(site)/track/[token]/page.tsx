import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, s } from "@/db";
import { createCheckoutSession, loadOrder } from "@/lib/orders";
import { customerTimeline, eventTypeLabel, PAYMENT_LABELS } from "@/lib/order-status";
import { getSettings } from "@/lib/settings";
import { emailTransportName } from "@/lib/email";
import { gbp } from "@/lib/money";
import { formatDateStr } from "@/lib/time";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

async function payNow(formData: FormData) {
  "use server";
  const token = String(formData.get("token") ?? "");
  const [o] = await db.select({ id: s.orders.id }).from(s.orders).where(eq(s.orders.trackingToken, token));
  if (!o) notFound();
  let url: string;
  try { url = await createCheckoutSession(o.id); }
  catch (e) { redirect(`/track/${token}?error=${encodeURIComponent((e as Error).message)}`); }
  redirect(url);
}

export default async function TrackPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ new?: string; paid?: string; cancelled?: string; error?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) notFound();
  const [row] = await db.select({ id: s.orders.id }).from(s.orders).where(eq(s.orders.trackingToken, token));
  if (!row) notFound();
  const o = (await loadOrder(row.id))!;
  const st = await getSettings();
  const steps = customerTimeline(o);
  const awaitingPayment = o.status === "RECEIVED" && o.paymentStatus !== "PAID" && (!o.requiresManualConfirmation || o.approvedAt);
  const bank = st.paymentMethod === "bank_transfer";
  const holdLapsed = o.holdExpiresAt && o.holdExpiresAt < new Date();
  // Ready-made order message the customer sends to the shop (WhatsApp / their own email app)
  const orderText = [
    `New catering order ${o.reference}: Proper Pizza`,
    `Name: ${o.customer.name}${o.customer.organisation ? ` (${o.customer.organisation})` : ""}`,
    `Phone: ${o.customer.phone}`, `Email: ${o.customer.email}`,
    `Delivery: ${formatDateStr(o.deliveryDate)}, ${o.slotLabel}`,
    `Address: ${o.addressLine1}${o.addressLine2 ? ", " + o.addressLine2 : ""}, ${o.town} ${o.postcode}`,
    "Items:", ...o.items.map((i) => `- ${i.quantity} x ${i.name}${i.optionName ? ` (${i.optionName})` : ""}`),
    `Total: ${gbp(o.totalPence)}`,
    o.dietaryNotes ? `Dietary/allergies: ${o.dietaryNotes}` : "", o.deliveryInstructions ? `Delivery notes: ${o.deliveryInstructions}` : "",
    o.orderNotes ? `Notes: ${o.orderNotes}` : "",
  ].filter(Boolean).join("\n");
  const waNumber = st.mobile ? st.mobile.replace(/\D/g, "").replace(/^0/, "44") : null;
  const waUrl = waNumber ? `https://wa.me/${waNumber}?text=${encodeURIComponent(orderText)}` : null;
  const mailUrl = st.email ? `mailto:${st.email}?subject=${encodeURIComponent(`Catering order ${o.reference}`)}&body=${encodeURIComponent(orderText)}` : null;
  const showSend = !o.isDemo && o.status !== "CANCELLED" && o.status !== "REJECTED" && o.status !== "COMPLETED";

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      {o.isDemo && <p className="mb-6 rounded-sm bg-crosta/30 p-3 font-semibold">TRAINING ORDER: sample data only.</p>}
      <p className="text-forno-soft">Order reference</p>
      <h1 className="font-display text-5xl font-medium tabular-nums">{o.reference}</h1>

      {sp.new && o.status === "AWAITING_CONFIRMATION" && <p className="mt-6 rounded-sm bg-farina p-4 text-lg" role="status">Thanks! We&apos;ve received your order and will check availability. You haven&apos;t been charged. We&apos;ll contact you at {o.customer.phone} or {o.customer.email}.</p>}
      {sp.new && o.status === "RECEIVED" && bank && <p className="mt-6 rounded-sm bg-basilico-soft p-4 text-lg" role="status">Thanks! Your order is placed. Please pay by bank transfer using the details below.{emailTransportName() !== "not configured" && <> We&apos;ve also emailed them to {o.customer.email}.</>} Keep this page or note your order reference.</p>}
      {sp.paid && o.paymentStatus !== "PAID" && <p className="mt-6 rounded-sm bg-farina p-4" role="status">We&apos;re confirming your payment with the bank. This page updates when it&apos;s confirmed. Refresh in a moment.</p>}
      {sp.cancelled && <p className="mt-6 rounded-sm bg-farina p-4" role="status">Payment was cancelled. Your order is saved. You can try again below.</p>}
      {sp.error && <p className="mt-6 rounded-sm bg-pomodoro/10 p-4 text-pomodoro" role="alert">{sp.error}</p>}

      {showSend && (waUrl || mailUrl) && (
        <section className={`mt-8 rounded-sm p-6 ${sp.new ? "border-2 border-pomodoro bg-white" : "bg-farina"}`}>
          <h2 className="font-display text-2xl font-medium">{sp.new ? "Important: send your order to us now" : "Send your order to the shop"}</h2>
          <p className="mt-2 text-forno-soft">Tap a button. Your full order opens ready to send, so just press send.</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            {waUrl && <a href={waUrl} target="_blank" rel="noopener" className="btn text-base text-white" style={{ backgroundColor: "#1f8f4e" }}>Send order on WhatsApp</a>}
            {mailUrl && <a href={mailUrl} className="btn btn-ghost text-base text-basilico">Send by email</a>}
          </div>
        </section>
      )}

      {awaitingPayment && (
        <section className="mt-8 border-2 border-basilico bg-white p-6">
          <h2 className="font-display text-3xl font-medium">Payment</h2>
          {holdLapsed && <p className="mt-2 font-medium text-pomodoro">The time to pay for this slot has passed. Please call us on {st.phone} before paying so we can check your slot is still free.</p>}
          {bank ? (
            st.bankDetails ? (
              <>
                <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-lg">
                  <dt className="text-forno-soft">Amount</dt><dd className="font-semibold">{gbp(o.totalPence)}</dd>
                  <dt className="text-forno-soft">Account name</dt><dd>{st.bankDetails.accountName}</dd>
                  <dt className="text-forno-soft">Sort code</dt><dd className="tabular-nums">{st.bankDetails.sortCode}</dd>
                  <dt className="text-forno-soft">Account number</dt><dd className="tabular-nums">{st.bankDetails.accountNumber}</dd>
                  {st.bankDetails.bankName && <><dt className="text-forno-soft">Bank</dt><dd>{st.bankDetails.bankName}</dd></>}
                  <dt className="text-forno-soft">Reference</dt><dd className="font-semibold tabular-nums">{o.reference}</dd>
                </dl>
                <p className="mt-4 text-sm text-forno-soft">
                  {o.holdExpiresAt && !holdLapsed && <>Please pay by {new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(o.holdExpiresAt)} to keep your slot. </>}
                  <strong>We will never change our bank details by email.</strong> If anyone asks you to pay a different account, call us on {st.phone} first.
                </p>
              </>
            ) : <p className="mt-3">We&apos;ll email you our bank details shortly.</p>
          ) : (
            <form action={payNow} className="mt-4"><input type="hidden" name="token" value={token} /><button className="btn btn-primary">Pay {gbp(o.totalPence)} securely</button></form>
          )}
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-display text-3xl font-medium">Progress</h2>
        <ol className="mt-5 space-y-0">
          {steps.map((step) => (
            <li key={step.key} className="flex gap-4 pb-5 last:pb-0">
              <span aria-hidden className={`mt-1 h-4 w-4 shrink-0 rounded-full border-2 ${step.state === "done" ? "border-basilico bg-basilico" : step.state === "current" ? "border-pomodoro bg-pomodoro" : "border-forno/25"}`} />
              <span className={step.state === "todo" ? "text-forno-soft" : step.state === "current" ? "font-semibold" : ""}>
                {step.label}{step.state === "current" && <span className="sr-only"> (current)</span>}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-forno-soft">Payment: {PAYMENT_LABELS[o.paymentStatus]}</p>
      </section>

      <section className="mt-10 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="font-display text-2xl font-medium">Delivery</h2>
          <p className="mt-3">{formatDateStr(o.deliveryDate)}<br />{o.slotLabel}</p>
          <p className="mt-3">{o.addressLine1}{o.addressLine2 && <><br />{o.addressLine2}</>}<br />{o.town} {o.postcode}</p>
          <p className="mt-3 text-forno-soft">{eventTypeLabel(o.eventType)}{o.guests ? `, ${o.guests} people` : ""}</p>
        </div>
        <div>
          <h2 className="font-display text-2xl font-medium">Your order</h2>
          <ul className="mt-3 divide-y divide-forno/10">
            {o.items.map((i) => <li key={i.id} className="flex justify-between gap-3 py-2"><span>{i.quantity} × {i.name}{i.optionName && <span className="text-forno-soft"> ({i.optionName})</span>}</span><span className="tabular-nums">{gbp(i.lineTotalPence)}</span></li>)}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-forno/15 pt-3 tabular-nums">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{gbp(o.subtotalPence)}</dd></div>
            {o.discountPence > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>−{gbp(o.discountPence)}</dd></div>}
            <div className="flex justify-between"><dt>Delivery</dt><dd>{gbp(o.deliveryFeePence)}</dd></div>
            <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{gbp(o.totalPence)}</dd></div>
          </dl>
        </div>
      </section>
      <p className="mt-12 text-forno-soft">Questions about your order? Call <a className="underline" href={`tel:${(st.phone ?? "").replace(/\s/g, "")}`}>{st.phone}</a>{st.mobile && <>, WhatsApp <a className="underline" href={`https://wa.me/${st.mobile.replace(/\D/g, "").replace(/^0/, "44")}`}>{st.mobile}</a></>} or email <a className="underline" href={`mailto:${st.email}`}>{st.email}</a> quoting {o.reference}. <Link href="/menu" className="underline">Back to the menu</Link>.</p>
    </div>
  );
}
