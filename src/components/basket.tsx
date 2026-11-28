"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type BasketItem =
  | { kind: "product"; optionId: string; productId: string; name: string; optionName: string | null; unitPricePence: number; quantity: number; minQuantity: number }
  | { kind: "package"; packageId: string; name: string; optionName: string | null; unitPricePence: number; quantity: number; minQuantity: number };

export type BasketMeta = { eventType: string; guests: number | null };

type Ctx = {
  items: BasketItem[];
  meta: BasketMeta;
  ready: boolean;
  count: number;
  subtotalPence: number;
  add: (item: BasketItem) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  setMeta: (m: Partial<BasketMeta>) => void;
};

const KEY = "ppc-basket-v1";
const BasketContext = createContext<Ctx | null>(null);
export const itemKey = (i: BasketItem) => (i.kind === "product" ? `p:${i.optionId}` : `k:${i.packageId}`);

function load(): { items: BasketItem[]; meta: BasketMeta } {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw);
      if (Array.isArray(v.items)) return { items: v.items, meta: { eventType: v.meta?.eventType ?? "", guests: v.meta?.guests ?? null } };
    }
  } catch {}
  return { items: [], meta: { eventType: "", guests: null } };
}

export function BasketProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<BasketItem[]>([]);
  const [meta, setMetaState] = useState<BasketMeta>({ eventType: "", guests: null });
  const [ready, setReady] = useState(false);

  useEffect(() => { const v = load(); setItems(v.items); setMetaState(v.meta); setReady(true); }, []);
  useEffect(() => {
    if (!ready) return;
    try { window.localStorage.setItem(KEY, JSON.stringify({ items, meta })); } catch {}
  }, [items, meta, ready]);

  const add = useCallback((item: BasketItem) => {
    setItems((prev) => {
      const k = itemKey(item);
      const found = prev.find((p) => itemKey(p) === k);
      if (found) return prev.map((p) => (itemKey(p) === k ? { ...p, quantity: Math.min(500, p.quantity + item.quantity) } : p));
      return [...prev, { ...item, quantity: Math.max(item.quantity, item.minQuantity) }];
    });
  }, []);
  const setQty = useCallback((k: string, qty: number) => {
    setItems((prev) => prev.map((p) => (itemKey(p) === k ? { ...p, quantity: Math.max(1, Math.min(500, Math.floor(qty) || 1)) } : p)));
  }, []);
  const remove = useCallback((k: string) => setItems((prev) => prev.filter((p) => itemKey(p) !== k)), []);
  const clear = useCallback(() => setItems([]), []);
  const setMeta = useCallback((m: Partial<BasketMeta>) => setMetaState((prev) => ({ ...prev, ...m })), []);

  const value = useMemo<Ctx>(() => ({
    items, meta, ready, add, setQty, remove, clear, setMeta,
    count: items.reduce((a, i) => a + i.quantity, 0),
    subtotalPence: items.reduce((a, i) => a + i.unitPricePence * i.quantity, 0),
  }), [items, meta, ready, add, setQty, remove, clear, setMeta]);

  return <BasketContext.Provider value={value}>{children}</BasketContext.Provider>;
}

export function useBasket() {
  const c = useContext(BasketContext);
  if (!c) throw new Error("useBasket outside BasketProvider");
  return c;
}
