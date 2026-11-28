"use client";
import Link from "next/link";
import { itemKey, useBasket } from "@/components/basket";
import { QtyStepper } from "@/components/add-to-basket";
import { useServerQuote } from "@/components/use-quote";
import { gbp } from "@/lib/money";

export default function BasketPage() {
  const { items, ready, setQty, remove, subtotalPence, meta } = useBasket();
  const { quote, loading } = useServerQuote(items, { guests: meta.guests });
  const sub = quote?.subtotalPence ?? subtotalPence;

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-5xl font-medium">Your basket</h1>
      {!ready ? <p className="mt-8 text-forno-soft">Loading…</p> : !items.length ? (
        <div className="mt-10 rounded-sm bg-farina p-8">
          <p className="text-lg">Your basket is empty.</p>
          <Link href="/menu" className="btn btn-green mt-5">Browse the menu</Link>
        </div>
      ) : (
        <>
          <ul className="mt-10 divide-y divide-forno/10 border-y border-forno/10">
            {items.map((i) => (
              <li key={itemKey(i)} className="flex flex-wrap items-center gap-4 py-5">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl font-semibold">{i.name}</p>
                  <p className="text-sm text-forno-soft">{i.optionName ? `${i.optionName}, ` : ""}{gbp(i.unitPricePence)} each</p>
                </div>
                <QtyStepper value={i.quantity} min={i.minQuantity} onChange={(n) => setQty(itemKey(i), n)} label={`${i.name} quantity`} />
                <p className="w-24 text-right font-semibold tabular-nums">{gbp(i.unitPricePence * i.quantity)}</p>
                <button className="text-sm text-forno-soft underline underline-offset-2 hover:text-pomodoro" onClick={() => remove(itemKey(i))}>Remove</button>
              </li>
            ))}
          </ul>
          {quote?.errors.length ? (
            <ul className="mt-6 space-y-1 rounded-sm bg-pomodoro/10 p-4 text-sm text-pomodoro" role="alert">{quote.errors.map((e) => <li key={e}>{e}</li>)}</ul>
          ) : null}
          <div className="mt-8 flex flex-col items-end gap-1">
            <p className="text-lg">Subtotal <span className="ml-4 font-display text-3xl tabular-nums">{gbp(sub)}</span></p>
            <p className="text-sm text-forno-soft">{loading ? "Checking prices…" : "Delivery and any discounts are added at checkout."}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/menu" className="btn btn-ghost text-basilico">Add more food</Link>
              <Link href="/checkout" className="btn btn-primary" aria-disabled={Boolean(quote?.errors.length)} onClick={(e) => { if (quote?.errors.length) e.preventDefault(); }}>Continue to checkout</Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
