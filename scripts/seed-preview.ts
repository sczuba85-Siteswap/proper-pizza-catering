/** DESIGN PREVIEW ONLY — never run against the live database. Uses obviously sample prices. */
import { eq } from "drizzle-orm";
import { db, pool, s } from "../src/db";
async function main() {
  if (!process.env.DATABASE_URL?.includes("preview")) throw new Error("Refusing: preview seed only runs on a *preview* database");
  const prods = await db.select().from(s.products);
  const sample: Record<string, string> = {
    "Margherita": "Tomato and special Proper cheese.", "Proper": "Tomato, special Proper cheese, pepperoni, smoked beef and mushrooms.",
    "Funghi Heaven": "Tomato, special Proper cheese and mixed mushrooms.", "4 Cheeses": "Tomato, special Proper cheese, goat cheese, Parmesan and Gorgonzola.",
    "Fiorentina": "Tomato, special Proper cheese, pepperoni, spinach and egg.", "Supreme Margherita": "Tomato, Proper cheese, cherry tomato and pesto.",
  };
  await db.delete(s.productOptions);
  for (const [i, p] of prods.entries()) {
    await db.update(s.products).set({ published: true, featured: Object.keys(sample).includes(p.name), description: sample[p.name] ?? null, dietaryLabels: p.name === "Margherita" ? ["vegetarian"] : null, dietaryVerified: p.name === "Margherita" }).where(eq(s.products.id, p.id));
    const base = 1000 + (i % 6) * 100;
    await db.insert(s.productOptions).values([{ productId: p.id, name: p.categoryId && i < 25 ? '11.5"' : "Portion", pricePence: base, sortOrder: 0 }, ...(i < 25 ? [{ productId: p.id, name: '15.5"', pricePence: base + 600, sortOrder: 1 }] : [])]);
  }
  await db.update(s.packages).set({ active: true, pricing: "PER_HEAD", pricePence: 900, minGuests: 10, summary: "Sample package for the design preview." });
  await db.update(s.deliveryZones).set({ feePence: 500 });
  await db.delete(s.deliverySlots);
  for (const d of [1, 2, 3, 4, 5]) for (const [a, b] of [["11:30", "12:30"], ["12:30", "13:30"], ["17:00", "18:00"]])
    await db.insert(s.deliverySlots).values({ dayOfWeek: d, startTime: a, endTime: b, capacity: 3 });
  await db.insert(s.settings).values([{ key: "orderingEnabled", value: { v: true } }, { key: "paymentsEnabled", value: { v: true } }]);
  console.log("preview data ready");
}
main().then(() => pool.end()).catch((e) => { console.error(e); pool.end(); process.exit(1); });
