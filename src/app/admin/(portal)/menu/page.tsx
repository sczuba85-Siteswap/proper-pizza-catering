import Link from "next/link";
import { asc } from "drizzle-orm";
import { db, s } from "@/db";
import { requirePermission } from "@/lib/auth";
import { gbp } from "@/lib/money";
import { Card, PageHead } from "@/components/admin/ui";
import { createProduct, quickToggle } from "./actions";

export const metadata = { title: "Menu" };

export default async function MenuAdmin() {
  await requirePermission("menu.manage");
  const cats = await db.select().from(s.categories).orderBy(asc(s.categories.sortOrder));
  const prods = await db.select().from(s.products).orderBy(asc(s.products.sortOrder), asc(s.products.name));
  const opts = await db.select().from(s.productOptions).orderBy(asc(s.productOptions.sortOrder));
  const drafts = prods.filter((p) => !p.published).length;
  return (
    <>
      <PageHead title="Menu"><Link href="/admin/menu/categories" className="btn btn-ghost">Categories</Link></PageHead>
      {drafts > 0 && <p className="mb-4 rounded-sm bg-farina p-3 text-sm"><strong>{drafts} items are drafts</strong> and hidden from customers. Open each one, check the name and description, add sizes and prices, then tick <em>Show on website</em>. Never guess allergens.</p>}
      <Card title="Add a product" className="mb-6">
        <form action={createProduct} className="grid gap-2 sm:grid-cols-[2fr_1fr_auto]">
          <input name="name" placeholder="Product name" className="input" required aria-label="Product name" />
          <select name="categoryId" className="input" required aria-label="Category">{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <button className="btn btn-green">Add product</button>
        </form>
      </Card>
      {cats.map((c) => {
        const list = prods.filter((p) => p.categoryId === c.id);
        return (
          <section key={c.id} className="mb-6">
            <h2 className="mb-2 text-xl font-semibold">{c.name} <span className="text-sm font-normal text-forno-soft">({list.length}){!c.active && " · hidden category"}</span></h2>
            <ul className="divide-y divide-forno/8 rounded-sm bg-white shadow-sm">
              {list.length === 0 && <li className="p-3 text-sm text-forno-soft">No products.</li>}
              {list.map((p) => {
                const o = opts.filter((x) => x.productId === p.id && x.active);
                return (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 p-3">
                    {p.imageId ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/images/${p.imageId}`} alt="" className="h-12 w-12 rounded-sm object-cover" />
                    ) : <span className="flex h-12 w-12 items-center justify-center rounded-sm bg-farina text-xs text-forno-soft">No photo</span>}
                    <div className="min-w-0 flex-1">
                      <Link href={`/admin/menu/${p.id}`} className="font-semibold underline">{p.name}</Link>
                      <p className="text-sm text-forno-soft">{o.length ? o.map((x) => `${x.name} ${x.pricePence === null ? "(no price)" : gbp(x.pricePence)}`).join(" · ") : "No sizes or prices yet"}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.published ? "bg-emerald-100 text-emerald-900" : "bg-stone-200 text-stone-700"}`}>{p.published ? "On website" : "Draft"}</span>
                    <form action={quickToggle}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="field" value="available" />
                      <button className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.available ? "bg-sky-100 text-sky-900" : "bg-red-100 text-red-900"}`} title="Tap to switch">{p.available ? "Available" : "Sold out"}</button></form>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
