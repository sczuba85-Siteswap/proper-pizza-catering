import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, s } from "@/db";
import { requirePermission } from "@/lib/auth";
import { penceToPounds } from "@/lib/money";
import { Card, PageHead } from "@/components/admin/ui";
import { deleteProduct, saveProduct } from "../actions";
import { DIETARY } from "../dietary";

export const metadata = { title: "Edit product" };

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("menu.manage");
  const { id } = await params;
  const [p] = await db.select().from(s.products).where(eq(s.products.id, id));
  if (!p) notFound();
  const cats = await db.select().from(s.categories).orderBy(asc(s.categories.sortOrder));
  const opts = await db.select().from(s.productOptions).where(eq(s.productOptions.productId, id)).orderBy(asc(s.productOptions.sortOrder));
  const canPrice = user.permissions.has("pricing.manage");
  const blanks = Math.max(1, 3 - opts.length);
  return (
    <>
      <PageHead title={p.name} back={{ href: "/admin/menu", label: "Menu" }} />
      {p.sourceNote && <p className="mb-4 whitespace-pre-line rounded-sm border-l-4 border-crosta bg-white p-3 text-sm"><strong>Check before publishing:</strong> {p.sourceNote}</p>}
      <form action={saveProduct} className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <input type="hidden" name="id" value={p.id} />
        <div className="space-y-6">
          <Card title="Details">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="field sm:col-span-2"><label htmlFor="name">Name</label><input id="name" name="name" defaultValue={p.name} className="input" required /></div>
              <div className="field sm:col-span-2"><label htmlFor="description">Description shown to customers</label><textarea id="description" name="description" defaultValue={p.description ?? ""} className="input" rows={3} placeholder="Ingredients as made in your kitchen" /></div>
              <div className="field"><label htmlFor="categoryId">Category</label><select id="categoryId" name="categoryId" defaultValue={p.categoryId} className="input">{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
              <div className="field"><label htmlFor="minQuantity">Minimum quantity</label><input id="minQuantity" name="minQuantity" type="number" min={1} defaultValue={p.minQuantity} className="input" /></div>
              <div className="field"><label htmlFor="sortOrder">Position in list</label><input id="sortOrder" name="sortOrder" type="number" defaultValue={p.sortOrder} className="input" /></div>
              <div className="field"><label htmlFor="slug">Web address</label><input id="slug" name="slug" defaultValue={p.slug} className="input" /></div>
            </div>
          </Card>
          <Card title="Sizes and prices">
            {!canPrice && <p className="mb-3 text-sm text-forno-soft">You can rename sizes, but only the owner can change prices.</p>}
            <div className="space-y-2">
              <div className="hidden grid-cols-[1.2fr_0.8fr_1.2fr_auto_auto] gap-2 text-xs font-semibold text-forno-soft sm:grid"><span>Size / portion</span><span>Catering price £</span><span>Serves (optional)</span><span>On</span><span>Remove</span></div>
              {opts.map((o) => (
                <div key={o.id} className="grid grid-cols-2 gap-2 sm:grid-cols-[1.2fr_0.8fr_1.2fr_auto_auto] sm:items-center">
                  <input type="hidden" name="opt_id" value={o.id} />
                  <input name="opt_name" defaultValue={o.name} className="input" aria-label="Size name" />
                  <input name="opt_price" defaultValue={penceToPounds(o.pricePence)} inputMode="decimal" className="input" aria-label="Price" readOnly={!canPrice} />
                  <input name="opt_serves" defaultValue={o.servesNote ?? ""} className="input" aria-label="Serves" placeholder="e.g. serves 3–4" />
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="opt_active" value={o.id} defaultChecked={o.active} className="h-5 w-5 accent-basilico" /><span className="sm:sr-only">Active</span></label>
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="opt_remove" value={o.id} className="h-5 w-5 accent-pomodoro" /><span className="sm:sr-only">Remove</span></label>
                </div>
              ))}
              {Array.from({ length: blanks }).map((_, i) => (
                <div key={`n${i}`} className="grid grid-cols-2 gap-2 sm:grid-cols-[1.2fr_0.8fr_1.2fr_auto_auto]">
                  <input type="hidden" name="opt_id" value="" />
                  <input name="opt_name" placeholder={i === 0 && !opts.length ? 'e.g. 15.5"' : "Add another size"} className="input" aria-label="New size name" />
                  <input name="opt_price" placeholder="0.00" inputMode="decimal" className="input" aria-label="New size price" readOnly={!canPrice} />
                  <input name="opt_serves" placeholder="Serves" className="input" aria-label="New size serves" />
                </div>
              ))}
            </div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="On the website">
            <label className="flex items-center gap-3 py-1"><input type="checkbox" name="published" defaultChecked={p.published} className="h-5 w-5 accent-basilico" /> Show on website</label>
            <label className="flex items-center gap-3 py-1"><input type="checkbox" name="available" defaultChecked={p.available} className="h-5 w-5 accent-basilico" /> Available to order (untick if sold out)</label>
            <label className="flex items-center gap-3 py-1"><input type="checkbox" name="featured" defaultChecked={p.featured} className="h-5 w-5 accent-basilico" /> Feature on the home page</label>
          </Card>
          <Card title="Photo">
            {p.imageId && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/images/${p.imageId}`} alt="" className="mb-3 aspect-square w-40 rounded-sm object-cover" />
            )}
            <input type="file" name="image" accept="image/*" className="block w-full text-sm" aria-label="Upload photo" />
            <p className="hint">Use your own photos of this pizza. JPG, PNG or phone photos up to 10 MB.</p>
            {p.imageId && <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" name="removeImage" className="accent-pomodoro" /> Remove photo</label>}
          </Card>
          <Card title="Dietary labels">
            <div className="grid grid-cols-2 gap-1">
              {DIETARY.map((d) => <label key={d} className="flex items-center gap-2 py-1 capitalize"><input type="checkbox" name={`diet_${d}`} defaultChecked={(p.dietaryLabels ?? []).includes(d)} className="h-5 w-5 accent-basilico" />{d.replace("-", " ")}</label>)}
            </div>
            <label className="mt-3 flex items-start gap-2 rounded-sm bg-farina p-2 text-sm"><input type="checkbox" name="dietaryVerified" defaultChecked={p.dietaryVerified} className="mt-0.5 h-5 w-5 accent-basilico" /> I&apos;ve checked these labels are correct. Labels only show on the website once this is ticked.</label>
          </Card>
          <Card title="Allergens">
            <textarea name="allergenInfo" defaultValue={p.allergenInfo ?? ""} rows={4} className="input" placeholder="e.g. Contains: gluten (wheat), milk. May contain: egg." aria-label="Allergen information" />
            <label className="mt-3 flex items-start gap-2 rounded-sm bg-farina p-2 text-sm"><input type="checkbox" name="allergensApproved" defaultChecked={p.allergensApproved} className="mt-0.5 h-5 w-5 accent-basilico" /> This allergen information is approved by the business. It only shows on the website once this is ticked.</label>
          </Card>
          <button className="btn btn-primary w-full">Save product</button>
        </div>
      </form>
      <form action={deleteProduct} className="mt-8"><input type="hidden" name="id" value={p.id} /><button className="text-sm text-pomodoro underline">Delete this product</button></form>
    </>
  );
}
