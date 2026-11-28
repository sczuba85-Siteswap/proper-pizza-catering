// Server-side basket pricing. The browser's totals are only a preview —
// every order is re-priced here from the database before payment.
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, s } from "@/db";
import { getSettings, type Settings } from "./settings";
import { normalisePostcode, zoneMatches } from "./postcode";

export const MAX_LINE_QTY = 500;

export const basketLineSchema = z.union([
  z.object({ kind: z.literal("product"), optionId: z.string().max(36), quantity: z.number().int().min(1).max(MAX_LINE_QTY) }),
  z.object({ kind: z.literal("package"), packageId: z.string().max(36), quantity: z.number().int().min(1).max(MAX_LINE_QTY) }),
]);
export const basketSchema = z.array(basketLineSchema).min(1, "Your basket is empty.").max(100);
export type BasketLine = z.infer<typeof basketLineSchema>;

export type PricedLine = {
  kind: "product" | "package";
  isPizza?: boolean;
  productId: string | null; optionId: string | null; packageId: string | null;
  name: string; optionName: string | null;
  unitPricePence: number; quantity: number; lineTotalPence: number;
};

export type Zone = { id: string; name: string; feePence: number | null; minOrderPence: number | null };
export type Discount = { code: string; percentOff: number | null; amountOffPence: number | null; minOrderPence: number | null };

export type Quote = {
  lines: PricedLine[];
  subtotalPence: number;
  deliveryFeePence: number;
  discountPence: number;
  totalPence: number;
  zone: Zone | null;
  discountCode: string | null;
  errors: string[];
  warnings: string[];
  requiresManualConfirmation: boolean;
};

/** Pure totals calculation — unit tested. */
export function computeTotals(
  lines: PricedLine[],
  opts: { zone: Zone | null; discount: Discount | null; settings: Pick<Settings, "minOrderPence" | "manualConfirmTotalPence" | "manualConfirmGuests"> & { bulkDiscount?: Settings["bulkDiscount"] }; guests?: number | null; postcodeGiven: boolean },
): Omit<Quote, "lines" | "zone" | "discountCode"> & { discountApplied: boolean; bulkApplied: { minPizzas: number; percent: number } | null } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotalPence, 0);

  let deliveryFee = 0;
  if (opts.zone) {
    if (opts.zone.feePence === null) errors.push("Delivery charges for this area have not been set yet. Please request a quote.");
    else deliveryFee = opts.zone.feePence;
    if (opts.zone.minOrderPence !== null && subtotal < opts.zone.minOrderPence)
      errors.push(`The minimum order for delivery to ${opts.zone.name} is £${(opts.zone.minOrderPence / 100).toFixed(2)}.`);
  } else if (opts.postcodeGiven) {
    errors.push("Sorry, we don't currently deliver to that postcode online. Please request a quote and we'll see what we can do.");
  }

  if (opts.settings.minOrderPence !== null && subtotal < opts.settings.minOrderPence)
    errors.push(`The minimum catering order is £${(opts.settings.minOrderPence / 100).toFixed(2)}.`);

  let discount = 0;
  let discountApplied = false;
  if (opts.discount) {
    const d = opts.discount;
    if (d.minOrderPence !== null && subtotal < d.minOrderPence) {
      warnings.push(`Discount code ${d.code} needs a subtotal of at least £${(d.minOrderPence / 100).toFixed(2)}.`);
    } else {
      if (d.percentOff) discount = Math.round((subtotal * Math.min(100, Math.max(0, d.percentOff))) / 100);
      else if (d.amountOffPence) discount = d.amountOffPence;
      discount = Math.min(discount, subtotal);
      discountApplied = discount > 0;
    }
  }

  // Automatic bulk pizza discount (best tier reached); the customer gets whichever discount is bigger
  let bulkApplied: { minPizzas: number; percent: number } | null = null;
  const bd = opts.settings.bulkDiscount;
  if (bd?.enabled && bd.tiers?.length) {
    const tiers = [...bd.tiers].filter((x) => x.percent > 0 && x.minPizzas > 0).sort((a, b) => a.minPizzas - b.minPizzas);
    const pizzaLines = lines.filter((l) => l.isPizza);
    const pizzaCount = pizzaLines.reduce((a, l) => a + l.quantity, 0);
    const reached = tiers.filter((x) => pizzaCount >= x.minPizzas).pop() ?? null;
    if (reached) {
      const bulk = Math.round((pizzaLines.reduce((a, l) => a + l.lineTotalPence, 0) * Math.min(100, reached.percent)) / 100);
      if (bulk > discount) { discount = bulk; discountApplied = false; bulkApplied = reached; }
    }
    const next = tiers.find((x) => x.minPizzas > pizzaCount);
    if (pizzaCount > 0 && next && next.minPizzas - pizzaCount <= 4) {
      const more = next.minPizzas - pizzaCount;
      warnings.push(`Add ${more} more pizza${more === 1 ? "" : "s"} to get ${next.percent}% off all pizzas.`);
    }
  }

  const total = subtotal - discount + deliveryFee;
  const manual =
    (opts.settings.manualConfirmTotalPence !== null && total >= opts.settings.manualConfirmTotalPence) ||
    (opts.settings.manualConfirmGuests !== null && (opts.guests ?? 0) >= opts.settings.manualConfirmGuests);

  return { subtotalPence: subtotal, deliveryFeePence: deliveryFee, discountPence: discount, totalPence: total, errors, warnings, requiresManualConfirmation: manual, discountApplied, bulkApplied };
}

export async function findZone(postcode: string): Promise<Zone | null> {
  const zones = await db.select().from(s.deliveryZones).where(eq(s.deliveryZones.active, true)).orderBy(s.deliveryZones.sortOrder);
  const z = zones.find((zz) => zoneMatches(zz.postcodes, postcode));
  return z ? { id: z.id, name: z.name, feePence: z.feePence, minOrderPence: z.minOrderPence } : null;
}

export async function findDiscount(code: string | null | undefined): Promise<{ discount: Discount | null; error: string | null }> {
  if (!code?.trim()) return { discount: null, error: null };
  const [d] = await db.select().from(s.discountCodes).where(eq(s.discountCodes.code, code.trim().toUpperCase()));
  const now = new Date();
  if (!d || !d.active || (d.validFrom && d.validFrom > now) || (d.validTo && d.validTo < now) || (d.maxUses !== null && d.uses >= d.maxUses))
    return { discount: null, error: "That discount code isn't valid." };
  return { discount: { code: d.code, percentOff: d.percentOff, amountOffPence: d.amountOffPence, minOrderPence: d.minOrderPence }, error: null };
}

/** Load prices from the DB and price the basket. */
export async function priceBasket(
  rawLines: BasketLine[],
  opts: { postcode?: string | null; discountCode?: string | null; guests?: number | null; settings?: Settings } = {},
): Promise<Quote> {
  const settings = opts.settings ?? (await getSettings());
  const errors: string[] = [];
  const lines: PricedLine[] = [];

  // Merge duplicate lines
  const merged = new Map<string, BasketLine>();
  for (const l of rawLines) {
    const key = l.kind === "product" ? `p:${l.optionId}` : `k:${l.packageId}`;
    const prev = merged.get(key);
    merged.set(key, prev ? { ...l, quantity: Math.min(MAX_LINE_QTY, prev.quantity + l.quantity) } : l);
  }
  const productLines = [...merged.values()].filter((l): l is Extract<BasketLine, { kind: "product" }> => l.kind === "product");
  const packageLines = [...merged.values()].filter((l): l is Extract<BasketLine, { kind: "package" }> => l.kind === "package");

  if (productLines.length) {
    const rows = await db
      .select({ o: s.productOptions, p: s.products, c: s.categories })
      .from(s.productOptions)
      .innerJoin(s.products, eq(s.productOptions.productId, s.products.id))
      .innerJoin(s.categories, eq(s.products.categoryId, s.categories.id))
      .where(inArray(s.productOptions.id, productLines.map((l) => l.optionId)));
    const byId = new Map(rows.map((r) => [r.o.id, r]));
    for (const l of productLines) {
      const r = byId.get(l.optionId);
      if (!r) { errors.push("An item in your basket is no longer on the menu. Please remove it."); continue; }
      const { o, p, c } = r;
      if (!p.published || !p.available || !o.active || !c.active || o.pricePence === null) {
        errors.push(`${p.name}${o.name ? ` (${o.name})` : ""} is not available to order right now.`);
        continue;
      }
      if (l.quantity < p.minQuantity) errors.push(`${p.name}: minimum quantity is ${p.minQuantity}.`);
      lines.push({
        kind: "product", isPizza: c.slug === "pizzas", productId: p.id, optionId: o.id, packageId: null, name: p.name, optionName: o.name,
        unitPricePence: o.pricePence, quantity: l.quantity, lineTotalPence: o.pricePence * l.quantity,
      });
    }
  }

  if (packageLines.length) {
    const rows = await db.select().from(s.packages).where(inArray(s.packages.id, packageLines.map((l) => l.packageId)));
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const l of packageLines) {
      const k = byId.get(l.packageId);
      if (!k || !k.active || k.pricing === "QUOTE" || k.pricePence === null) {
        errors.push(`${k?.name ?? "A package"} can't be ordered online — please request a quote.`);
        continue;
      }
      if (k.pricing === "PER_HEAD") {
        if (k.minGuests !== null && l.quantity < k.minGuests) errors.push(`${k.name}: minimum ${k.minGuests} guests.`);
        if (k.maxGuests !== null && l.quantity > k.maxGuests) errors.push(`${k.name}: maximum ${k.maxGuests} guests — please request a quote.`);
      }
      const line: PricedLine = {
        kind: "package", productId: null, optionId: null, packageId: k.id, name: k.name,
        optionName: k.pricing === "PER_HEAD" ? "per guest" : null,
        unitPricePence: k.pricePence, quantity: l.quantity, lineTotalPence: k.pricePence * l.quantity,
      };
      lines.push(line);
      if (k.minOrderPence !== null && line.lineTotalPence < k.minOrderPence)
        errors.push(`${k.name}: minimum spend is £${(k.minOrderPence / 100).toFixed(2)}.`);
    }
  }

  let zone: Zone | null = null;
  const postcodeGiven = Boolean(opts.postcode?.trim());
  if (postcodeGiven) {
    const pc = normalisePostcode(opts.postcode!);
    if (!pc) errors.push("Please enter a valid UK postcode.");
    else zone = await findZone(pc);
  }
  const { discount, error: discountError } = await findDiscount(opts.discountCode);
  const t = computeTotals(lines, { zone, discount, settings, guests: opts.guests, postcodeGiven: postcodeGiven && !errors.includes("Please enter a valid UK postcode.") });

  return {
    lines, zone,
    discountCode: t.bulkApplied ? `${t.bulkApplied.minPizzas}+ PIZZAS ${t.bulkApplied.percent}% OFF` : t.discountApplied && discount ? discount.code : null,
    subtotalPence: t.subtotalPence, deliveryFeePence: t.deliveryFeePence, discountPence: t.discountPence, totalPence: t.totalPence,
    errors: [...errors, ...t.errors],
    warnings: [...(discountError ? [discountError] : []), ...t.warnings],
    requiresManualConfirmation: t.requiresManualConfirmation,
  };
}

