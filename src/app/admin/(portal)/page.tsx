import Link from "next/link";
import { and, eq, gte, inArray, isNotNull, notInArray, sql } from "drizzle-orm";
import { db, s } from "@/db";
import { requirePermission } from "@/lib/auth";
import { listOrders } from "@/lib/orders";
import { bankDetailsComplete, getSettings, onlineOrderingOpen } from "@/lib/settings";
import { emailTransportName } from "@/lib/email";
import { addDays, londonDateStr, londonToUtc } from "@/lib/time";
import { gbp } from "@/lib/money";
import { Card, PageHead, PaymentPill, Stat, StatusPill } from "@/components/admin/ui";

export const metadata = { title: "Dashboard" };

const ACTIVE = ["CANCELLED", "REJECTED"] as const;

export default async function Dashboard() {
  const user = await requirePermission("orders.view");
  const demo = user.trainingMode;
  const today = londonDateStr();
  const base = and(eq(s.orders.isDemo, demo), notInArray(s.orders.status, [...ACTIVE]));
  const count = async (cond: ReturnType<typeof and>) => Number((await db.select({ n: sql<number>`count(*)` }).from(s.orders).where(and(base, cond)))[0].n);

  const [todayN, upcomingN, awaitingConf, awaitingPay, paidUpcoming, preparing, outNow, completed] = await Promise.all([
    count(eq(s.orders.deliveryDate, today)),
    count(gte(s.orders.deliveryDate, today)),
    count(eq(s.orders.status, "AWAITING_CONFIRMATION")),
    count(and(eq(s.orders.status, "RECEIVED"), notInArray(s.orders.paymentStatus, ["PAID"]))),
    count(and(gte(s.orders.deliveryDate, today), eq(s.orders.paymentStatus, "PAID"))),
    count(inArray(s.orders.status, ["ACCEPTED", "PREPARING", "PAYMENT_CONFIRMED"])),
    count(inArray(s.orders.status, ["READY_FOR_DISPATCH", "OUT_FOR_DELIVERY"])),
    count(and(eq(s.orders.status, "COMPLETED"), gte(s.orders.deliveryDate, today.slice(0, 8) + "01"))),
  ]);

  const showMoney = user.permissions.has("reports.financial");
  let sales = { today: 0, week: 0, month: 0 };
  if (showMoney) {
    const sum = async (from: string) => Number((await db.select({ t: sql<number>`coalesce(sum(${s.orders.totalPence}),0)` }).from(s.orders)
      .where(and(eq(s.orders.isDemo, demo), eq(s.orders.paymentStatus, "PAID"), gte(s.orders.createdAt, londonToUtc(from, "00:00"))))) [0].t);
    sales = { today: await sum(today), week: await sum(addDays(today, -6)), month: await sum(today.slice(0, 8) + "01") };
  }

  const todays = await listOrders(and(base, eq(s.orders.deliveryDate, today)));
  const needsAction = await listOrders(and(eq(s.orders.isDemo, demo), inArray(s.orders.status, ["AWAITING_CONFIRMATION", "PAYMENT_CONFIRMED"])), { limit: 10 });

  // Owner setup checklist
  let checklist: { label: string; done: boolean; href: string }[] = [];
  if (user.role === "OWNER" && !demo) {
    const st = await getSettings();
    const [{ n: priced }] = await db.select({ n: sql<number>`count(distinct ${s.products.id})` }).from(s.products).innerJoin(s.productOptions, eq(s.productOptions.productId, s.products.id)).where(and(eq(s.products.published, true), isNotNull(s.productOptions.pricePence)));
    const [{ n: zones }] = await db.select({ n: sql<number>`count(*)` }).from(s.deliveryZones).where(and(eq(s.deliveryZones.active, true), isNotNull(s.deliveryZones.feePence)));
    const [{ n: slots }] = await db.select({ n: sql<number>`count(*)` }).from(s.deliverySlots).where(eq(s.deliverySlots.active, true));
    const [{ n: admins }] = await db.select({ n: sql<number>`count(*)` }).from(s.users).where(eq(s.users.role, "OPERATOR"));
    checklist = [
      { label: "Publish menu items with prices", done: Number(priced) > 0, href: "/admin/menu" },
      { label: "Set delivery zone fees", done: Number(zones) > 0, href: "/admin/schedule" },
      { label: "Add delivery days and time slots", done: Number(slots) > 0, href: "/admin/schedule" },
      { label: "Enter bank details for transfers", done: st.paymentMethod !== "bank_transfer" || bankDetailsComplete(st), href: "/admin/settings" },
      { label: "Connect email so customers get confirmations", done: ["smtp", "resend"].includes(emailTransportName()), href: "/admin/settings" },
      { label: "Create the operator account", done: Number(admins) > 0, href: "/admin/users" },
      { label: "Switch online ordering on", done: onlineOrderingOpen(st), href: "/admin/settings" },
    ];
  }

  return (
    <>
      <PageHead title={`Hello, ${user.name.split(" ")[0]}`}>
        <Link href="/admin/orders" className="btn btn-green">All orders</Link>
      </PageHead>

      {checklist.some((c) => !c.done) && (
        <Card title="Finish setting up" className="mb-6 border-l-4 border-crosta">
          <ul className="grid gap-2 sm:grid-cols-2">
            {checklist.map((c) => (
              <li key={c.label}><Link href={c.href} className="flex items-center gap-2 hover:underline"><span aria-hidden className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-xs ${c.done ? "bg-basilico text-white" : "border-2 border-forno/30"}`}>{c.done ? "✓" : ""}</span>{c.label}<span className="sr-only">{c.done ? " (done)" : " (to do)"}</span></Link></li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Deliveries today" value={todayN} href={`/admin/deliveries?date=${today}`} />
        <Stat label="Upcoming orders" value={upcomingN} href="/admin/orders?when=upcoming" />
        <Stat label="Need your confirmation" value={awaitingConf} href="/admin/orders?status=AWAITING_CONFIRMATION" tone={awaitingConf ? "alert" : undefined} />
        <Stat label="Awaiting payment" value={awaitingPay} href="/admin/orders?status=RECEIVED" />
        <Stat label="Paid, upcoming" value={paidUpcoming} href="/admin/orders?payment=PAID&when=upcoming" />
        <Stat label="Accepted / preparing" value={preparing} href="/admin/orders?status=PREPARING" />
        <Stat label="Ready / out for delivery" value={outNow} href="/admin/deliveries" />
        <Stat label="Completed this month" value={completed} href="/admin/orders?status=COMPLETED" />
      </div>

      {showMoney && (
        <div className="mt-3 grid grid-cols-3 gap-3">
          <Stat label="Paid sales today" value={gbp(sales.today)} />
          <Stat label="Last 7 days" value={gbp(sales.week)} />
          <Stat label="This month" value={gbp(sales.month)} />
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Needs action">
          {needsAction.length ? (
            <ul className="divide-y divide-forno/10">
              {needsAction.map((o) => (
                <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:underline">
                  <span><strong className="tabular-nums">{o.reference}</strong> · {o.customer.organisation || o.customer.name}<br /><span className="text-sm text-forno-soft">{o.deliveryDate} {o.slotLabel}</span></span>
                  <span className="flex gap-1"><StatusPill s={o.status} /></span>
                </Link></li>
              ))}
            </ul>
          ) : <p className="text-forno-soft">Nothing waiting. New paid orders and large orders to approve will appear here.</p>}
        </Card>
        <Card title="Today's deliveries">
          {todays.length ? (
            <ul className="divide-y divide-forno/10">
              {todays.map((o) => (
                <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:underline">
                  <span><strong>{o.slotLabel}</strong> · {o.reference}<br /><span className="text-sm text-forno-soft">{o.postcode} · {o.assignment?.driver?.name ?? "No driver yet"}</span></span>
                  <span className="flex gap-1"><StatusPill s={o.status} /><PaymentPill s={o.paymentStatus} /></span>
                </Link></li>
              ))}
            </ul>
          ) : <p className="text-forno-soft">No deliveries booked for today.</p>}
        </Card>
      </div>
    </>
  );
}
