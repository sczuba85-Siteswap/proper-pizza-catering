"use server";
import { and, eq, isNotNull, ne } from "drizzle-orm";
import { db, s } from "@/db";
import { adminAction, bool, int, str } from "@/lib/admin";
import { audit } from "@/lib/auth";
import { parsePounds } from "@/lib/money";
import { saveUpload } from "@/lib/images";

const slugify = (v: string) => v.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 150);
async function uniqueSlug(table: typeof s.products | typeof s.categories | typeof s.packages, base: string, exceptId?: string) {
  let slug = slugify(base) || "item", n = 1;
  for (;;) {
    const [hit] = await db.select({ id: table.id }).from(table).where(exceptId ? and(eq(table.slug, slug), ne(table.id, exceptId)) : eq(table.slug, slug));
    if (!hit) return slug;
    slug = `${slugify(base)}-${++n}`;
  }
}

export async function createProduct(fd: FormData) {
  return adminAction("menu.manage", "/admin/menu", async (u) => {
    const name = str(fd, "name"); if (!name) throw new Error("Enter a product name.");
    const categoryId = str(fd, "categoryId"); if (!categoryId) throw new Error("Choose a category.");
    const id = crypto.randomUUID();
    await db.insert(s.products).values({ id, name, slug: await uniqueSlug(s.products, name), categoryId, published: false });
    await audit(u.id, "product.create", "product", id, { name });
    return { message: "Product added as a draft. Add a size and price, then publish.", redirectTo: `/admin/menu/${id}` };
  });
}

export async function saveProduct(fd: FormData) {
  const id = str(fd, "id");
  return adminAction("menu.manage", `/admin/menu/${id}`, async (u) => {
    const [prev] = await db.select().from(s.products).where(eq(s.products.id, id));
    if (!prev) throw new Error("Product not found.");
    const name = str(fd, "name"); if (!name) throw new Error("Enter a product name.");
    const canPrice = u.permissions.has("pricing.manage");

    // Sizes / portions (rows are parallel arrays; blank new rows are ignored)
    const ids = fd.getAll("opt_id").map(String), names = fd.getAll("opt_name").map((v) => String(v).trim());
    const prices = fd.getAll("opt_price").map(String), serves = fd.getAll("opt_serves").map((v) => String(v).trim());
    const active = new Set(fd.getAll("opt_active").map(String)), remove = new Set(fd.getAll("opt_remove").map(String));
    const existing = await db.select().from(s.productOptions).where(eq(s.productOptions.productId, id));
    const priceChanges: unknown[] = [];
    for (let i = 0; i < names.length; i++) {
      const oid = ids[i] ?? "";
      if (oid) {
        const cur = existing.find((x) => x.id === oid);
        if (!cur) continue;
        if (remove.has(oid)) { await db.delete(s.productOptions).where(eq(s.productOptions.id, oid)); continue; }
        if (!names[i]) throw new Error("Every size needs a name.");
        let pricePence = cur.pricePence;
        if (canPrice) { pricePence = parsePounds(prices[i]); if (pricePence !== cur.pricePence) priceChanges.push({ size: names[i], from: cur.pricePence, to: pricePence }); }
        await db.update(s.productOptions).set({ name: names[i], pricePence, servesNote: serves[i] || null, active: active.has(oid), sortOrder: i }).where(eq(s.productOptions.id, oid));
      } else if (names[i]) {
        const pricePence = canPrice ? parsePounds(prices[i]) : null;
        if (pricePence !== null) priceChanges.push({ size: names[i], from: null, to: pricePence });
        await db.insert(s.productOptions).values({ productId: id, name: names[i], pricePence, servesNote: serves[i] || null, active: true, sortOrder: i });
      }
    }

    let published = bool(fd, "published");
    let note = "Product saved.";
    if (published) {
      const priced = await db.select({ id: s.productOptions.id }).from(s.productOptions).where(and(eq(s.productOptions.productId, id), eq(s.productOptions.active, true), isNotNull(s.productOptions.pricePence)));
      if (!priced.length) { published = false; note = "Saved as a draft. Add at least one size with a price before showing it on the website."; }
    }
    const imageId = await saveUpload(fd.get("image"), name);
    const dietary = ["vegetarian", "vegan", "gluten-free", "halal"].filter((d) => fd.get(`diet_${d}`) === "on");
    await db.update(s.products).set({
      name, slug: await uniqueSlug(s.products, str(fd, "slug") || name, id), description: str(fd, "description") || null,
      categoryId: str(fd, "categoryId") || prev.categoryId, published, available: bool(fd, "available"), featured: bool(fd, "featured"),
      minQuantity: int(fd, "minQuantity", { min: 1, max: 500, optional: true }) ?? 1, sortOrder: int(fd, "sortOrder", { optional: true }) ?? 0,
      dietaryLabels: dietary, dietaryVerified: bool(fd, "dietaryVerified"),
      allergenInfo: str(fd, "allergenInfo") || null, allergensApproved: bool(fd, "allergensApproved"), updatedAt: new Date(),
      imageId: imageId ?? (bool(fd, "removeImage") ? null : prev.imageId),
      // once the owner has reviewed and published, the "unverified" note is no longer needed
      sourceNote: published ? null : prev.sourceNote,
    }).where(eq(s.products.id, id));
    await audit(u.id, "product.update", "product", id, { name, published, priceChanges });
    return note;
  });
}

export async function quickToggle(fd: FormData) {
  return adminAction("menu.manage", "/admin/menu", async (u) => {
    const id = str(fd, "id");
    const [p] = await db.select().from(s.products).where(eq(s.products.id, id));
    if (!p) throw new Error("Product not found.");
    await db.update(s.products).set({ available: !p.available, updatedAt: new Date() }).where(eq(s.products.id, id));
    await audit(u.id, "product.availability", "product", id, { available: !p.available });
    return `${p.name} is now ${p.available ? "sold out" : "available"}.`;
  });
}

export async function deleteProduct(fd: FormData) {
  const id = str(fd, "id");
  return adminAction("menu.manage", `/admin/menu/${id}`, async (u) => {
    if (fd.get("confirm") !== "on") throw new Error("Tick the box to confirm.");
    await db.delete(s.products).where(eq(s.products.id, id));
    await audit(u.id, "product.delete", "product", id, null);
    return { message: "Product deleted.", redirectTo: "/admin/menu" };
  });
}

export async function saveCategory(fd: FormData) {
  return adminAction("menu.manage", "/admin/menu", async (u) => {
    const name = str(fd, "name"); if (!name) throw new Error("Enter a category name.");
    const id = str(fd, "id");
    const parentId = str(fd, "parentId") || null;
    if (parentId && parentId === id) throw new Error("A category can't be inside itself.");
    const vals = { name, description: str(fd, "description") || null, parentId, sortOrder: int(fd, "sortOrder", { optional: true }) ?? 0, active: id ? bool(fd, "active") : true };
    if (id) await db.update(s.categories).set({ ...vals, slug: await uniqueSlug(s.categories, name, id) }).where(eq(s.categories.id, id));
    else await db.insert(s.categories).values({ ...vals, slug: await uniqueSlug(s.categories, name) });
    await audit(u.id, id ? "category.update" : "category.create", "category", id || null, { name });
    return "Category saved.";
  });
}
