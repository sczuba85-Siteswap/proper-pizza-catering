import { describe, expect, it } from "vitest";
import { computeTotals, type PricedLine } from "@/lib/pricing";
import { normalisePostcode, outwardCode, zoneMatches } from "@/lib/postcode";
import { londonToUtc, londonDateStr, addDays, dayOfWeek, isValidDateStr } from "@/lib/time";
import { checkDateRules, checkSlotTiming } from "@/lib/slots";
import { activeSeason } from "@/lib/seasons";
import { canTransition, customerTimeline } from "@/lib/order-status";
import { can, permissionsFor } from "@/lib/permissions";
import { parsePounds, gbp } from "@/lib/money";

const line = (unit: number, qty: number): PricedLine => ({ kind: "product", productId: "p", optionId: "o", packageId: null, name: "X", optionName: null, unitPricePence: unit, quantity: qty, lineTotalPence: unit * qty });
const settings = { minOrderPence: null, manualConfirmTotalPence: null, manualConfirmGuests: null };

describe("price calculation", () => {
  it("adds lines, delivery and discount", () => {
    const t = computeTotals([line(1250, 4), line(499, 3)], { zone: { id: "z", name: "N3", feePence: 500, minOrderPence: null }, discount: { code: "TEN", percentOff: 10, amountOffPence: null, minOrderPence: null }, settings, postcodeGiven: true });
    expect(t.subtotalPence).toBe(6497);
    expect(t.discountPence).toBe(650); // 10% rounded
    expect(t.deliveryFeePence).toBe(500);
    expect(t.totalPence).toBe(6497 - 650 + 500);
    expect(t.errors).toEqual([]);
  });
  it("blocks orders under the minimum and outside delivery zones", () => {
    expect(computeTotals([line(1000, 1)], { zone: null, discount: null, settings: { ...settings, minOrderPence: 5000 }, postcodeGiven: true }).errors.length).toBe(2);
  });
  it("blocks a zone whose fee hasn't been set", () => {
    expect(computeTotals([line(1000, 5)], { zone: { id: "z", name: "N3", feePence: null, minOrderPence: null }, discount: null, settings, postcodeGiven: true }).errors[0]).toMatch(/not been set/);
  });
  it("never discounts below zero", () => {
    const t = computeTotals([line(500, 1)], { zone: null, discount: { code: "BIG", percentOff: null, amountOffPence: 10000, minOrderPence: null }, settings, postcodeGiven: false });
    expect(t.discountPence).toBe(500);
    expect(t.totalPence).toBe(0);
  });
  it("flags large orders for manual confirmation by total or guests", () => {
    expect(computeTotals([line(10000, 3)], { zone: null, discount: null, settings: { ...settings, manualConfirmTotalPence: 25000 }, postcodeGiven: false }).requiresManualConfirmation).toBe(true);
    expect(computeTotals([line(100, 1)], { zone: null, discount: null, settings: { ...settings, manualConfirmGuests: 100 }, guests: 150, postcodeGiven: false }).requiresManualConfirmation).toBe(true);
    expect(computeTotals([line(100, 1)], { zone: null, discount: null, settings: { ...settings, manualConfirmGuests: 100 }, guests: 20, postcodeGiven: false }).requiresManualConfirmation).toBe(false);
  });
});

describe("money", () => {
  it("parses pounds safely", () => {
    expect(parsePounds("12.50")).toBe(1250);
    expect(parsePounds("£1,200")).toBe(120000);
    expect(parsePounds("")).toBeNull();
    expect(() => parsePounds("12.345")).toThrow();
    expect(gbp(1999)).toBe("£19.99");
  });
});

describe("postcodes", () => {
  it("normalises and matches zones", () => {
    expect(normalisePostcode("n31xy")).toBe("N3 1XY");
    expect(outwardCode("NW4 2AB")).toBe("NW4");
    expect(zoneMatches("N3, N2,N12", "n3 1xy")).toBe(true);
    expect(zoneMatches("N3", "N31 1AA")).toBe(false); // N31 isn't N3
    expect(normalisePostcode("hello")).toBeNull();
  });
});

describe("London time", () => {
  it("handles summer and winter time", () => {
    expect(londonToUtc("2026-07-01", "12:00").toISOString()).toBe("2026-07-01T11:00:00.000Z"); // BST
    expect(londonToUtc("2026-12-01", "12:00").toISOString()).toBe("2026-12-01T12:00:00.000Z"); // GMT
    expect(londonDateStr(new Date("2026-06-30T23:30:00Z"))).toBe("2026-07-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(dayOfWeek("2026-11-27")).toBe(5); // Friday
    expect(isValidDateStr("2026-02-30")).toBe(false);
  });
});

describe("delivery date and slot rules", () => {
  const now = new Date("2026-11-27T10:00:00Z");
  it("rejects past, too-far and closed dates", () => {
    expect(checkDateRules("2026-11-26", { maxDaysAhead: 60 }, new Set(), now).ok).toBe(false);
    expect(checkDateRules("2027-03-01", { maxDaysAhead: 60 }, new Set(), now).ok).toBe(false);
    expect(checkDateRules("2026-12-25", { maxDaysAhead: 60 }, new Set(["2026-12-25"]), now).ok).toBe(false);
    expect(checkDateRules("2026-12-01", { maxDaysAhead: 60 }, new Set(), now).ok).toBe(true);
  });
  it("enforces notice period and cut-off", () => {
    expect(checkSlotTiming("2026-11-28", "09:00", { minAdvanceHours: 24, cutoffTime: null }, now)).toMatch(/notice/);
    expect(checkSlotTiming("2026-11-28", "12:00", { minAdvanceHours: 24, cutoffTime: null }, now)).toBeNull();
    expect(checkSlotTiming("2026-11-28", "12:00", { minAdvanceHours: 1, cutoffTime: "09:00" }, now)).toMatch(/closed/);
    expect(checkSlotTiming("2026-11-29", "12:00", { minAdvanceHours: 1, cutoffTime: "15:00" }, now)).toBeNull();
  });
});

describe("seasonal modes", () => {
  it("follows default windows, manual choice and owner dates", () => {
    expect(activeSeason({ mode: "auto", overrides: {} }, "2026-11-27")?.key).toBe("christmas");
    expect(activeSeason({ mode: "auto", overrides: {} }, "2026-12-30")?.key).toBe("newyear");
    expect(activeSeason({ mode: "auto", overrides: {} }, "2026-01-01")?.key).toBe("newyear");
    expect(activeSeason({ mode: "auto", overrides: {} }, "2026-08-10")).toBeNull();
    expect(activeSeason({ mode: "off", overrides: {} }, "2026-11-27")).toBeNull();
    expect(activeSeason({ mode: "halloween", overrides: {} }, "2026-05-01")?.key).toBe("halloween");
    expect(activeSeason({ mode: "auto", overrides: { "eid-al-fitr": { start: "2027-03-09", end: "2027-03-12" } } }, "2027-03-10")?.key).toBe("eid-al-fitr");
  });
});

describe("order statuses", () => {
  it("only allows sensible manual moves", () => {
    expect(canTransition("PAYMENT_CONFIRMED", "ACCEPTED")).toBe(true);
    expect(canTransition("RECEIVED", "COMPLETED")).toBe(false);
    expect(canTransition("COMPLETED", "PREPARING")).toBe(false);
  });
  it("shows customers only the steps that apply", () => {
    const normal = customerTimeline({ status: "PREPARING", requiresManualConfirmation: false, approvedAt: null });
    expect(normal.map((x) => x.key)).not.toContain("AWAITING_CONFIRMATION");
    expect(customerTimeline({ status: "CANCELLED", requiresManualConfirmation: false, approvedAt: null })).toHaveLength(1);
    expect(customerTimeline({ status: "AWAITING_CONFIRMATION", requiresManualConfirmation: true, approvedAt: null })[0].state).toBe("current");
  });
});

describe("roles", () => {
  it("gives the owner everything", () => {
    expect(permissionsFor("OWNER", null).has("users.manage")).toBe(true);
  });
  it("restricts the operator", () => {
    for (const p of ["payments.refund", "settings.critical", "users.manage", "pricing.manage", "reports.financial", "audit.view"] as const) expect(can("OPERATOR", null, p)).toBe(false);
    for (const p of ["orders.view", "orders.manage", "deliveries.manage", "payments.record", "training.view"] as const) expect(can("OPERATOR", null, p)).toBe(true);
  });
  it("lets the owner grant some permissions but never admin management", () => {
    expect(can("OPERATOR", ["payments.refund"], "payments.refund")).toBe(true);
    expect(can("OPERATOR", ["users.manage", "settings.critical"], "users.manage")).toBe(false);
    expect(can("OPERATOR", ["users.manage", "settings.critical"], "settings.critical")).toBe(false);
  });
});
