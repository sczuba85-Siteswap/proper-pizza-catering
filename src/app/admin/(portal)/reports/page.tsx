import { and, desc, eq, gte, inArray, notInArray, sql } from "drizzle-orm";
import { db, s } from "@/db";
import { requirePermission } from "@/lib/auth";
import { EVENT_TYPES } from "@/lib/order-status";
import { gbp } from "@/lib/money";
import { addDays, londonDateStr } from "@/lib/time";
import { Card, PageHead, Stat } from "@/components/admin/ui";

export const metadata = { title: "Reports" };

export default async function Reports() {
  const user = await requirePermission("reports.operational");
  const money = user.permissions.has("reports.financial");
  const demo = user.trainingMode;
  const today = londonDateStr();
  const live = and(eq(s.orders.isDemo, demo), notInArray(s.orders.status, ["CANCELLED", "REJECTED"]));
  const paid = and(eq(s.orders.isDemo, demo), inArray(s.orders.paymentStatus, ["PAID", "PARTIALLY_REFUNDED"]));

  // Grouped by delivery date (when the catering happens)
  const group = async (fmt: string, from: string) => db.select({
    k: sql<string>`date_format(${s.orders.deliveryDate}, ${fmt})`, n: sql<number>`count(*)`,
    total: sql<number>`coalesce(sum(case when ${s.orders.paymentStatus} in ('PAID','PARTIALLY_REFUNDED') then ${s.orders.totalPence} else 0 end),0)`,
  }).from(s.orders).where(and(live, gte(s.orders.deliveryDate, from))).groupBy(sql`1`).orderBy(desc(sql`1`));

  const [daily, weekly, monthly] = await Promise.all([group("%Y-%m-%d", addDays(today, -13)), group("%x week %v", addDays(today, -7 * 8)), group("%Y-%m", addDays(today, -365))]);
  const [tot] = await db.select({ n: sql<number>`count(*)`, sum: sql<number>`coalesce(sum(${s.orders.totalPence}),0)` }).from(s.orders).where(and(paid, gte(s.orders.deliveryDate, addDays(today, -90))));
  const aov = Number(tot.n) ? Math.round(Number(tot.sum) / Number(tot.n)) : 0;

  const popular = await db.select({ name: s.orderItems.name, qty: sql<number>`sum(${s.orderItems.quantity})`, rev: sql<number>`sum(${s.orderItems.lineTotalPence})` })
    .from(s.orderItems).innerJoin(s.orders, eq(s.orderItems.orderId, s.orders.id)).where(and(live, gte(s.orders.deliveryDate, addDays(today, -90))))
    .groupBy(s.orderItems.name).orderBy(desc(sql`2`)).limit(10);

  const corporate = EVENT_TYPES.filter((e) => e.group === "corporate").map((e) => e.value) as string[];
  const enq = await db.select({ t: s.enquiries.eventType, n: sql<number>`count(*)` }).from(s.enquiries).where(and(eq(s.enquiries.isDemo, demo), gte(s.enquiries.createdAt, new Date(Date.now() - 90 * 864e5)))).groupBy(s.enquiries.eventType);
  const ord = await db.select({ t: s.orders.eventType, n: sql<number>`count(*)` }).from(s.orders).where(and(live, gte(s.orders.deliveryDate, addDays(today, -90)))).groupBy(s.orders.eventType);
  const split = (rows: { t: string; n: number }[]) => rows.reduce((a, r) => (corporate.includes(r.t) ? { ...a, c: a.c + Number(r.n) } : { ...a, p: a.p + Number(r.n) }), { c: 0, p: 0 });
  const e = split(enq), o = split(ord);

  const Table = ({ rows, label }: { rows: { k: string; n: number; total: number }[]; label: string }) => (
    <table className="w-full text-sm">
      <thead className="text-left text-forno-soft"><tr><th className="py-1">{label}</th><th className="py-1 text-right">Orders</th>{money && <th className="py-1 text-right">Paid sales</th>}</tr></thead>
      <tbody className="divide-y divide-forno/8">{rows.length === 0 ? <tr><td colSpan={3} className="py-2 text-forno-soft">No orders yet.</td></tr> : rows.map((r) => <tr key={r.k}><td className="py-1.5">{r.k}</td><td className="py-1.5 text-right tabular-nums">{Number(r.n)}</td>{money && <td className="py-1.5 text-right tabular-nums">{gbp(Number(r.total))}</td>}</tr>)}</tbody>
    </table>
  );

  return (
    <>
      <PageHead title="Reports" />
      <p className="mb-4 text-sm text-forno-soft">Figures are by delivery date and leave out cancelled orders{demo ? ". Training mode: sample data only." : "."}</p>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Paid orders (last 90 days)" value={Number(tot.n)} />
        {money && <Stat label="Paid sales (last 90 days)" value={gbp(Number(tot.sum))} />}
        {money && <Stat label="Average order value" value={gbp(aov)} />}
        <Stat label="Corporate vs private orders" value={`${o.c} / ${o.p}`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Daily (last 14 days)"><Table rows={daily} label="Day" /></Card>
        <Card title="Weekly (last 8 weeks)"><Table rows={weekly} label="Week" /></Card>
        <Card title="Monthly (last 12 months)"><Table rows={monthly} label="Month" /></Card>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Most popular items (last 90 days)">
          <ol className="space-y-1 text-sm">{popular.length === 0 && <li className="text-forno-soft">No orders yet.</li>}{popular.map((p, i) => <li key={p.name} className="flex justify-between gap-2"><span>{i + 1}. {p.name}</span><span className="tabular-nums">{Number(p.qty)} sold{money ? ` · ${gbp(Number(p.rev))}` : ""}</span></li>)}</ol>
        </Card>
        <Card title="Corporate vs private enquiries (last 90 days)">
          <p className="text-sm">Corporate and education: <strong>{e.c}</strong> enquiries, <strong>{o.c}</strong> orders</p>
          <p className="mt-1 text-sm">Private, community and celebrations: <strong>{e.p}</strong> enquiries, <strong>{o.p}</strong> orders</p>
        </Card>
      </div>
    </>
  );
}
