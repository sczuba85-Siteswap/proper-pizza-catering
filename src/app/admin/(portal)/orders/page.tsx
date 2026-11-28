import Link from "next/link";
import { and, desc, asc, eq, gte, lte, like, or, type SQL } from "drizzle-orm";
import { db, s } from "@/db";
import { ORDER_STATUSES, PAYMENT_STATUSES, type OrderStatus, type PaymentStatus } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { statusLabel, PAYMENT_LABELS } from "@/lib/order-status";
import { gbp } from "@/lib/money";
import { londonDateStr, formatLondon } from "@/lib/time";
import { Empty, PageHead, PaymentPill, StatusPill } from "@/components/admin/ui";

export const metadata = { title: "Orders" };

type SP = { q?: string; status?: string; payment?: string; from?: string; to?: string; when?: string; page?: string };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requirePermission("orders.view");
  const sp = await searchParams;
  const conds: SQL[] = [eq(s.orders.isDemo, user.trainingMode)];
  const today = londonDateStr();
  if (sp.status && (ORDER_STATUSES as readonly string[]).includes(sp.status)) conds.push(eq(s.orders.status, sp.status as OrderStatus));
  if (sp.payment && (PAYMENT_STATUSES as readonly string[]).includes(sp.payment)) conds.push(eq(s.orders.paymentStatus, sp.payment as PaymentStatus));
  if (sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)) conds.push(gte(s.orders.deliveryDate, sp.from));
  if (sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)) conds.push(lte(s.orders.deliveryDate, sp.to));
  if (sp.when === "upcoming") conds.push(gte(s.orders.deliveryDate, today));
  if (sp.q?.trim()) {
    const q = `%${sp.q.trim().replace(/[%_]/g, "")}%`;
    conds.push(or(like(s.orders.reference, q), like(s.customers.name, q), like(s.customers.email, q), like(s.customers.organisation, q), like(s.orders.postcode, q), like(s.customers.phone, q))!);
  }
  const page = Math.max(1, parseInt(sp.page ?? "1") || 1);
  const rows = await db.select({ o: s.orders, c: s.customers }).from(s.orders).innerJoin(s.customers, eq(s.orders.customerId, s.customers.id))
    .where(and(...conds)).orderBy(sp.when === "upcoming" ? asc(s.orders.deliveryStart) : desc(s.orders.createdAt)).limit(51).offset((page - 1) * 50);
  const more = rows.length > 50;
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "page") as [string, string][]);

  return (
    <>
      <PageHead title="Orders">
        {user.permissions.has("orders.export") && <a href={`/admin/orders/export?${qs}`} className="btn btn-ghost text-basilico">Download CSV</a>}
      </PageHead>
      <form className="mb-5 grid gap-3 rounded-sm bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6" role="search">
        <div className="lg:col-span-2"><label className="label" htmlFor="q">Search</label><input id="q" name="q" defaultValue={sp.q} placeholder="Reference, name, email, postcode" className="input" /></div>
        <div><label className="label" htmlFor="status">Status</label><select id="status" name="status" defaultValue={sp.status ?? ""} className="input"><option value="">Any</option>{ORDER_STATUSES.map((x) => <option key={x} value={x}>{statusLabel(x)}</option>)}</select></div>
        <div><label className="label" htmlFor="payment">Payment</label><select id="payment" name="payment" defaultValue={sp.payment ?? ""} className="input"><option value="">Any</option>{PAYMENT_STATUSES.map((x) => <option key={x} value={x}>{PAYMENT_LABELS[x]}</option>)}</select></div>
        <div><label className="label" htmlFor="from">Delivery from</label><input id="from" type="date" name="from" defaultValue={sp.from} className="input" /></div>
        <div><label className="label" htmlFor="to">Delivery to</label><input id="to" type="date" name="to" defaultValue={sp.to} className="input" /></div>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-6"><button className="btn btn-green">Filter</button><Link href="/admin/orders" className="btn btn-ghost">Clear</Link><Link href="/admin/orders?when=upcoming" className="btn btn-ghost">Upcoming only</Link></div>
      </form>
      {rows.length === 0 ? <Empty>No orders match. {user.trainingMode ? "You're in training mode, so only sample orders are shown." : ""}</Empty> : (
        <div className="overflow-x-auto rounded-sm bg-white shadow-sm">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-forno/10 bg-farina/60 text-xs text-forno-soft"><tr>
              <th className="px-4 py-3">Reference</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Delivery</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3">Placed</th>
            </tr></thead>
            <tbody className="divide-y divide-forno/8">
              {rows.slice(0, 50).map(({ o, c }) => (
                <tr key={o.id} className="hover:bg-farina/40">
                  <td className="px-4 py-3"><Link href={`/admin/orders/${o.id}`} className="font-semibold tabular-nums underline">{o.reference}</Link></td>
                  <td className="px-4 py-3">{c.organisation || c.name}<br /><span className="text-xs text-forno-soft">{c.organisation ? c.name : c.email}</span></td>
                  <td className="px-4 py-3 tabular-nums">{o.deliveryDate}<br /><span className="text-xs text-forno-soft">{o.slotLabel} · {o.postcode}</span></td>
                  <td className="px-4 py-3"><StatusPill s={o.status} /></td>
                  <td className="px-4 py-3"><PaymentPill s={o.paymentStatus} /></td>
                  <td className="px-4 py-3 text-right tabular-nums">{gbp(o.totalPence)}</td>
                  <td className="px-4 py-3 text-xs text-forno-soft">{formatLondon(o.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 flex gap-3">
        {page > 1 && <Link className="underline" href={`/admin/orders?${qs}&page=${page - 1}`}>Previous</Link>}
        {more && <Link className="underline" href={`/admin/orders?${qs}&page=${page + 1}`}>Next</Link>}
      </div>
    </>
  );
}
