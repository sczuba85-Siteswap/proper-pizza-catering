"use client";
import Link from "next/link";
import { useBasket } from "./basket";

export function BasketButton() {
  const { count, ready } = useBasket();
  return (
    <Link href="/basket" className="btn btn-primary !min-h-11 !px-4" aria-label={`Basket, ${count} items`}>
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 6h14l-1.4 9.2a2 2 0 0 1-2 1.8H6.4a2 2 0 0 1-2-1.8L3 6z" /><path d="M7 6V5a3 3 0 0 1 6 0v1" /></svg>
      <span className="hidden sm:inline">Basket</span>
      {ready && count > 0 && <span className="rounded-full bg-white px-2 text-xs font-bold text-pomodoro">{count}</span>}
    </Link>
  );
}
