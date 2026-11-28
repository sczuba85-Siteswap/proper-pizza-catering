"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EVENT_TYPES } from "@/lib/order-status";
import { useBasket } from "./basket";

export function OrderStarter({ ordersOpen }: { ordersOpen: boolean }) {
  const router = useRouter();
  const { meta, setMeta } = useBasket();
  const [eventType, setEventType] = useState(meta.eventType || "corporate");
  const [guests, setGuests] = useState<string>(meta.guests ? String(meta.guests) : "");
  return (
    <form
      className="rounded-sm bg-avorio p-6 text-forno shadow-2xl sm:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        setMeta({ eventType, guests: guests ? Math.max(1, parseInt(guests)) : null });
        router.push(ordersOpen ? "/menu" : `/quote?event=${eventType}${guests ? `&guests=${guests}` : ""}`);
      }}
    >
      <h2 className="font-display text-3xl font-medium">Start your order</h2>
      <div className="field mt-6">
        <label htmlFor="os-event">What&apos;s the occasion?</label>
        <select id="os-event" className="input" value={eventType} onChange={(e) => setEventType(e.target.value)}>
          {EVENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>
      <div className="field mt-4">
        <label htmlFor="os-guests">How many people?</label>
        <input id="os-guests" className="input" type="number" inputMode="numeric" min={1} max={5000} placeholder="e.g. 25" value={guests} onChange={(e) => setGuests(e.target.value)} />
      </div>
      <button className="btn btn-primary mt-6 w-full">{ordersOpen ? "Choose food" : "Continue to quote request"}</button>
      <p className="hint mt-3 text-center">{ordersOpen ? "You'll choose a delivery date and time at checkout." : "Online ordering opens soon. We'll reply to quotes by email."}</p>
    </form>
  );
}
