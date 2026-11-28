import Link from "next/link";
import { and, desc, eq, like, or, sql } from "drizzle-orm";
import { db, s } from "@/db";
import { requirePermission } from "@/lib/auth";
import { gbp } from "@/lib/money";
import { Empty, PageHead } from "@/components/admin/ui";

export const metadata = { title: "Customers" };

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requirePermission("customers.view");
  const { q } = await searchParams;
  const conds = [eq(s.customers.isDemo, user.trainingMode)];
  if (q?.trim()) { const t = `%${q.trim().replace(/[%_]/g, "")}%`; conds.push(or(like(s.customers.name, t), like(s.customers.email, t), like(s.customers.organisation, t), like(s.customers.phone, t))!); }
  const rows = await db.select({ c: s.customers, orders: sql<number>`count(${s.orders.id})`, spent: sql<number>`coalesce(sum(case when ${s.orders.paymentStatus} = 'PAID' then ${s.orders.totalPence} else 0 end),0)`, last: sql<string>`max(${s.orders.deliveryDate})` })
    .from(s.customers).leftJoin(s.orders, eq(s.orders.customerId, s.customers.id)).where(and(...conds)).groupBy(s.customers.id).orderBy(desc(sql`max(${s.orders.createdAt})`)).limit(200);
  const money = user.permissions.has("reports.financial");
  return (
    <>
      <PageHead title="Customers" />
      <form className="mb-4 flex gap-2" role="search"><input name="q" defaultValue={q} className="input max-w-sm" placeholder="Name, email, company, phone" aria-label="Search customers" /><button className="btn btn-green">Search</button></form>
      {rows.length === 0 ? <Empty>No customers yet.</Empty> : (
        <div className="overflow-x-auto rounded-sm bg-white shadow-sm"><table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-forno/10 bg-farina/60 text-xs text-forno-soft"><tr><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Orders</th>{money && <th className="px-4 py-3 text-right">Paid total</th>}<th className="px-4 py-3">Last delivery</th></tr></thead>
          <tbody className="divide-y divide-forno/8">{rows.map((r) => (
            <tr key={r.c.id}><td className="px-4 py-3"><Link className="font-semibold underline" href={`/admin/customers/${r.c.id}`}>{r.c.name}</Link>{r.c.organisation && <><br /><span className="text-xs text-forno-soft">{r.c.organisation}</span></>}</td>
              <td className="px-4 py-3">{r.c.email}<br /><span className="text-xs">{r.c.phone}</span></td><td className="px-4 py-3">{Number(r.orders)}</td>
              {money && <td className="px-4 py-3 text-right tabular-nums">{gbp(Number(r.spent))}</td>}<td className="px-4 py-3">{r.last ?? "—"}</td></tr>
          ))}</tbody></table></div>
      )}
    </>
  );
}
