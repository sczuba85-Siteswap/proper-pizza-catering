"use client";
import Link from "next/link";
import { useState } from "react";
import { gbp } from "@/lib/money";
import { useBasket } from "./basket";
import { QtyStepper } from "./add-to-basket";

type Pkg = {
  id: string; name: string; slug: string; summary: string | null; servingAssumption: string | null;
  pricing: "FIXED" | "PER_HEAD" | "QUOTE"; pricePence: number | null; minGuests: number | null; maxGuests: number | null;
  imageId: string | null; items: { label: string; quantity: number }[];
};

export function PackageCard({ p, orderable = true }: { p: Pkg; orderable?: boolean }) {
  const { add, meta } = useBasket();
  const perHead = p.pricing === "PER_HEAD";
  const min = perHead ? Math.max(1, p.minGuests ?? 1) : 1;
  const [qty, setQty] = useState(perHead ? Math.max(min, meta.guests ?? min) : 1);
  const [added, setAdded] = useState(false);
  const buyable = orderable && p.pricing !== "QUOTE" && p.pricePence !== null;
  return (
    <article className="flex flex-col border-t-4 border-pomodoro bg-white p-6 shadow-[0_18px_40px_-28px_rgba(38,34,31,.55)]" id={p.slug}>
      {p.imageId && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/images/${p.imageId}`} alt="" loading="lazy" className="-mx-6 -mt-6 mb-5 aspect-[16/10] w-[calc(100%+3rem)] max-w-none object-cover" />
      )}
      <h3 className="font-display text-2xl font-semibold">{p.name}</h3>
      {p.summary && <p className="mt-2 text-forno-soft">{p.summary}</p>}
      {p.items.length > 0 && (
        <ul className="mt-4 space-y-1 text-[0.95rem]">{p.items.map((i, n) => <li key={n}>{i.quantity} × {i.label}</li>)}</ul>
      )}
      {p.servingAssumption && <p className="mt-3 text-sm text-forno-soft">{p.servingAssumption}</p>}
      {(p.minGuests || p.maxGuests) && (
        <p className="mt-2 text-sm text-forno-soft">{p.minGuests && p.maxGuests ? `For ${p.minGuests}–${p.maxGuests} people` : p.minGuests ? `For ${p.minGuests}+ people` : `Up to ${p.maxGuests} people`}</p>
      )}
      <div className="mt-auto pt-6">
        {buyable ? (
          <>
            <p className="font-display text-2xl tabular-nums">{gbp(p.pricePence)}<span className="font-sans text-sm text-forno-soft">{perHead ? " per person" : ""}</span></p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <QtyStepper value={qty} onChange={setQty} min={min} label={perHead ? `${p.name} number of people` : `${p.name} quantity`} />
              <button type="button" className="btn btn-green" onClick={() => {
                add({ kind: "package", packageId: p.id, name: p.name, optionName: perHead ? "per person" : null, unitPricePence: p.pricePence!, quantity: qty, minQuantity: min });
                setAdded(true); setTimeout(() => setAdded(false), 1800);
              }}>{added ? "Added to basket" : "Add to basket"}</button>
            </div>
            {perHead && <p className="hint">Total for {qty} people: {gbp(p.pricePence! * qty)}</p>}
          </>
        ) : (
          <Link href={`/quote?package=${p.slug}`} className="btn btn-ghost text-basilico">Request a quote for this package</Link>
        )}
      </div>
    </article>
  );
}
