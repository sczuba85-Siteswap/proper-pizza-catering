import type { OrderStatus, PaymentStatus } from "@/db/schema";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  RECEIVED: "Order received — awaiting payment",
  AWAITING_CONFIRMATION: "Awaiting confirmation",
  PAYMENT_CONFIRMED: "Payment confirmed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  READY_FOR_DISPATCH: "Ready for dispatch",
  OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REJECTED: "Not accepted",
};
export const statusLabel = (s: OrderStatus) => STATUS_LABELS[s] ?? s;

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Unpaid", PENDING: "Payment pending", PAID: "Paid", FAILED: "Payment failed",
  REFUNDED: "Refunded", PARTIALLY_REFUNDED: "Partly refunded",
};

/** Status changes staff may make by hand. Payment-driven changes happen only via the Stripe webhook. */
export const MANUAL_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PAYMENT_CONFIRMED: ["ACCEPTED", "CANCELLED"],
  ACCEPTED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY_FOR_DISPATCH", "CANCELLED"],
  READY_FOR_DISPATCH: ["OUT_FOR_DELIVERY", "PREPARING", "CANCELLED"],
  OUT_FOR_DELIVERY: ["COMPLETED", "READY_FOR_DISPATCH"],
  RECEIVED: ["CANCELLED"],
  // AWAITING_CONFIRMATION is handled by approve / reject actions
};

export function canTransition(from: OrderStatus, to: OrderStatus) {
  return (MANUAL_TRANSITIONS[from] ?? []).includes(to);
}

/** The steps to show a customer for *their* order — only statuses that apply. */
export function customerTimeline(o: { status: OrderStatus; requiresManualConfirmation: boolean; approvedAt: Date | null }): { key: OrderStatus; label: string; state: "done" | "current" | "todo" }[] {
  if (o.status === "CANCELLED" || o.status === "REJECTED")
    return [{ key: o.status, label: statusLabel(o.status), state: "current" }];
  const path: OrderStatus[] = o.requiresManualConfirmation
    ? ["AWAITING_CONFIRMATION", "RECEIVED", "ACCEPTED", "PREPARING", "READY_FOR_DISPATCH", "OUT_FOR_DELIVERY", "COMPLETED"]
    : ["RECEIVED", "PAYMENT_CONFIRMED", "ACCEPTED", "PREPARING", "READY_FOR_DISPATCH", "OUT_FOR_DELIVERY", "COMPLETED"];
  const labels: Partial<Record<OrderStatus, string>> = o.requiresManualConfirmation
    ? { AWAITING_CONFIRMATION: "Awaiting confirmation", RECEIVED: "Approved — awaiting payment", ACCEPTED: "Payment confirmed & accepted" }
    : { RECEIVED: "Order received" };
  const idx = path.indexOf(o.status);
  return path.map((k, i) => ({ key: k, label: labels[k] ?? statusLabel(k), state: i < idx ? "done" : i === idx ? "current" : "todo" }));
}

export const EVENT_TYPES = [
  { value: "corporate", label: "Office or corporate event", group: "corporate" },
  { value: "education", label: "School, college or university", group: "corporate" },
  { value: "community", label: "Church or community group", group: "private" },
  { value: "birthday", label: "Birthday party", group: "private" },
  { value: "party", label: "Weekend or private party", group: "private" },
  { value: "wedding", label: "Wedding or engagement", group: "private" },
  { value: "religious", label: "Eid, iftar or religious celebration", group: "private" },
  { value: "christmas", label: "Christmas or festive party", group: "private" },
  { value: "other", label: "Something else", group: "private" },
] as const;

export const SERVICE_TYPES = [
  { value: "delivery", label: "Delivered to your venue", short: "Delivery" },
  { value: "mobile_oven", label: "Our mobile pizza oven at your event", short: "Mobile oven" },
  { value: "not_sure", label: "Not sure yet", short: "Not sure" },
] as const;
export const serviceTypeLabel = (v: string | null | undefined) => SERVICE_TYPES.find((x) => x.value === v)?.label ?? "—";
export const eventTypeLabel = (v: string) => EVENT_TYPES.find((e) => e.value === v)?.label ?? v;
export const ENQ_LABEL: Record<string, string> = { NEW: "New", CONTACTED: "Contacted", QUOTED: "Quote sent", CONVERTED: "Booked", CLOSED: "Closed" };
