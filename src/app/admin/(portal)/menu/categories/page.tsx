import { asc } from "drizzle-orm";
import { db, s } from "@/db";
import { requirePermission } from "@/lib/auth";
import { Card, PageHead } from "@/components/admin/ui";
import { saveCategory } from "../actions";

export const metadata = { title: "Categories" };

export default async function Categories() {
  await requirePermission("menu.manage");
  const cats = await db.select().from(s.categories).orderBy(asc(s.categories.sortOrder));
  return (
    <>
      <PageHead title="Categories" back={{ href: "/admin/menu", label: "Menu" }} />
      <Card>
        <ul className="divide-y divide-forno/10">
          {cats.map((c) => (
            <li key={c.id} className="py-3">
              <form action={saveCategory} className="grid gap-2 md:grid-cols-[1.2fr_1.5fr_1fr_80px_auto_auto] md:items-center">
                <input type="hidden" name="id" value={c.id} />
                <input name="name" defaultValue={c.name} className="input" aria-label="Name" />
                <input name="description" defaultValue={c.description ?? ""} placeholder="Description (optional)" className="input" aria-label="Description" />
                <select name="parentId" defaultValue={c.parentId ?? ""} className="input" aria-label="Inside category"><option value="">Top level</option>{cats.filter((x) => x.id !== c.id).map((x) => <option key={x.id} value={x.id}>Inside {x.name}</option>)}</select>
                <input name="sortOrder" type="number" defaultValue={c.sortOrder} className="input" aria-label="Order" />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={c.active} className="accent-basilico" /> Shown</label>
                <button className="btn btn-ghost">Save</button>
              </form>
            </li>
          ))}
        </ul>
        <form action={saveCategory} className="mt-4 grid gap-2 border-t border-forno/10 pt-4 sm:grid-cols-[1fr_1fr_auto]">
          <input name="name" placeholder="New category" className="input" required aria-label="New category name" />
          <select name="parentId" className="input" aria-label="Inside category"><option value="">Top level</option>{cats.map((x) => <option key={x.id} value={x.id}>Subcategory of {x.name}</option>)}</select>
          <button className="btn btn-green">Add category</button>
        </form>
      </Card>
    </>
  );
}
