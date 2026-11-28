"use client";
import { useMemo, useState } from "react";
import type { MenuCategory } from "@/lib/catalog";
import { ProductLine } from "./menu-list";

export function MenuBrowser({ menu, orderable }: { menu: MenuCategory[]; orderable: boolean }) {
  const [q, setQ] = useState("");
  const [veg, setVeg] = useState(false);
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return menu
      .map((c) => ({ ...c, products: c.products.filter((p) =>
        (!term || p.name.toLowerCase().includes(term) || (p.description ?? "").toLowerCase().includes(term)) &&
        (!veg || p.dietary.includes("vegetarian") || p.dietary.includes("vegan"))) }))
      .filter((c) => c.products.length);
  }, [menu, q, veg]);
  const anyVeg = menu.some((c) => c.products.some((p) => p.dietary.includes("vegetarian") || p.dietary.includes("vegan")));

  return (
    <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <label htmlFor="menu-search" className="label">Search the menu</label>
        <input id="menu-search" type="search" className="input" placeholder="e.g. mushroom" value={q} onChange={(e) => setQ(e.target.value)} />
        {anyVeg && (
          <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={veg} onChange={(e) => setVeg(e.target.checked)} className="h-5 w-5 accent-basilico" /> Vegetarian only</label>
        )}
        <nav aria-label="Menu sections" className="mt-6 hidden lg:block">
          <ul className="space-y-1">
            {filtered.map((c) => <li key={c.id}><a href={`#cat-${c.slug}`} className="block py-1.5 text-forno-soft hover:text-pomodoro">{c.name}</a></li>)}
          </ul>
        </nav>
        <nav aria-label="Menu sections" className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
          {filtered.map((c) => <a key={c.id} href={`#cat-${c.slug}`} className="whitespace-nowrap rounded-full border border-forno/20 bg-white px-4 py-2 text-sm">{c.name}</a>)}
        </nav>
      </aside>
      <div>
        {filtered.length === 0 && <p className="text-forno-soft">Nothing matches “{q}”. Try another word.</p>}
        {filtered.map((c) => (
          <section key={c.id} id={`cat-${c.slug}`} className="scroll-mt-28 pb-10">
            <h2 className="font-display border-b-2 border-forno pb-2 text-3xl font-medium">{c.name}</h2>
            {c.description && <p className="mt-2 text-forno-soft">{c.description}</p>}
            {c.products.map((p) => <ProductLine key={p.id} p={p} orderable={orderable} />)}
          </section>
        ))}
      </div>
    </div>
  );
}
