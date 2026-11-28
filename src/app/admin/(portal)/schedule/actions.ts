"use server";
import { eq, sql } from "drizzle-orm";
import { db, s } from "@/db";
import { adminAction, bool, int, optStr, str } from "@/lib/admin";
import { audit } from "@/lib/auth";
import { parsePounds } from "@/lib/money";
import { saveSettings } from "@/lib/settings";
import { isValidDateStr } from "@/lib/time";

const BACK = "/admin/schedule";
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function saveSlot(fd: FormData) {
  await adminAction("schedule.manage", BACK, async (u) => {
    const id = optStr(fd, "id");
    if (id && bool(fd, "remove")) {
      const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(s.orders).where(eq(s.orders.slotId, id));
      if (Number(n) > 0) { await db.update(s.deliverySlots).set({ active: false }).where(eq(s.deliverySlots.id, id)); return "This slot has bookings, so it was switched off instead of deleted."; }
      await db.delete(s.deliverySlots).where(eq(s.deliverySlots.id, id)); await audit(u.id, "slot.delete", "slot", id, null); return "Slot removed.";
    }
    const start = str(fd, "startTime"), end = str(fd, "endTime");
    if (!TIME.test(start) || !TIME.test(end) || end <= start) throw new Error("Enter a start and end time, like 11:30 and 12:30.");
    const days = id ? [int(fd, "dayOfWeek", { min: 0, max: 6 })!] : fd.getAll("days").map((d) => parseInt(String(d))).filter((d) => d >= 0 && d <= 6);
    if (!days.length) throw new Error("Tick at least one day.");
    const capacity = int(fd, "capacity", { min: 1, max: 100 })!;
    if (id) await db.update(s.deliverySlots).set({ dayOfWeek: days[0], startTime: start, endTime: end, capacity, active: bool(fd, "active") }).where(eq(s.deliverySlots.id, id));
    else await db.insert(s.deliverySlots).values(days.map((d) => ({ dayOfWeek: d, startTime: start, endTime: end, capacity })));
    await audit(u.id, id ? "slot.update" : "slot.create", "slot", id, { days, start, end, capacity });
    return id ? "Slot saved." : `Added ${days.length} slot(s).`;
  });
}

export async function saveBlackout(fd: FormData) {
  await adminAction("schedule.manage", BACK, async (u) => {
    const id = optStr(fd, "id");
    if (id) { await db.delete(s.blackoutDates).where(eq(s.blackoutDates.id, id)); return "Date reopened."; }
    const date = str(fd, "date");
    if (!isValidDateStr(date)) throw new Error("Choose a date.");
    await db.insert(s.blackoutDates).values({ date, reason: optStr(fd, "reason") }).onDuplicateKeyUpdate({ set: { reason: optStr(fd, "reason") } });
    await audit(u.id, "blackout.add", "date", date, null);
    return "Date closed for catering deliveries.";
  });
}

export async function saveSchedulingRules(fd: FormData) {
  await adminAction("schedule.manage", BACK, async (u) => {
    const cutoff = optStr(fd, "cutoffTime");
    if (cutoff && !TIME.test(cutoff)) throw new Error("Cut-off must be a time like 15:00, or empty.");
    const patch = {
      minAdvanceHours: int(fd, "minAdvanceHours", { min: 0, max: 720 })!,
      maxDaysAhead: int(fd, "maxDaysAhead", { min: 1, max: 365 })!,
      cutoffTime: cutoff,
    };
    await saveSettings(patch);
    await audit(u.id, "settings.scheduling", "settings", null, patch);
    return "Booking rules saved.";
  });
}

export async function saveZone(fd: FormData) {
  await adminAction("pricing.manage", BACK, async (u) => {
    const id = optStr(fd, "id");
    if (id && bool(fd, "remove")) { await db.update(s.deliveryZones).set({ active: false }).where(eq(s.deliveryZones.id, id)); return "Zone switched off."; }
    const name = str(fd, "name").slice(0, 120);
    const postcodes = str(fd, "postcodes").toUpperCase().split(/[\s,]+/).filter((p) => /^[A-Z]{1,2}\d[A-Z\d]?$/.test(p)).join(", ");
    if (!name || !postcodes) throw new Error("Enter a zone name and at least one postcode area like N3.");
    const values = { name, postcodes, feePence: parsePounds(fd.get("fee")), minOrderPence: parsePounds(fd.get("minOrder")), active: id ? bool(fd, "active") : true };
    if (id) await db.update(s.deliveryZones).set(values).where(eq(s.deliveryZones.id, id));
    else await db.insert(s.deliveryZones).values(values);
    await audit(u.id, id ? "zone.update" : "zone.create", "zone", id, values);
    return "Delivery zone saved.";
  });
}

export async function saveDiscount(fd: FormData) {
  await adminAction("pricing.manage", BACK, async (u) => {
    const id = optStr(fd, "id");
    if (id) { await db.update(s.discountCodes).set({ active: bool(fd, "active") }).where(eq(s.discountCodes.id, id)); return "Discount updated."; }
    const code = str(fd, "code").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 40);
    const percent = int(fd, "percent", { optional: true, min: 1, max: 100 });
    const amount = parsePounds(fd.get("amount"));
    if (!code) throw new Error("Enter a code.");
    if (!percent === !amount) throw new Error("Enter either a percentage or a fixed amount.");
    await db.insert(s.discountCodes).values({ code, percentOff: percent, amountOffPence: amount, minOrderPence: parsePounds(fd.get("minOrder")), maxUses: int(fd, "maxUses", { optional: true, min: 1 }),
      validTo: optStr(fd, "validTo") ? new Date(str(fd, "validTo") + "T23:59:59Z") : null });
    await audit(u.id, "discount.create", "discount", code, { percent, amount });
    return `Discount code ${code} created.`;
  });
}
