/**
 * Initial data. Safe to run more than once (skips existing slugs).
 *
 * Menu items are loaded as UNPUBLISHED DRAFTS with NO prices, sizes, ingredients,
 * dietary labels or allergens. The owner must verify and publish each one in /admin/menu.
 * Text seen on marketplace listings is kept in `sourceNote` for reference only.
 */
import { eq } from "drizzle-orm";
import { db, s } from "./index";

const slugify = (v: string) => v.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const CATEGORIES = [
  { name: "Pizzas", description: null },
  { name: "Garlic Bread", description: "Garlic bread and cheesy garlic bread." },
  { name: "Sides", description: null },
  { name: "Salads", description: null },
  { name: "Dips & Sauces", description: null },
  { name: "Drinks", description: null },
  { name: "Desserts", description: null },
];

// Names supplied by the owner's brief. Notes = text seen on Deliveroo listings for the
// Finchley shop (Nov 2026). Some listing text is clearly wrong, so none of it is shown publicly.
const PIZZAS: [string, string | null][] = [
  ["Margherita", "Deliveroo: 'Tomato and special proper cheese.'"],
  ["Supreme Margherita", "Deliveroo: 'Tomato, proper cheese, cherry tomato, and pesto.'"],
  ["Vegetarian", "Two Deliveroo listings disagree ('fresh tomato, mixed pepper, sweet corn' vs 'mixed mushrooms'). Verify."],
  ["Funghi Heaven", "Deliveroo: 'Tomato, special proper cheese, and mixed mushrooms.' (spelt 'Fungi')"],
  ["Pepperoni Beast", "Deliveroo text says 'mixed mushrooms' — looks wrong. Verify."],
  ["Tuna", "Deliveroo: 'Tomato, special Proper cheese, tuna fish.'"],
  ["Fiorentina", "Deliveroo: 'Tomato, special proper cheese, pepperoni, spinach, and eggs.'"],
  ["Oriental", "Deliveroo: 'Tomato, special proper cheese, smoked beef, and goat cheese.'"],
  ["Cheeseburger", null],
  ["Proper", "Deliveroo: 'Tomato, special proper cheese, pepperoni, smoked beef, and mushrooms.'"],
  ["Rucola", "Deliveroo (one listing): 'Tomato, special proper cheese, smoked beef, sliced Parmesan, and rucola.' Another listing says mushrooms. Verify."],
  ["Macho", "Deliveroo: 'Tomato, special proper cheese, meatballs chicken smoked beef, herb cipollini, and macho sauce.'"],
  ["Chicken", "Deliveroo: 'Tomato, special proper cheese, chicken, and mushrooms.'"],
  ["Chicken BBQ", null],
  ["Chicken Feast", null],
  ["4 Cheeses", "Deliveroo: 'Tomato, special proper cheese, goat cheese, Parmesan, and Gorgonzola.'"],
  ["Veggie Deluxe", null],
  ["077 No Time to Die", null],
  ["Loca", "Deliveroo: 'tomato sauce, special proper cheese, peperoni, loca sauce'"],
  ["Truffle", null],
  ["Supreme Veggie", null],
  ["Artichoke & Eggplant", null],
  ["4 Seasons", null],
  ["Hawai Tropical", null],
  ["White Chicken", null],
];

const OTHER: [string, string, string | null][] = [
  ["Garlic Bread", "Garlic Bread", null],
  ["Garlic Bread", "Cheesy Garlic Bread", null],
  ["Desserts", "Trilece", "Listed in the brief 'where confirmed on the current menu' — confirm before publishing."],
];

const PACKAGES = [
  "Office Pizza Lunch", "Small Group Catering", "Medium Group Catering", "Large Event Catering", "Custom Catering",
];

export async function seedBaseData() {
  const catIds: Record<string, string> = {};
  for (const [i, c] of CATEGORIES.entries()) {
    const slug = slugify(c.name);
    const [existing] = await db.select().from(s.categories).where(eq(s.categories.slug, slug));
    if (existing) { catIds[c.name] = existing.id; continue; }
    const id = crypto.randomUUID();
    await db.insert(s.categories).values({ id, name: c.name, slug, description: c.description, sortOrder: i });
    catIds[c.name] = id;
  }

  const SOURCE = "Name from owner's brief. NOT VERIFIED: add description, sizes, prices, dietary labels and allergens before publishing.";
  const items: [string, string, string | null][] = [...PIZZAS.map(([n, note]) => ["Pizzas", n, note] as [string, string, string | null]), ...OTHER];
  let added = 0;
  for (const [i, [cat, name, note]] of items.entries()) {
    const slug = slugify(name);
    const [existing] = await db.select({ id: s.products.id }).from(s.products).where(eq(s.products.slug, slug));
    if (existing) continue;
    await db.insert(s.products).values({
      name, slug, categoryId: catIds[cat], published: false, sortOrder: i,
      sourceNote: note ? `${SOURCE}\n${note}` : SOURCE,
    });
    added++;
  }

  for (const [i, name] of PACKAGES.entries()) {
    const slug = slugify(name);
    const [existing] = await db.select({ id: s.packages.id }).from(s.packages).where(eq(s.packages.slug, slug));
    if (existing) continue;
    await db.insert(s.packages).values({ name, slug, pricing: "QUOTE", active: false, sortOrder: i });
  }

  const [zone] = await db.select().from(s.deliveryZones);
  if (!zone) {
    await db.insert(s.deliveryZones).values({ name: "Finchley Central (N3)", postcodes: "N3", feePence: null, active: true });
  }

  console.log(`Seed complete: ${added} draft products added. Nothing is published or priced.`);
}


