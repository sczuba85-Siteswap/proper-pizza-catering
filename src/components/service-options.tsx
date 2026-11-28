import Link from "next/link";
import type { Settings } from "@/lib/settings";

/** "Delivered" vs "Mobile pizza oven" — shown wherever an event is being planned. */
export function ServiceOptions({ settings, eventType, ordersOpen }: { settings: Settings; eventType?: string; ordersOpen: boolean }) {
  const ev = eventType ? `event=${eventType}&` : "";
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="bg-white p-7 shadow-[0_18px_40px_-28px_rgba(38,34,31,.55)]">
        <svg viewBox="0 0 40 40" className="h-11 w-11 text-pomodoro" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M4 12h20v15H4zM24 17h7l5 5v5H24z" /><circle cx="11" cy="29" r="3" fill="#fff" /><circle cx="30" cy="29" r="3" fill="#fff" /></svg>
        <h3 className="font-display mt-4 text-2xl font-semibold">Delivered to your venue</h3>
        <p className="mt-2 text-forno-soft">Hot pizza, sides and drinks delivered at the time you choose. You can order online for most events.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          {ordersOpen && <Link href={`/order${eventType ? `?event=${eventType}` : ""}`} className="btn btn-primary">Order online</Link>}
          <Link href={`/quote?${ev}service=delivery`} className={ordersOpen ? "btn btn-ghost text-basilico" : "btn btn-primary"}>Request a quote</Link>
        </div>
      </div>
      {settings.confirmedServices.mobileOven && (
        <div className="tile-texture-light bg-basilico p-7 text-avorio">
          <svg viewBox="0 0 40 40" className="h-11 w-11 text-crosta" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M6 26c0-8 6.3-14 14-14s14 6 14 14z" /><path d="M14 26c0-3.5 2.7-6 6-6s6 2.5 6 6" /><path d="M3 26h34M20 12V6M17 6h6" /><path d="M8 31h24" /></svg>
          <h3 className="font-display mt-4 text-2xl font-semibold">Our mobile pizza oven at your event</h3>
          <p className="mt-2 text-avorio/85">We bring our vehicle-mounted pizza oven to you and bake pizza fresh on site. Every booking is quoted to suit your venue, numbers and timings.</p>
          <div className="mt-5"><Link href={`/quote?${ev}service=mobile_oven`} className="btn btn-primary">Ask about the mobile oven</Link></div>
        </div>
      )}
    </div>
  );
}
