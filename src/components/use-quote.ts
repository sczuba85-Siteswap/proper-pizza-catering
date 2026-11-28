"use client";
import { useEffect, useRef, useState } from "react";
import type { BasketItem } from "./basket";

export type ServerQuote = {
  lines: { name: string; optionName: string | null; unitPricePence: number; quantity: number; lineTotalPence: number }[];
  subtotalPence: number; deliveryFeePence: number; discountPence: number; totalPence: number;
  zone: { name: string } | null; discountCode: string | null;
  errors: string[]; warnings: string[]; requiresManualConfirmation: boolean;
};

export const toLines = (items: BasketItem[]) =>
  items.map((i) => (i.kind === "product" ? { kind: "product" as const, optionId: i.optionId, quantity: i.quantity } : { kind: "package" as const, packageId: i.packageId, quantity: i.quantity }));

/** Asks the server to price the basket (debounced). The server is the source of truth. */
export function useServerQuote(items: BasketItem[], opts: { postcode?: string; discountCode?: string; guests?: number | null; enabled?: boolean }) {
  const [quote, setQuote] = useState<ServerQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);
  const key = JSON.stringify([toLines(items), opts.postcode ?? "", opts.discountCode ?? "", opts.guests ?? null]);
  useEffect(() => {
    if (opts.enabled === false || !items.length) { setQuote(null); return; }
    const n = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/basket/price", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ basket: toLines(items), postcode: opts.postcode || null, discountCode: opts.discountCode || null, guests: opts.guests ?? null }),
        });
        const j = await r.json();
        if (n === seq.current) setQuote(r.ok ? j : { ...(quote ?? { lines: [], subtotalPence: 0, deliveryFeePence: 0, discountPence: 0, totalPence: 0, zone: null, discountCode: null, warnings: [], requiresManualConfirmation: false }), errors: j.errors ?? [j.error ?? "Couldn't check prices"] });
      } catch {
        if (n === seq.current) setQuote((q) => (q ? { ...q, errors: ["Couldn't reach the server to check prices. Check your connection."] } : q));
      } finally {
        if (n === seq.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, opts.enabled]);
  return { quote, loading };
}
