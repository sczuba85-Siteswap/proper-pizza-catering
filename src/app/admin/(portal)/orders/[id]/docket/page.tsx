import { notFound } from "next/navigation";
import { requirePermission, audit } from "@/lib/auth";
import { loadOrder } from "@/lib/orders";
import { eventTypeLabel } from "@/lib/order-status";
import { formatDateStr, formatLondon } from "@/lib/time";
import { PrintButton } from "./print-button";

export const metadata = { title: "Kitchen docket" };

export default async function Docket({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("orders.view");
  const o = await loadOrder((await params).id);
  if (!o) notFound();
  await audit(user.id, "order.docket_printed", "order", o.id, null, o.isDemo);
  const totalItems = o.items.reduce((a, i) => a + i.quantity, 0);
  return (
    <div className="mx-auto max-w-[720px] bg-white p-8 text-black print:max-w-none print:p-0">
      <div className="no-print mb-6 flex gap-3"><PrintButton /><a href={`/admin/orders/${o.id}`} className="btn btn-ghost">Back to order</a></div>
      {o.isDemo && <p className="mb-3 border-4 border-black p-2 text-center text-xl font-black">TRAINING — DO NOT MAKE</p>}
      <header className="flex items-start justify-between border-b-4 border-black pb-3">
        <div><p className="text-sm font-bold">PROPER PIZZA CATERING: KITCHEN DOCKET</p><p className="text-4xl font-black tabular-nums">{o.reference}</p></div>
        <div className="text-right"><p className="text-2xl font-black">{o.slotLabel}</p><p className="text-lg font-bold">{formatDateStr(o.deliveryDate, { weekday: "short", day: "numeric", month: "short" })}</p></div>
      </header>
      {o.dietaryNotes && <div className="mt-4 border-4 border-black p-3"><p className="text-sm font-black">⚠ ALLERGENS / DIETARY</p><p className="text-xl font-bold">{o.dietaryNotes}</p></div>}
      <table className="mt-4 w-full text-xl">
        <tbody>
          {o.items.map((i) => (
            <tr key={i.id} className="border-b-2 border-black/30"><td className="w-20 py-2 text-3xl font-black tabular-nums">{i.quantity}</td><td className="py-2 font-bold">{i.name}{i.optionName && <span className="font-normal"> ({i.optionName})</span>}</td><td className="w-12 text-right"><span className="inline-block h-7 w-7 border-2 border-black" aria-label="tick box" /></td></tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-right font-bold">{totalItems} items in total</p>
      {o.orderNotes && <p className="mt-4 border-2 border-black p-3 text-lg"><strong>Notes:</strong> {o.orderNotes}</p>}
      {o.notes.length > 0 && <div className="mt-3 text-base"><strong>Staff notes:</strong>{o.notes.map((n) => <p key={n.id}>• {n.body}</p>)}</div>}
      <section className="mt-6 border-t-4 border-black pt-3 text-lg">
        <p className="font-black">DELIVER TO</p>
        <p>{o.customer.name}{o.customer.organisation ? `, ${o.customer.organisation}` : ""} · {o.customer.phone}</p>
        <p>{o.addressLine1}{o.addressLine2 ? `, ${o.addressLine2}` : ""}, {o.town} {o.postcode}</p>
        {o.deliveryInstructions && <p className="mt-1 font-bold">{o.deliveryInstructions}</p>}
        <p className="mt-1">Driver: {o.assignment?.driver?.name ?? "________________"}</p>
        <p className="mt-1 text-sm">{eventTypeLabel(o.eventType)}{o.guests ? ` · ${o.guests} people` : ""} · Payment: {o.paymentStatus === "PAID" ? "PAID" : "NOT PAID — check before dispatch"}</p>
      </section>
      <p className="mt-4 text-xs">Printed {formatLondon(new Date())} by {user.name}</p>
    </div>
  );
}
