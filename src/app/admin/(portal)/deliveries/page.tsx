import Link from "next/link";
import { and, eq, notInArray } from "drizzle-orm";
import { db, s } from "@/db";
import { DELIVERY_STATUSES } from "@/db/schema";
import { adminAction, bool, str } from "@/lib/admin";
import { audit, requirePermission } from "@/lib/auth";
import { listOrders } from "@/lib/orders";
import { addDays, formatDateStr, londonDateStr } from "@/lib/time";
import { Card, Empty, PageHead, PaymentPill, StatusPill } from "@/components/admin/ui";
import { assignDriverAction } from "../orders/[id]/actions";

export const metadata = { title: "Deliveries" };
const LABEL: Record<string, string> = { UNASSIGNED: "Not assigned", SCHEDULED: "Scheduled", OUT_FOR_DELIVERY: "Out for delivery", DELIVERED: "Delivered", FAILED: "Failed" };

async function saveDriver(fd: FormData) {
  "use server";
  return adminAction("deliveries.manage", "/admin/deliveries", async (u) => {
    const name = str(fd, "name"); if (!name) throw new Error("Enter the driver's name.");
    const id = str(fd, "driverId");
    if (id) await db.update(s.drivers).set({ name, phone: str(fd, "phone") || null, active: bool(fd, "active") }).where(and(eq(s.drivers.id, id), eq(s.drivers.isDemo, u.trainingMode)));
    else await db.insert(s.drivers).values({ name, phone: str(fd, "phone") || null, isDemo: u.trainingMode });
    await audit(u.id, id ? "driver.update" : "driver.create", "driver", id || null, { name }, u.trainingMode);
    return id ? "Driver updated." : "Driver added.";
  });
}

export default async function Deliveries({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const user = await requirePermission("deliveries.manage");
  const sp = await searchParams;
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : londonDateStr();
  const orders = await listOrders(and(eq(s.orders.isDemo, user.trainingMode), eq(s.orders.deliveryDate, date), notInArray(s.orders.status, ["CANCELLED", "REJECTED"])));
  const drivers = await db.select().from(s.drivers).where(eq(s.drivers.isDemo, user.trainingMode));
  return (
    <>
      <PageHead title="Deliveries">
        <Link href={`/admin/deliveries?date=${addDays(date, -1)}`} className="btn btn-ghost">Previous day</Link>
        <Link href={`/admin/deliveries?date=${londonDateStr()}`} className="btn btn-ghost">Today</Link>
        <Link href={`/admin/deliveries?date=${addDays(date, 1)}`} className="btn btn-ghost">Next day</Link>
      </PageHead>
      <form className="mb-4 flex items-end gap-2"><div><label className="label" htmlFor="date">Date</label><input id="date" type="date" name="date" defaultValue={date} className="input" /></div><button className="btn btn-green">Show</button></form>
      <h2 className="mb-3 text-xl font-semibold">{formatDateStr(date)}</h2>
      {orders.length === 0 ? <Empty>No deliveries booked for this day.</Empty> : (
        <div className="space-y-3">
          {orders.map((o) => (
            <Card key={o.id}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-2xl font-semibold tabular-nums">{o.slotLabel}</p>
                  <p><Link href={`/admin/orders/${o.id}`} className="font-semibold underline">{o.reference}</Link> · {o.customer.organisation || o.customer.name} · <a href={`tel:${o.customer.phone}`} className="underline">{o.customer.phone}</a></p>
                  <p className="text-sm">{o.addressLine1}{o.addressLine2 ? `, ${o.addressLine2}` : ""}, {o.postcode}</p>
                  {o.deliveryInstructions && <p className="text-sm text-forno-soft">{o.deliveryInstructions}</p>}
                  <p className="mt-1 text-sm text-forno-soft">{o.items.reduce((a, i) => a + i.quantity, 0)} items</p>
                  <div className="mt-2 flex gap-1"><StatusPill s={o.status} /><PaymentPill s={o.paymentStatus} /></div>
                </div>
                <form action={assignDriverAction} className="flex flex-wrap items-end gap-2"><input type="hidden" name="id" value={o.id} /><input type="hidden" name="back" value={`/admin/deliveries?date=${date}`} />
                  <div><label className="label" htmlFor={`d-${o.id}`}>Driver</label><select id={`d-${o.id}`} name="driverId" defaultValue={o.assignment?.driverId ?? ""} className="input w-44"><option value="">Not assigned</option>{drivers.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
                  <div><label className="label" htmlFor={`s-${o.id}`}>Delivery</label><select id={`s-${o.id}`} name="deliveryStatus" defaultValue={o.assignment?.status ?? "UNASSIGNED"} className="input w-44">{DELIVERY_STATUSES.map((d) => <option key={d} value={d}>{LABEL[d]}</option>)}</select></div>
                  <button className="btn btn-green">Save</button>
                </form>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Card title="Drivers" className="mt-8">
        <ul className="space-y-2">
          {drivers.map((d) => (
            <li key={d.id}><form action={saveDriver} className="flex flex-wrap items-center gap-2"><input type="hidden" name="driverId" value={d.id} />
              <input name="name" defaultValue={d.name} className="input w-48" aria-label="Driver name" /><input name="phone" defaultValue={d.phone ?? ""} className="input w-40" aria-label="Driver phone" placeholder="Phone" />
              <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={d.active} className="h-4 w-4" /> Active</label>
              <button className="btn btn-ghost">Save</button></form></li>
          ))}
        </ul>
        <form action={saveDriver} className="mt-4 flex flex-wrap items-end gap-2 border-t border-forno/10 pt-4">
          <div><label className="label" htmlFor="nd">New driver</label><input id="nd" name="name" className="input w-48" placeholder="Name" /></div>
          <div><label className="label" htmlFor="np">Phone</label><input id="np" name="phone" className="input w-40" /></div>
          <button className="btn btn-green">Add driver</button>
        </form>
      </Card>
    </>
  );
}
