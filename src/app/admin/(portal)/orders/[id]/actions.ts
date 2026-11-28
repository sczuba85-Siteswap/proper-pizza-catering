"use server";
import { eq } from "drizzle-orm";
import { db, s } from "@/db";
import { ORDER_STATUSES, DELIVERY_STATUSES, type OrderStatus } from "@/db/schema";
import { adminAction, str, int } from "@/lib/admin";
import { approveOrder, changeStatus, loadOrder, recordBankPayment, refundOrder } from "@/lib/orders";
import { audit, type AdminUser } from "@/lib/auth";
import { parsePounds } from "@/lib/money";

async function getOrderFor(user: AdminUser, id: string) {
  const o = await loadOrder(id);
  if (!o) throw new Error("Order not found.");
  if (o.isDemo !== user.trainingMode)
    throw new Error(o.isDemo ? "This is a training order. Switch to training mode to work on it." : "You're in training mode. Exit training mode to work on real orders.");
  return o;
}
const back = (id: string) => `/admin/orders/${id}`;

export async function setStatusAction(fd: FormData) {
  const id = str(fd, "id");
  return adminAction("orders.manage", back(id), async (u) => {
    await getOrderFor(u, id);
    const to = str(fd, "to") as OrderStatus;
    if (!(ORDER_STATUSES as readonly string[]).includes(to)) throw new Error("Unknown status");
    await changeStatus(id, to, u.id, str(fd, "note") || undefined, fd.get("notify") !== "off");
    return "Order updated.";
  });
}

export async function approveAction(fd: FormData) {
  const id = str(fd, "id");
  return adminAction("orders.manage", back(id), async (u) => { await getOrderFor(u, id); await approveOrder(id, u.id, str(fd, "note") || undefined); return "Approved. The customer has been sent payment details."; });
}

export async function rejectAction(fd: FormData) {
  const id = str(fd, "id");
  return adminAction("orders.manage", back(id), async (u) => {
    await getOrderFor(u, id);
    const { rejectOrder } = await import("@/lib/orders");
    await rejectOrder(id, u.id, str(fd, "note") || undefined);
    return "Order declined and the customer has been told.";
  });
}

export async function recordPaymentAction(fd: FormData) {
  const id = str(fd, "id");
  return adminAction("payments.record", back(id), async (u) => {
    await getOrderFor(u, id);
    const amount = parsePounds(fd.get("amount"));
    if (amount === null) throw new Error("Enter the amount received.");
    await recordBankPayment(id, u.id, amount, str(fd, "reference"));
    return "Payment recorded. The customer has been sent a confirmation.";
  });
}

export async function refundAction(fd: FormData) {
  const id = str(fd, "id");
  return adminAction("payments.refund", back(id), async (u) => {
    await getOrderFor(u, id);
    const amount = parsePounds(fd.get("amount"));
    const reason = str(fd, "reason");
    if (!reason) throw new Error("Give a reason for the refund.");
    if (fd.get("confirm") !== "on") throw new Error("Tick the box to confirm the refund.");
    await refundOrder(id, amount ?? 0, u.id, reason);
    return "Refund recorded.";
  });
}

export async function addNoteAction(fd: FormData) {
  const id = str(fd, "id");
  return adminAction("orders.manage", back(id), async (u) => {
    const o = await getOrderFor(u, id);
    const body = str(fd, "body");
    if (!body) throw new Error("Write a note first.");
    await db.insert(s.orderNotes).values({ orderId: id, userId: u.id, body: body.slice(0, 4000) });
    await audit(u.id, "order.note", "order", id, null, o.isDemo);
    return "Note added.";
  });
}

export async function assignDriverAction(fd: FormData) {
  const id = str(fd, "id");
  return adminAction("deliveries.manage", str(fd, "back") || back(id), async (u) => {
    const o = await getOrderFor(u, id);
    const driverId = str(fd, "driverId") || null;
    const status = str(fd, "deliveryStatus") || (driverId ? "SCHEDULED" : "UNASSIGNED");
    if (!(DELIVERY_STATUSES as readonly string[]).includes(status)) throw new Error("Unknown delivery status");
    if (driverId) {
      const [d] = await db.select().from(s.drivers).where(eq(s.drivers.id, driverId));
      if (!d || d.isDemo !== o.isDemo) throw new Error("Choose a driver from the list.");
    }
    await db.insert(s.deliveryAssignments).values({ orderId: id, driverId, status: status as never, assignedById: u.id, notes: str(fd, "notes") || null })
      .onDuplicateKeyUpdate({ set: { driverId, status: status as never, assignedById: u.id, notes: str(fd, "notes") || null } });
    await audit(u.id, "delivery.assign", "order", id, { driverId, status }, o.isDemo);
    return "Delivery updated.";
  });
}

export async function extendHoldAction(fd: FormData) {
  const id = str(fd, "id");
  return adminAction("orders.manage", back(id), async (u) => {
    const o = await getOrderFor(u, id);
    const hours = int(fd, "hours", { min: 1, max: 336 })!;
    const until = new Date(Math.min(Date.now() + hours * 3600_000, o.deliveryStart.getTime()));
    await db.update(s.orders).set({ holdExpiresAt: until }).where(eq(s.orders.id, id));
    await audit(u.id, "order.extend_hold", "order", id, { hours }, o.isDemo);
    return `Slot held until ${until.toLocaleString("en-GB", { timeZone: "Europe/London" })}.`;
  });
}
