// One-off content updates applied at server start. Each runs exactly once per database
// (tracked in the settings table), so later edits made in the admin are never overwritten.
import { eq } from "drizzle-orm";
import { db, s } from "./index";
import { MENU_PHOTOS } from "./menu-photos.generated";

// Prices and photos supplied by the owner on 28 Nov 2026 (11.5" pizzas).
const PIZZA_SIZE = '11.5"';
const DEFAULT_PIZZA_PENCE = 750;
const FAMILY_SIZE = "Family size";
const FAMILY_PENCE = 3000;
const PIZZA_PRICES: Record<string, number> = { margherita: 750, macho: 1095, "pepperoni-beast": 800 };
// Descriptions from the shop's own delivery listings (only the ones that match the pizza).
const DESCRIPTIONS: Record<string, string> = {
  margherita: "Tomato and special Proper cheese.",
  "supreme-margherita": "Tomato, Proper cheese, cherry tomato and pesto.",
  "funghi-heaven": "Tomato, special Proper cheese and mixed mushrooms.",
  tuna: "Tomato, special Proper cheese and tuna.",
  fiorentina: "Tomato, special Proper cheese, pepperoni, spinach and egg.",
  oriental: "Tomato, special Proper cheese, smoked beef and goat cheese.",
  proper: "Tomato, special Proper cheese, pepperoni, smoked beef and mushrooms.",
  macho: "Tomato, special Proper cheese, chicken, smoked beef, herbs and our Macho sauce.",
  chicken: "Tomato, special Proper cheese, chicken and mushrooms.",
  "4-cheeses": "Tomato, special Proper cheese, goat cheese, Parmesan and Gorgonzola.",
  loca: "Tomato, special Proper cheese, pepperoni and Loca sauce.",
};

type Patch = { id: string; run: () => Promise<void> };

const PATCHES: Patch[] = [
  {
    id: "2026-11-28-pizza-prices-photos",
    run: async () => {
      const [cat] = await db.select().from(s.categories).where(eq(s.categories.slug, "pizzas"));
      if (!cat) return;
      const pizzas = await db.select().from(s.products).where(eq(s.products.categoryId, cat.id));
      for (const p of pizzas) {
        const opts = await db.select().from(s.productOptions).where(eq(s.productOptions.productId, p.id));
        if (!opts.length)
          await db.insert(s.productOptions).values([
            { productId: p.id, name: PIZZA_SIZE, pricePence: PIZZA_PRICES[p.slug] ?? DEFAULT_PIZZA_PENCE, sortOrder: 0 },
            { productId: p.id, name: FAMILY_SIZE, pricePence: FAMILY_PENCE, sortOrder: 1 },
          ]);
        let imageId = p.imageId;
        if (!imageId && MENU_PHOTOS[p.slug]) {
          imageId = crypto.randomUUID();
          await db.insert(s.images).values({ id: imageId, mime: "image/webp", data: Buffer.from(MENU_PHOTOS[p.slug], "base64"), width: 480, height: 480, alt: p.name });
        }
        await db.update(s.products).set({
          published: true, imageId, description: p.description ?? DESCRIPTIONS[p.slug] ?? null,
          featured: ["margherita", "pepperoni-beast", "proper", "macho", "cheeseburger"].includes(p.slug),
          sourceNote: null, updatedAt: new Date(),
        }).where(eq(s.products.id, p.id));
      }
    },
  },
  {
    // Owner, 28 Nov 2026: three sizes on every pizza. 15.5" = 11.5" price + £5; family size is 23.5" (£30).
    id: "2026-11-28-pizza-sizes-more-photos",
    run: async () => {
      const [cat] = await db.select().from(s.categories).where(eq(s.categories.slug, "pizzas"));
      if (!cat) return;
      const pizzas = await db.select().from(s.products).where(eq(s.products.categoryId, cat.id));
      for (const p of pizzas) {
        const opts = await db.select().from(s.productOptions).where(eq(s.productOptions.productId, p.id));
        const small = opts.find((o) => o.name === PIZZA_SIZE);
        const family = opts.find((o) => o.name === FAMILY_SIZE);
        if (family) await db.update(s.productOptions).set({ name: '23.5"', sortOrder: 2 }).where(eq(s.productOptions.id, family.id));
        else if (!opts.some((o) => o.name === '23.5"')) await db.insert(s.productOptions).values({ productId: p.id, name: '23.5"', pricePence: FAMILY_PENCE, sortOrder: 2 });
        if (small?.pricePence != null && !opts.some((o) => o.name === '15.5"'))
          await db.insert(s.productOptions).values({ productId: p.id, name: '15.5"', pricePence: small.pricePence + 500, sortOrder: 1 });
        if (!p.imageId && MENU_PHOTOS[p.slug]) {
          const imageId = crypto.randomUUID();
          await db.insert(s.images).values({ id: imageId, mime: "image/webp", data: Buffer.from(MENU_PHOTOS[p.slug], "base64"), width: 480, height: 480, alt: p.name });
          await db.update(s.products).set({ imageId, updatedAt: new Date() }).where(eq(s.products.id, p.id));
        }
      }
    },
  },
  {
    // Owner, 28 Nov 2026: use the shop menu prices for all three sizes, plus dough and Macho sauce.
    id: "2026-11-28-shop-menu-prices",
    run: async () => {
      const MENU: Record<string, { p: [number, number, number]; d: string }> = {
        margherita: { p: [750, 1000, 2500], d: "Tomato and special Proper cheese." },
        "supreme-margherita": { p: [950, 1250, 2695], d: "Tomato, Proper cheese, cherry tomato and pesto." },
        vegetarian: { p: [995, 1500, 3000], d: "Tomato, special Proper cheese, fresh tomato, mixed peppers and sweetcorn." },
        "funghi-heaven": { p: [895, 1500, 2895], d: "Tomato, special Proper cheese and mixed mushrooms." },
        "pepperoni-beast": { p: [995, 1800, 3400], d: "Tomato, special Proper cheese, pepperoni and mushrooms." },
        tuna: { p: [995, 1650, 3300], d: "Tomato, special Proper cheese and tuna." },
        fiorentina: { p: [1095, 1750, 3300], d: "Tomato, special Proper cheese, pepperoni, spinach and egg." },
        oriental: { p: [1095, 1750, 3300], d: "Tomato, special Proper cheese, smoked beef and goat cheese." },
        cheeseburger: { p: [1095, 1800, 3800], d: "Tomato, special Proper cheese, chicken meatballs, red onion, iceberg lettuce, ketchup, burger sauce and pickles." },
        truffle: { p: [1195, 1950, 4000], d: "Béchamel sauce, special Proper cheese, fresh mushrooms, truffle paste and truffle oil." },
        "supreme-veggie": { p: [1095, 1700, 2800], d: "Tomato, special Proper cheese, spinach, mushrooms and red onion." },
        proper: { p: [1095, 1800, 3500], d: "Tomato, special Proper cheese, pepperoni, smoked beef and mushrooms." },
        rucola: { p: [1095, 1800, 3300], d: "Tomato, special Proper cheese, smoked beef, sliced Parmesan and rocket." },
        "artichoke-and-eggplant": { p: [1000, 1650, 3200], d: "Tomato, special Proper cheese, artichoke and aubergine." },
        "4-seasons": { p: [995, 1800, 3000], d: "Tomato, special Proper cheese, roast beef, pepperoni, olives and fresh basil." },
        macho: { p: [1095, 1800, 3500], d: "Tomato, special Proper cheese, chicken meatballs, smoked beef, herbs and Macho sauce." },
        chicken: { p: [995, 1650, 3000], d: "Tomato, special Proper cheese, chicken and mushrooms." },
        "chicken-bbq": { p: [1095, 1700, 3200], d: "Tomato, special Proper cheese, chicken, BBQ sauce and herbs." },
        "white-chicken": { p: [1095, 1800, 3300], d: "Tomato, special Proper cheese, smoked beef, white chicken, Macho sauce and herbs." },
        "veggie-deluxe": { p: [1095, 1650, 3300], d: "Tomato, special Proper cheese, mushrooms, aubergine, courgette, onions and herbs." },
        "4-cheeses": { p: [995, 1700, 3300], d: "Tomato, special Proper cheese, goat cheese, Parmesan and Gorgonzola." },
        "hawai-tropical": { p: [1095, 1700, 3200], d: "Tomato, special Proper cheese, turkey bacon and pineapple." },
        "077-no-time-to-die": { p: [1095, 1750, 4000], d: "Only for the brave! Tomato sauce and cheese plus 5 ingredients of your choice." },
      };
      const SIZES = ['11.5"', '15.5"', '23.5"'];
      const [cat] = await db.select().from(s.categories).where(eq(s.categories.slug, "pizzas"));
      if (cat) {
        const pizzas = await db.select().from(s.products).where(eq(s.products.categoryId, cat.id));
        for (const p of pizzas) {
          const m = MENU[p.slug];
          if (!m) { // not on the shop menu (e.g. Chicken Feast, Loca): hide until priced
            await db.update(s.products).set({ published: false, updatedAt: new Date() }).where(eq(s.products.id, p.id));
            continue;
          }
          await db.delete(s.productOptions).where(eq(s.productOptions.productId, p.id));
          await db.insert(s.productOptions).values(SIZES.map((name, i) => ({ productId: p.id, name, pricePence: m.p[i], sortOrder: i })));
          let imageId = p.imageId;
          if (!imageId && MENU_PHOTOS[p.slug]) {
            imageId = crypto.randomUUID();
            await db.insert(s.images).values({ id: imageId, mime: "image/webp", data: Buffer.from(MENU_PHOTOS[p.slug], "base64"), width: 480, height: 480, alt: p.name });
          }
          await db.update(s.products).set({ published: true, description: m.d, imageId, sourceNote: null, updatedAt: new Date() }).where(eq(s.products.id, p.id));
        }
      }
      // Fresh dough
      let [dough] = await db.select().from(s.categories).where(eq(s.categories.slug, "fresh-dough"));
      if (!dough) {
        const id = crypto.randomUUID();
        await db.insert(s.categories).values({ id, name: "Fresh Dough", slug: "fresh-dough", description: "Our pizza dough, freshly made the same day.", sortOrder: 7 });
        [dough] = await db.select().from(s.categories).where(eq(s.categories.id, id));
      }
      const addProduct = async (slug: string, name: string, categoryId: string, description: string, option: string, pence: number) => {
        const [exists] = await db.select().from(s.products).where(eq(s.products.slug, slug));
        if (exists) return;
        const id = crypto.randomUUID();
        await db.insert(s.products).values({ id, name, slug, categoryId, description, published: true, sortOrder: 0 });
        await db.insert(s.productOptions).values({ productId: id, name: option, pricePence: pence });
      };
      await addProduct("fresh-pizza-dough", "Fresh pizza dough ball", dough.id, "Freshly made the same day. Sold per ball.", "1 ball", 70);
      const [dips] = await db.select().from(s.categories).where(eq(s.categories.slug, "dips-and-sauces"));
      if (dips) await addProduct("macho-sauce-1kg", "Macho sauce (1 kg)", dips.id, "Our signature Macho sauce, by the kilo.", "1 kg", 1200);
    },
  },
];

export async function runPatches() {
  let applied = 0;
  for (const p of PATCHES) {
    const key = `patch:${p.id}`;
    const [done] = await db.select().from(s.settings).where(eq(s.settings.key, key));
    if (done) continue;
    await p.run();
    await db.insert(s.settings).values({ key, value: { v: new Date().toISOString() } });
    applied++;
  }
  return applied;
}

