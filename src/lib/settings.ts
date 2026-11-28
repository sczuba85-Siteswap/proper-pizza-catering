import { db, s } from "@/db";
import { eq, inArray } from "drizzle-orm";
import { DEFAULT_SEASON_SETTINGS, type SeasonSettings } from "./seasons";

/**
 * Site settings. Business-critical values default to "not set" so nothing goes live
 * with invented prices, rules or claims. The owner sets them in /admin/settings.
 */
export type Settings = {
  // Brand & business details (critical — owner only)
  businessName: string;
  divisionName: string;
  addressLine: string;
  phone: string | null;
  mobile: string | null; // catering mobile / WhatsApp
  email: string | null;
  instagramUrl: string | null;
  logoImageId: string | null;
  heroImageId: string | null;
  galleryImageIds: string[];
  aboutText: string | null;
  // Services the business has confirmed (affects copy on the Weddings page etc.)
  confirmedServices: { staffedCatering: boolean; onSiteCooking: boolean; mobileOven: boolean };
  // Halal statement shown across the catering site (owner confirmed)
  halal: { all: boolean; statement: string; certifier: string | null };
  seasons: SeasonSettings;
  // Ordering rules (critical — owner only)
  orderingEnabled: boolean;
  paymentMethod: "bank_transfer" | "stripe";
  paymentsEnabled: boolean; // Stripe card payments (only used when paymentMethod = "stripe")
  // Entered by the owner in Admin → Settings. Never hard-coded.
  bankDetails: { accountName: string; sortCode: string; accountNumber: string; bankName: string | null } | null;
  paymentWindowHours: number; // unpaid bank-transfer orders hold their slot this long
  minOrderPence: number | null;
  // Automatic bulk discount on pizzas (owner: 10+ pizzas = 25% off)
  bulkDiscount: { enabled: boolean; tiers: { minPizzas: number; percent: number }[] };
  manualConfirmTotalPence: number | null; // orders at/above this total need manual approval
  manualConfirmGuests: number | null;     // or at/above this many guests
  largeBookingAlertPence: number | null;  // email owner about upcoming large bookings
  // Scheduling (operational — operator may change)
  minAdvanceHours: number;
  cutoffTime: string | null; // e.g. "15:00" = orders for day D close at 15:00 on day D-1
  maxDaysAhead: number;
  holdMinutes: number;       // unpaid orders hold their slot this long
  adminNotifyEmails: string[];
};

export const DEFAULT_SETTINGS: Settings = {
  businessName: "Proper Pizza",
  divisionName: "Proper Pizza Catering",
  addressLine: "105A Ballards Lane, Finchley Central, London, N3 1XY",
  phone: "020 8343 0924",
  mobile: "07551 000593",
  email: "orders@properpizzafinchley.co.uk",
  instagramUrl: "https://www.instagram.com/properpizza_finchley/",
  logoImageId: null,
  heroImageId: null,
  galleryImageIds: [],
  aboutText: null,
  // Confirmed by the owner (27 Nov 2026): vehicle-mounted mobile pizza oven for events
  confirmedServices: { staffedCatering: false, onSiteCooking: true, mobileOven: true },
  // Confirmed by the owner (27 Nov 2026): everything on the catering menu is halal
  halal: { all: true, statement: "All meat on our catering menu is halal.", certifier: null },
  seasons: DEFAULT_SEASON_SETTINGS,
  orderingEnabled: false,
  paymentMethod: "bank_transfer",
  paymentsEnabled: false,
  bankDetails: null,
  paymentWindowHours: 24,
  minOrderPence: null,
  bulkDiscount: { enabled: true, tiers: [{ minPizzas: 5, percent: 15 }, { minPizzas: 10, percent: 25 }] },
  manualConfirmTotalPence: null,
  manualConfirmGuests: null,
  largeBookingAlertPence: null,
  minAdvanceHours: 24,
  cutoffTime: null,
  maxDaysAhead: 60,
  holdMinutes: 30,
  adminNotifyEmails: ["orders@properpizzafinchley.co.uk"],
};

export const CRITICAL_SETTING_KEYS: (keyof Settings)[] = [
  "businessName", "divisionName", "addressLine", "phone", "mobile", "email", "instagramUrl", "logoImageId", "heroImageId",
  "galleryImageIds", "aboutText", "confirmedServices", "halal", "orderingEnabled", "paymentMethod", "paymentsEnabled", "bankDetails", "paymentWindowHours",
  "minOrderPence", "bulkDiscount", "manualConfirmTotalPence", "manualConfirmGuests", "largeBookingAlertPence", "adminNotifyEmails",
];
export const OPERATIONAL_SETTING_KEYS: (keyof Settings)[] = ["minAdvanceHours", "cutoffTime", "maxDaysAhead", "holdMinutes"];
// Seasonal modes: marketing setting, owner by default (grantable via menu.manage)
export const MARKETING_SETTING_KEYS: (keyof Settings)[] = ["seasons"];

export async function getSettings(): Promise<Settings> {
  const rows = await db.select().from(s.settings);
  const out = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
  for (const r of rows) if (r.key in DEFAULT_SETTINGS) out[r.key] = (r.value as { v: unknown }).v;
  // older single-tier shape → tiers
  const bd = out.bulkDiscount as { enabled: boolean; tiers?: unknown; minPizzas?: number; percent?: number };
  if (bd && !Array.isArray(bd.tiers)) out.bulkDiscount = { enabled: bd.enabled, tiers: [{ minPizzas: bd.minPizzas ?? 10, percent: bd.percent ?? 25 }] };
  return out as Settings;
}

export async function saveSettings(patch: Partial<Settings>) {
  const keys = Object.keys(patch) as (keyof Settings)[];
  if (!keys.length) return;
  await db.delete(s.settings).where(inArray(s.settings.key, keys));
  // values are wrapped ({ v }) so that null can be stored in the JSON column
  await db.insert(s.settings).values(keys.map((k) => ({ key: k, value: { v: patch[k] ?? null } })));
}

export async function getSetting<K extends keyof Settings>(key: K): Promise<Settings[K]> {
  const [row] = await db.select().from(s.settings).where(eq(s.settings.key, key));
  return (row ? (row.value as { v: unknown }).v : DEFAULT_SETTINGS[key]) as Settings[K];
}

export function stripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
}
export function stripeMode(): "test" | "live" | "not configured" {
  const k = process.env.STRIPE_SECRET_KEY;
  if (!k) return "not configured";
  return k.startsWith("sk_live_") || k.startsWith("rk_live_") ? "live" : "test";
}

export function bankDetailsComplete(st: Settings) {
  const b = st.bankDetails;
  return Boolean(b && b.accountName.trim() && /^\d{2}-?\d{2}-?\d{2}$/.test(b.sortCode.trim()) && /^\d{8}$/.test(b.accountNumber.trim()));
}

/** Can customers place orders online right now? */
export function onlineOrderingOpen(st: Settings) {
  if (!st.orderingEnabled) return false;
  return st.paymentMethod === "bank_transfer" ? bankDetailsComplete(st) : st.paymentsEnabled && stripeConfigured();
}
