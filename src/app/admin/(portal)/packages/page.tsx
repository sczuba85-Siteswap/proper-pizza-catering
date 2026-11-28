import { asc, eq } from "drizzle-orm";
import { db, s } from "@/db";
import { PACKAGE_PRICING } from "@/db/schema";
import { adminAction, bool, int, optStr, str } from "@/lib/admin";
import { audit, requirePermission } from "@/lib/auth";
import { parsePounds, penceToPounds } from "@/lib/money";
import { saveUpload } from "@/lib/images";
import { Card, PageHead } from "@/components/admin/ui";

export const metadata = { title: "Packages" };
const PRICING_LABEL = { FIXED: "One price for the package", PER_HEAD: "Price per person", QUOTE: "Quote only (no online price)" } as const;
const slugify = (v: string) => v.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function savePackage(fd: FormData) {
  "use server";
  await adminAction("packages.manage", "/admin/packages", async (u) => {
    const id = optStr(fd, "id"); const name = str(fd, "name").slice(0, 160);
    if (!name) throw new Error("Enter a package name.");
    const pricing = str(fd, "pricing") as (typeof PACKAGE_PRICING)[number];
    if (!(PACKAGE_PRICING as readonly string[]).includes(pricing)) throw new Error("Choose how it's priced.");
    let price: number | null, minOrder: number | null;
    try { price = parsePounds(fd.get("price")); minOrder = parsePounds(fd.get("minOrder")); } catch (e) { throw new Error((e as Error).message); }
    const prev = id ? (await db.select().from(s.packages).where(eq(s.packages.id, id)))[0] : undefined;
    if ((price !== (prev?.pricePence ?? null) || minOrder !== (prev?.minOrderPence ?? null)) && !u.permissions.has("pricing.manage")) throw new Error("Only the owner can change package prices.");
    const active = bool(fd, "active");
    if (active && pricing !== "QUOTE" && price === null) throw new Error("Add a price, or set it to quote only, before showing it on the website.");
    const imageId = (await saveUpload(fd.get("image"), name)) ?? prev?.imageId ?? null;
    const values = {
      name, summary: optStr(fd, "summary"), servingAssumption: optStr(fd, "servingAssumption"), pricing, pricePence: price,
      minGuests: int(fd, "minGuests", { optional: true, min: 1 }), maxGuests: int(fd, "maxGuests", { optional: true, min: 1 }),
      minOrderPence: minOrder, imageId, active, sortOrder: int(fd, "sortOrder", { optional: true }) ?? 0,
    };
    let pid = id;
    if (id) await db.update(s.packages).set(values).where(eq(s.packages.id, id));
    else { pid = crypto.randomUUID(); await db.insert(s.packages).values({ id: pid, slug: slugify(name) + "-" + pid.slice(0, 4), ...values }); }
    // Contents: one line per item, e.g. "3 x Margherita 15.5"
    const lines = str(fd, "contents").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 30);
    await db.delete(s.packageItems).where(eq(s.packageItems.packageId, pid!));
    for (const l of lines) {
      const m = l.match(/^(\d+)\s*[x×]\s*(.+)$/i);
      await db.insert(s.packageItems).values({ packageId: pid!, label: (m ? m[2] : l).slice(0, 200), quantity: m ? Math.min(999, parseInt(m[1])) : 1 });
    }
    await audit(u.id, id ? "package.update" : "package.create", "package", pid, { name, price });
    return "Package saved.";
  });
}

export default async function PackagesAdmin() {
  const user = await requirePermission("packages.manage");
  const pk = await db.select().from(s.packages).orderBy(asc(s.packages.sortOrder));
  const items = await db.select().from(s.packageItems);
  const canPrice = user.permissions.has("pricing.manage");
  const form = (p?: (typeof pk)[number]) => (
    <form action={savePackage} className="grid gap-3 md:grid-cols-2">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="field"><label>Name</label><input name="name" defaultValue={p?.name} className="input" required /></div>
      <div className="field"><label>How it&apos;s priced</label><select name="pricing" defaultValue={p?.pricing ?? "QUOTE"} className="input">{PACKAGE_PRICING.map((x) => <option key={x} value={x}>{PRICING_LABEL[x]}</option>)}</select></div>
      <div className="field"><label>Price £</label><input name="price" defaultValue={penceToPounds(p?.pricePence)} inputMode="decimal" className="input" readOnly={!canPrice} /></div>
      <div className="field"><label>Minimum spend £ (optional)</label><input name="minOrder" defaultValue={penceToPounds(p?.minOrderPence)} inputMode="decimal" className="input" readOnly={!canPrice} /></div>
      <div className="field"><label>Minimum people</label><input name="minGuests" type="number" defaultValue={p?.minGuests ?? ""} className="input" /></div>
      <div className="field"><label>Maximum people</label><input name="maxGuests" type="number" defaultValue={p?.maxGuests ?? ""} className="input" /></div>
      <div className="field md:col-span-2"><label>Short description</label><textarea name="summary" defaultValue={p?.summary ?? ""} rows={2} className="input" /></div>
      <div className="field"><label>What&apos;s included (one per line, e.g. &quot;3 x Margherita&quot;)</label><textarea name="contents" defaultValue={items.filter((i) => i.packageId === p?.id).map((i) => `${i.quantity} x ${i.label}`).join("\n")} rows={4} className="input" /></div>
      <div className="field"><label>Serving guide (optional)</label><textarea name="servingAssumption" defaultValue={p?.servingAssumption ?? ""} rows={4} className="input" placeholder="Only state what the kitchen has confirmed" /></div>
      <div className="field"><label>Photo</label><input type="file" name="image" accept="image/*" className="text-sm" /></div>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={p?.active} className="h-5 w-5 accent-basilico" /> Show on website</label>
        <label className="flex items-center gap-2 text-sm">Position <input name="sortOrder" type="number" defaultValue={p?.sortOrder ?? 0} className="input !w-20" /></label>
        <button className="btn btn-green">Save package</button>
      </div>
    </form>
  );
  return (
    <>
      <PageHead title="Catering packages" />
      <p className="mb-5 max-w-2xl text-sm text-forno-soft">Packages show on the website only when ticked. Leave prices empty and choose &ldquo;Quote only&rdquo; until you&apos;ve decided them. Don&apos;t promise quantities or servings the kitchen hasn&apos;t confirmed.</p>
      <div className="space-y-5">
        {pk.map((p) => <Card key={p.id} title={`${p.name}${p.active ? "" : " (hidden)"}`}>{form(p)}</Card>)}
        <Card title="Add a package">{form()}</Card>
      </div>
    </>
  );
}
