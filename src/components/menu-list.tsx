import type { MenuProduct } from "@/lib/catalog";
import { gbp } from "@/lib/money";
import { AddToBasket } from "./add-to-basket";

const DIETARY_LABEL: Record<string, string> = { vegetarian: "Vegetarian", vegan: "Vegan", "gluten-free": "Gluten-free option", halal: "Halal" };

export function ProductLine({ p, orderable }: { p: MenuProduct; orderable: boolean }) {
  const from = p.options[0];
  return (
    <article className="grid gap-4 border-b border-forno/10 py-6 sm:grid-cols-[112px_1fr]" id={p.slug}>
      {p.imageId ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/images/${p.imageId}`} alt={p.name} loading="lazy" className="aspect-square w-28 rounded-sm object-cover" />
      ) : (
        <div className="tile-texture hidden aspect-square w-28 items-center justify-center rounded-sm bg-farina sm:flex" aria-hidden>
          <span className="font-display text-4xl text-basilico/70">{p.name.replace(/^\d+\s*/, "").charAt(0)}</span>
        </div>
      )}
      <div>
        <div className="menu-line">
          <h3 className="font-display text-[1.45rem] font-semibold leading-tight">{p.name}</h3>
          <span className="leader" aria-hidden />
          <span className="whitespace-nowrap font-display text-xl tabular-nums">
            {p.options.length > 1 ? <><span className="text-sm font-sans text-forno-soft">from </span>{gbp(from.pricePence)}</> : gbp(from.pricePence)}
          </span>
        </div>
        {p.description && <p className="mt-1.5 max-w-prose text-forno-soft">{p.description}</p>}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {p.options.length > 1 && <span className="text-forno-soft">{p.options.map((o) => `${o.name} ${gbp(o.pricePence)}`).join(" / ")}</span>}
          {p.options.some((o) => o.servesNote) && <span className="text-forno-soft">{p.options.filter((o) => o.servesNote).map((o) => `${o.name}: ${o.servesNote}`).join("; ")}</span>}
          {p.dietary.map((d) => <span key={d} className="font-semibold text-basilico">{DIETARY_LABEL[d] ?? d}</span>)}
          {p.minQuantity > 1 && <span className="text-forno-soft">Minimum {p.minQuantity}</span>}
        </div>
        {p.allergenInfo && (
          <details className="mt-2 text-sm"><summary className="cursor-pointer text-forno-soft underline underline-offset-2">Allergens</summary><p className="mt-1 whitespace-pre-line">{p.allergenInfo}</p></details>
        )}
        {orderable && <AddToBasket productId={p.id} name={p.name} options={p.options} minQuantity={p.minQuantity} />}
      </div>
    </article>
  );
}
