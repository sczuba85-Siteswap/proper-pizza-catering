import "server-only";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { db, s } from "@/db";

export type MenuProduct = {
  id: string; name: string; slug: string; description: string | null; imageId: string | null;
  featured: boolean; minQuantity: number; dietary: string[]; allergenInfo: string | null;
  options: { id: string; name: string; pricePence: number; servesNote: string | null }[];
};
export type MenuCategory = { id: string; name: string; slug: string; description: string | null; parentId: string | null; products: MenuProduct[] };

/** Only published, available products with at least one priced option are shown publicly. */
export async function getPublicMenu(): Promise<MenuCategory[]> {
  const cats = await db.select().from(s.categories).where(eq(s.categories.active, true)).orderBy(asc(s.categories.sortOrder), asc(s.categories.name));
  const prods = await db.select().from(s.products).where(and(eq(s.products.published, true), eq(s.products.available, true))).orderBy(asc(s.products.sortOrder), asc(s.products.name));
  const opts = await db.select().from(s.productOptions).where(and(eq(s.productOptions.active, true), isNotNull(s.productOptions.pricePence))).orderBy(asc(s.productOptions.sortOrder), asc(s.productOptions.pricePence));
  const byProduct = new Map<string, MenuProduct["options"]>();
  for (const o of opts) {
    const arr = byProduct.get(o.productId) ?? [];
    arr.push({ id: o.id, name: o.name, pricePence: o.pricePence!, servesNote: o.servesNote });
    byProduct.set(o.productId, arr);
  }
  return cats.map((c) => ({
    id: c.id, name: c.name, slug: c.slug, description: c.description, parentId: c.parentId,
    products: prods.filter((p) => p.categoryId === c.id && byProduct.has(p.id)).map((p) => ({
      id: p.id, name: p.name, slug: p.slug, description: p.description, imageId: p.imageId, featured: p.featured, minQuantity: p.minQuantity,
      dietary: p.dietaryVerified ? (p.dietaryLabels ?? []) : [],
      allergenInfo: p.allergensApproved ? p.allergenInfo : null,
      options: byProduct.get(p.id)!,
    })),
  })).filter((c) => c.products.length > 0);
}

export async function getPublicPackages() {
  const pk = await db.select().from(s.packages).where(eq(s.packages.active, true)).orderBy(asc(s.packages.sortOrder));
  const items = await db.select({ i: s.packageItems, pName: s.products.name }).from(s.packageItems).leftJoin(s.products, eq(s.packageItems.productId, s.products.id));
  return pk.map((p) => ({ ...p, items: items.filter((r) => r.i.packageId === p.id).map((r) => ({ label: r.i.label || r.pName || "Item", quantity: r.i.quantity })) }));
}
export type PublicPackage = Awaited<ReturnType<typeof getPublicPackages>>[number];
