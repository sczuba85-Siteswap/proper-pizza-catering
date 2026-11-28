import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, s } from "@/db";
import { requirePermission } from "@/lib/auth";
import { loadOrder } from "@/lib/orders";
import { eventTypeLabel, MANUAL_TRANSITIONS, statusLabel } from "@/lib/order-status";
import { DELIVERY_STATUSES, ORDER_STATUSES } from "@/db/schema";
import { gbp, penceToPounds } from "@/lib/money";
import { formatDateStr, formatLondon } from "@/lib/time";
import { Card, PageHead, PaymentPill, StatusPill } from "@/components/admin/ui";
import { addNoteAction, approveAction, assignDriverAction, extendHoldAction, recordPaymentAction, refundAction, rejectAction, setStatusAction } from "./actions";

export const metadata = { title: "Order" };

const DELIVERY_LABEL: Record<string, string> = { UNASSIGNED: "Not assigned", SCHEDULED: "Scheduled", OUT_FOR_DELIVERY: "Out for delivery", DELIVERED: "Delivered", FAILED: "Delivery failed" };

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("orders.view");
  const { id } = await params;
  const o = await loadOrder(id);
  if (!o) notFound();
  const can = (p: Parameters<typeof user.permissions.has>[0]) => user.permissions.has(p);
  const showCustomer = can("customers.view");
  const drivers = await db.select().from(s.drivers).where(eq(s.drivers.isDemo, o.isDemo));
  const next = MANUAL_TRANSITIONS[o.status] ?? [];
  const paid = o.payments.find((p) => p.status === "PAID" || p.status === "PARTIALLY_REFUNDED");
  const refunded = o.payments.flatMap((p) => p.refunds).reduce((a, r) => a + r.amountPence, 0);
  const wrongMode = o.isDemo !== user.trainingMode;

  return (
    <>
      {o.isDemo && <p className="mb-4 rounded-sm bg-crosta/40 px-4 py-2 font-semibold">TRAINING ORDER: sample data. Nothing here is charged, emailed or delivered.</p>}
      {wrongMode && <p className="mb-4 rounded-sm bg-pomodoro/10 px-4 py-2 font-medium text-pomodoro">{o.isDemo ? "Switch to training mode to practise on this order." : "Exit training mode to work on this real order."}</p>}
      <PageHead title={o.reference} back={{ href: "/admin/orders", label: "All orders" }}>
        <Link href={`/admin/orders/${o.id}/docket`} className="btn btn-green" target="_blank">Print kitchen docket</Link>
        {can("orders.export") && <a href={`/admin/orders/export?id=${o.id}`} className="btn btn-ghost">Download</a>}
      </PageHead>
      <div className="mb-6 flex flex-wrap items-center gap-2"><StatusPill s={o.status} /><PaymentPill s={o.paymentStatus} />
        {o.requiresManualConfirmation && <span className="text-sm text-forno-soft">Large order: manual confirmation</span>}
        {o.holdExpiresAt && o.paymentStatus !== "PAID" && <span className="text-sm text-forno-soft">Slot held until {formatLondon(o.holdExpiresAt)}</span>}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          {/* What to do next */}
          {!wrongMode && can("orders.manage") && (
            <Card title="What to do next" className="border-l-4 border-pomodoro">
              {o.status === "AWAITING_CONFIRMATION" ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <form action={approveAction} className="space-y-2"><input type="hidden" name="id" value={o.id} />
                    <p className="text-sm">Can you make and deliver this order at the time chosen? Approving sends the customer the bank details.</p>
                    <textarea name="note" className="input" rows={2} placeholder="Optional message to the customer" />
                    <button className="btn btn-green">Approve order</button></form>
                  <form action={rejectAction} className="space-y-2"><input type="hidden" name="id" value={o.id} />
                    <p className="text-sm">Can&apos;t do it? Tell the customer why, and suggest another date if you can.</p>
                    <textarea name="note" className="input" rows={2} placeholder="Reason (sent to the customer)" required />
                    <button className="btn btn-ghost text-pomodoro">Decline order</button></form>
                </div>
              ) : o.status === "RECEIVED" && o.paymentStatus !== "PAID" ? (
                <div className="space-y-4">
                  <p>Waiting for the customer&apos;s bank transfer of <strong>{gbp(o.totalPence)}</strong> with reference <strong>{o.reference}</strong>. Check your bank, then record it here.</p>
                  {can("payments.record") ? (
                    <form action={recordPaymentAction} className="flex flex-wrap items-end gap-3"><input type="hidden" name="id" value={o.id} />
                      <div><label className="label" htmlFor="amount">Amount received (£)</label><input id="amount" name="amount" defaultValue={penceToPounds(o.totalPence)} className="input w-32" inputMode="decimal" /></div>
                      <div><label className="label" htmlFor="reference">Bank reference (optional)</label><input id="reference" name="reference" className="input w-56" /></div>
                      <button className="btn btn-green">Mark payment received</button>
                    </form>
                  ) : <p className="text-sm text-forno-soft">Ask the owner to record the payment.</p>}
                  <form action={extendHoldAction} className="flex flex-wrap items-end gap-3 border-t border-forno/10 pt-4"><input type="hidden" name="id" value={o.id} />
                    <div><label className="label" htmlFor="hours">Hold the slot for another</label><select id="hours" name="hours" className="input w-40"><option value="24">24 hours</option><option value="48">48 hours</option><option value="72">3 days</option></select></div>
                    <button className="btn btn-ghost">Extend hold</button>
                  </form>
                </div>
              ) : next.length ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {next.map((to) => (
                      <form key={to} action={setStatusAction} className="contents">
                        <input type="hidden" name="id" value={o.id} /><input type="hidden" name="to" value={to} />
                        <input type="hidden" name="note" value="" />
                        <button className={to === "CANCELLED" ? "btn btn-ghost text-pomodoro" : "btn btn-green"}>
                          {to === "CANCELLED" ? "Cancel order" : `Mark as ${statusLabel(to).toLowerCase()}`}
                        </button>
                      </form>
                    ))}
                  </div>
                  <details className="text-sm">
                    <summary className="cursor-pointer text-forno-soft underline">Add a message or update without emailing the customer</summary>
                    <form action={setStatusAction} className="mt-3 flex flex-wrap items-end gap-2"><input type="hidden" name="id" value={o.id} />
                      <select name="to" className="input w-56" aria-label="New status">{next.map((to) => <option key={to} value={to}>{statusLabel(to)}</option>)}</select>
                      <input name="note" className="input min-w-64 flex-1" placeholder="Message (sent for accepted, out for delivery, completed or cancelled)" aria-label="Message" />
                      <label className="flex items-center gap-2"><input type="checkbox" name="notify" value="off" className="h-4 w-4" /> Don&apos;t email the customer</label>
                      <button className="btn btn-ghost">Update</button>
                    </form>
                  </details>
                  {o.paymentStatus === "PAID" && <p className="text-sm text-forno-soft">Cancelling a paid order doesn&apos;t refund it. Refunds are done by the owner.</p>}
                </div>
              ) : <p className="text-forno-soft">This order is {statusLabel(o.status).toLowerCase()}. No further steps.</p>}
            </Card>
          )}

          <Card title="Items">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-forno/10">
                {o.items.map((i) => (
                  <tr key={i.id}><td className="py-2 pr-3 text-lg font-semibold tabular-nums">{i.quantity}×</td><td className="py-2">{i.name}{i.optionName && <span className="text-forno-soft"> ({i.optionName})</span>}</td><td className="py-2 text-right tabular-nums">{gbp(i.unitPricePence)}</td><td className="py-2 text-right tabular-nums">{gbp(i.lineTotalPence)}</td></tr>
                ))}
              </tbody>
            </table>
            <dl className="mt-3 ml-auto max-w-xs space-y-1 text-sm tabular-nums">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{gbp(o.subtotalPence)}</dd></div>
              {o.discountPence > 0 && <div className="flex justify-between"><dt>Discount {o.discountCode}</dt><dd>−{gbp(o.discountPence)}</dd></div>}
              <div className="flex justify-between"><dt>Delivery{o.zone ? ` (${o.zone.name})` : ""}</dt><dd>{gbp(o.deliveryFeePence)}</dd></div>
              <div className="flex justify-between border-t border-forno/15 pt-1 text-base font-semibold"><dt>Total</dt><dd>{gbp(o.totalPence)}</dd></div>
            </dl>
            {(o.dietaryNotes || o.orderNotes) && (
              <div className="mt-4 space-y-2">
                {o.dietaryNotes && <p className="rounded-sm bg-pomodoro/10 p-3 text-sm"><strong>Dietary / allergens:</strong> {o.dietaryNotes}</p>}
                {o.orderNotes && <p className="rounded-sm bg-farina p-3 text-sm"><strong>Customer notes:</strong> {o.orderNotes}</p>}
              </div>
            )}
          </Card>

          <Card title="Internal notes">
            <ul className="space-y-3 text-sm">
              {o.notes.length === 0 && <li className="text-forno-soft">No notes yet. Notes are only seen by staff.</li>}
              {o.notes.map((n) => <li key={n.id} className="rounded-sm bg-farina/60 p-3"><p className="whitespace-pre-line">{n.body}</p><p className="mt-1 text-xs text-forno-soft">{n.user?.name ?? "System"}, {formatLondon(n.createdAt)}</p></li>)}
            </ul>
            {!wrongMode && can("orders.manage") && (
              <form action={addNoteAction} className="mt-4 space-y-2"><input type="hidden" name="id" value={o.id} /><textarea name="body" className="input" rows={2} placeholder="Add a note for the team" /><button className="btn btn-ghost">Add note</button></form>
            )}
          </Card>

          <Card title="History">
            <ol className="space-y-2 text-sm">
              {o.events.slice().sort((a, b) => +a.createdAt - +b.createdAt || ORDER_STATUSES.indexOf(a.status) - ORDER_STATUSES.indexOf(b.status)).map((e) => (
                <li key={e.id}><span className="font-medium">{statusLabel(e.status)}</span>, {formatLondon(e.createdAt)}{e.user ? ` by ${e.user.name}` : ""}{e.note && <><br /><span className="text-forno-soft">{e.note}</span></>}</li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Delivery">
            <p className="text-lg font-semibold">{formatDateStr(o.deliveryDate)}<br />{o.slotLabel}</p>
            <p className="mt-2">{o.addressLine1}{o.addressLine2 && <><br />{o.addressLine2}</>}<br />{o.town} {o.postcode}</p>
            {o.deliveryInstructions && <p className="mt-2 rounded-sm bg-farina p-3 text-sm"><strong>Instructions:</strong> {o.deliveryInstructions}</p>}
            <a className="mt-2 inline-block text-sm underline" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${o.addressLine1}, ${o.postcode}`)}`} target="_blank" rel="noopener">Open in Google Maps</a>
            {can("deliveries.manage") && !wrongMode && (
              <form action={assignDriverAction} className="mt-4 space-y-3 border-t border-forno/10 pt-4"><input type="hidden" name="id" value={o.id} />
                <div><label className="label" htmlFor="driverId">Driver</label>
                  <select id="driverId" name="driverId" defaultValue={o.assignment?.driverId ?? ""} className="input"><option value="">Not assigned</option>{drivers.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
                  {drivers.length === 0 && <p className="hint">Add drivers on the <Link className="underline" href="/admin/deliveries">Deliveries</Link> page.</p>}</div>
                <div><label className="label" htmlFor="deliveryStatus">Delivery status</label>
                  <select id="deliveryStatus" name="deliveryStatus" defaultValue={o.assignment?.status ?? "UNASSIGNED"} className="input">{DELIVERY_STATUSES.map((d) => <option key={d} value={d}>{DELIVERY_LABEL[d]}</option>)}</select></div>
                <input name="notes" defaultValue={o.assignment?.notes ?? ""} className="input" placeholder="Note for the driver" />
                <button className="btn btn-green">Save delivery</button>
              </form>
            )}
          </Card>

          <Card title="Customer">
            {showCustomer ? (
              <>
                <p className="font-semibold">{o.customer.name}</p>
                {o.customer.organisation && <p>{o.customer.organisation}</p>}
                <p className="mt-2"><a className="underline" href={`tel:${o.customer.phone}`}>{o.customer.phone}</a><br /><a className="underline" href={`mailto:${o.customer.email}`}>{o.customer.email}</a></p>
                <p className="mt-2 text-sm text-forno-soft">{eventTypeLabel(o.eventType)}{o.guests ? `, ${o.guests} people` : ""}</p>
                <Link href={`/admin/customers/${o.customer.id}`} className="mt-2 inline-block text-sm underline">Order history</Link>
              </>
            ) : <p className="text-forno-soft">You don&apos;t have access to customer details.</p>}
          </Card>

          <Card title="Payment">
            <p><PaymentPill s={o.paymentStatus} /></p>
            <ul className="mt-3 space-y-2 text-sm">
              {o.payments.map((p) => (
                <li key={p.id}>{p.method === "bank_transfer" ? "Bank transfer" : "Card (Stripe)"}: {gbp(p.amountPence)}, {p.status.toLowerCase()}{p.reference && <>, ref {p.reference}</>}
                  {p.stripePaymentIntentId && <><br /><span className="text-xs text-forno-soft">Stripe {p.stripePaymentIntentId}</span></>}
                  <br /><span className="text-xs text-forno-soft">{formatLondon(p.createdAt)}</span>
                  {p.refunds.map((r) => <span key={r.id} className="block text-xs">Refund {gbp(r.amountPence)}: {r.reason}</span>)}
                </li>
              ))}
              {o.payments.length === 0 && <li className="text-forno-soft">No payment yet.</li>}
            </ul>
            {can("payments.refund") && !wrongMode && (paid || o.isDemo) && refunded < (paid?.amountPence ?? o.totalPence) && (
              <details className="mt-4 border-t border-forno/10 pt-4">
                <summary className="cursor-pointer font-semibold text-pomodoro">Refund</summary>
                <form action={refundAction} className="mt-3 space-y-2"><input type="hidden" name="id" value={o.id} />
                  <p className="text-sm text-forno-soft">{paid?.method === "bank_transfer" || o.isDemo ? "Send the refund from your bank first, then record it here. The customer gets an email." : "This sends a refund through Stripe."}</p>
                  <div><label className="label" htmlFor="ramount">Amount (£)</label><input id="ramount" name="amount" defaultValue={penceToPounds((paid?.amountPence ?? o.totalPence) - refunded)} className="input" inputMode="decimal" /></div>
                  <div><label className="label" htmlFor="reason">Reason</label><input id="reason" name="reason" className="input" required /></div>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirm" className="h-4 w-4" /> I confirm this refund</label>
                  <button className="btn btn-primary">Record refund</button>
                </form>
              </details>
            )}
            {!can("payments.refund") && o.paymentStatus === "PAID" && <p className="mt-3 text-sm text-forno-soft">Refunds are handled by the owner. Add a note and let them know.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
