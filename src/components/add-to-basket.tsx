"use client";
import { useState } from "react";
import { gbp } from "@/lib/money";
import { useBasket } from "./basket";

type Option = { id: string; name: string; pricePence: number; servesNote: string | null };

export function QtyStepper({ value, onChange, min = 1, label }: { value: number; onChange: (n: number) => void; min?: number; label: string }) {
  return (
    <div className="inline-flex h-11 items-stretch rounded-sm border border-forno/20 bg-white" role="group" aria-label={label}>
      <button type="button" className="w-10 text-lg disabled:opacity-30" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Decrease quantity">−</button>
      <input
        type="number" inputMode="numeric" min={min} max={500} value={value} aria-label={label}
        onChange={(e) => onChange(Math.max(min, Math.min(500, parseInt(e.target.value) || min)))}
        className="w-12 border-x border-forno/15 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" className="w-10 text-lg" onClick={() => onChange(Math.min(500, value + 1))} aria-label="Increase quantity">+</button>
    </div>
  );
}

export function AddToBasket({ productId, name, options, minQuantity }: { productId: string; name: string; options: Option[]; minQuantity: number }) {
  const { add } = useBasket();
  const [optionId, setOptionId] = useState(options[0]?.id);
  const [qty, setQty] = useState(Math.max(1, minQuantity));
  const [added, setAdded] = useState(false);
  const opt = options.find((o) => o.id === optionId) ?? options[0];
  if (!opt) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {options.length > 1 && (
        <select className="input !w-auto" value={optionId} onChange={(e) => setOptionId(e.target.value)} aria-label={`${name} size`}>
          {options.map((o) => <option key={o.id} value={o.id}>{o.name} — {gbp(o.pricePence)}</option>)}
        </select>
      )}
      <QtyStepper value={qty} onChange={setQty} min={Math.max(1, minQuantity)} label={`${name} quantity`} />
      <button
        type="button" className="btn btn-green"
        onClick={() => {
          add({ kind: "product", productId, optionId: opt.id, name, optionName: options.length > 1 || opt.name ? opt.name : null, unitPricePence: opt.pricePence, quantity: qty, minQuantity: Math.max(1, minQuantity) });
          setAdded(true); setTimeout(() => setAdded(false), 1800);
        }}
      >
        {added ? "Added to basket" : "Add to basket"}
      </button>
      <span aria-live="polite" className="sr-only">{added ? `${qty} ${name} added to basket` : ""}</span>
    </div>
  );
}
