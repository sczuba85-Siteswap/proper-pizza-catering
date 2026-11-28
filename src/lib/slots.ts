// Delivery date & time-slot availability, including capacity.
import { and, eq, gt, notInArray, or, sql } from "drizzle-orm";
import { db, s } from "@/db";
import { getSettings, type Settings } from "./settings";
import { addDays, dayOfWeek, isValidDateStr, londonDateStr, londonToUtc } from "./time";

export type SlotAvailability = {
  id: string; label: string; startTime: string; endTime: string;
  capacity: number; booked: number; remaining: number; available: boolean; reason: string | null;
};

export type DateCheck = { ok: true } | { ok: false; reason: string };

/** Pure date rules — unit tested. */
export function checkDateRules(dateStr: string, settings: Pick<Settings, "maxDaysAhead">, blackout: Set<string>, now = new Date()): DateCheck {
  if (!isValidDateStr(dateStr)) return { ok: false, reason: "Please choose a valid date." };
  const today = londonDateStr(now);
  if (dateStr < today) return { ok: false, reason: "That date has passed." };
  if (dateStr > addDays(today, settings.maxDaysAhead))
    return { ok: false, reason: `Online bookings are open up to ${settings.maxDaysAhead} days ahead. For later dates, please request a quote.` };
  if (blackout.has(dateStr)) return { ok: false, reason: "We're not taking catering deliveries on that date." };
  return { ok: true };
}

/** Pure slot-time rules (advance booking + cut-off) — unit tested. */
export function checkSlotTiming(dateStr: string, startTime: string, settings: Pick<Settings, "minAdvanceHours" | "cutoffTime">, now = new Date()): string | null {
  const start = londonToUtc(dateStr, startTime);
  if (start.getTime() < now.getTime() + settings.minAdvanceHours * 3600_000)
    return `Needs at least ${settings.minAdvanceHours} hours' notice`;
  if (settings.cutoffTime) {
    const cutoff = londonToUtc(addDays(dateStr, -1), settings.cutoffTime);
    if (now >= cutoff) return `Orders for this day closed at ${settings.cutoffTime} the day before`;
  }
  return null;
}

/** Orders that currently occupy capacity in a slot. Demo/training orders never count. */
export function capacityHoldingCondition(now = new Date()) {
  return and(
    eq(s.orders.isDemo, false),
    notInArray(s.orders.status, ["CANCELLED", "REJECTED"]),
    or(
      eq(s.orders.paymentStatus, "PAID"),
      eq(s.orders.status, "AWAITING_CONFIRMATION"),
      gt(s.orders.holdExpiresAt, now),
    ),
  );
}

export async function getBookedCounts(dateStr: string, tx: Pick<typeof db, "select"> = db): Promise<Map<string, number>> {
  const rows = await tx
    .select({ slotId: s.orders.slotId, n: sql<number>`count(*)` })
    .from(s.orders)
    .where(and(eq(s.orders.deliveryDate, dateStr), capacityHoldingCondition()))
    .groupBy(s.orders.slotId);
  return new Map(rows.filter((r) => r.slotId).map((r) => [r.slotId as string, Number(r.n)]));
}

export async function getAvailability(dateStr: string, now = new Date()): Promise<{ date: DateCheck; slots: SlotAvailability[] }> {
  const settings = await getSettings();
  const blackout = new Set((await db.select().from(s.blackoutDates)).map((b) => String(b.date)));
  const date = checkDateRules(dateStr, settings, blackout, now);
  if (!date.ok) return { date, slots: [] };

  const slots = await db.select().from(s.deliverySlots)
    .where(and(eq(s.deliverySlots.active, true), eq(s.deliverySlots.dayOfWeek, dayOfWeek(dateStr))))
    .orderBy(s.deliverySlots.startTime);
  const booked = await getBookedCounts(dateStr);
  return {
    date,
    slots: slots.map((sl) => {
      const b = booked.get(sl.id) ?? 0;
      const timing = checkSlotTiming(dateStr, sl.startTime, settings, now);
      const full = b >= sl.capacity;
      return {
        id: sl.id, label: `${sl.startTime}–${sl.endTime}`, startTime: sl.startTime, endTime: sl.endTime,
        capacity: sl.capacity, booked: b, remaining: Math.max(0, sl.capacity - b),
        available: !timing && !full, reason: timing ?? (full ? "Fully booked" : null),
      };
    }),
  };
}

/** Days of the week that have at least one active slot (for the date picker hint). */
export async function activeWeekdays(): Promise<number[]> {
  const rows = await db.selectDistinct({ d: s.deliverySlots.dayOfWeek }).from(s.deliverySlots).where(eq(s.deliverySlots.active, true));
  return rows.map((r) => r.d).sort();
}
