"use client";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useBasket } from "@/components/basket";
import { toLines, useServerQuote } from "@/components/use-quote";
import { EVENT_TYPES } from "@/lib/order-status";
import { gbp } from "@/lib/money";
import { placeOrder } from "./actions";

type Slot = { id: string; label: string; available: boolean; reason: string | null; remaining: number };
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-forno/12 pt-8" aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`} className="font-display flex items-baseline gap-3 text-[1.75rem] font-medium">
        <span className="text-pomodoro">{n}</span>{title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function CheckoutForm({ open, minDate, maxDate, weekdays, minAdvanceHours, bank, paymentWindowHours }: { open: boolean; minDate: string; maxDate: string; weekdays: number[]; minAdvanceHours: number; bank: boolean; paymentWindowHours: number }) {
  const { items, ready, meta, setMeta, clear } = useBasket();
  const [f, setF] = useState({
    name: "", organisation: "", email: "", phone: "", addressLine1: "", addressLine2: "", town: "London", postcode: "",
    deliveryInstructions: "", orderNotes: "", dietaryNotes: "", discountCode: "", deliveryDate: "", slotId: "", acceptTerms: false,
  });
  const [appliedCode, setAppliedCode] = useState("");
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [dateMsg, setDateMsg] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const [refresh, setRefresh] = useState(0);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((p) => ({ ...p, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  const postcodeLooksValid = /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}$/.test(f.postcode.trim());
  const { quote, loading } = useServerQuote(items, { postcode: postcodeLooksValid ? f.postcode : "", discountCode: appliedCode, guests: meta.guests });

  useEffect(() => {
    if (!f.deliveryDate) { setSlots(null); return; }
    let live = true;
    setSlots(null); setDateMsg(null);
    fetch(`/api/slots?date=${f.deliveryDate}`).then((r) => r.json()).then((j) => {
      if (!live) return;
      if (!j.ok) { setDateMsg(j.reason); setSlots([]); return; }
      setSlots(j.slots);
      if (!j.slots.length) setDateMsg("We don't have delivery slots on that day. Please choose another date.");
      setF((p) => (j.slots.some((s: Slot) => s.id === p.slotId && s.available) ? p : { ...p, slotId: "" }));
    }).catch(() => live && setDateMsg("Couldn't load delivery times. Check your connection."));
    return () => { live = false; };
  }, [f.deliveryDate, refresh]);

  if (!ready) return <p className="mt-8 text-forno-soft">Loading…</p>;
  if (!items.length)
    return <div className="mt-8 rounded-sm bg-farina p-8"><p className="text-lg">Your basket is empty.</p><Link href="/menu" className="btn btn-green mt-5">Browse the menu</Link></div>;
  if (!open)
    return (
      <div className="mt-8 rounded-sm bg-farina p-8">
        <p className="text-lg">Online payment isn&apos;t open yet. Send us your order as a quote request and we&apos;ll confirm by email.</p>
        <Link href="/quote" className="btn btn-primary mt-5">Request a quote</Link>
      </div>
    );

  const fe = (k: string) => fieldErrors[k] ? <p className="mt-1 text-sm font-medium text-pomodoro" id={`err-${k}`}>{fieldErrors[k]}</p> : null;
  const inv = (k: string) => ({ "aria-invalid": Boolean(fieldErrors[k]) || undefined, "aria-describedby": fieldErrors[k] ? `err-${k}` : undefined });
  const blocking = quote?.errors ?? [];
  const canSubmit = !pending && !loading && quote && !blocking.length && f.slotId && f.acceptTerms && meta.eventType;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors([]); setFieldErrors({});
    start(async () => {
      const res = await placeOrder({
        basket: toLines(items), eventType: meta.eventType, guests: meta.guests ?? null,
        ...f, discountCode: appliedCode,
      });
      if (res.ok) {
        clear();
        window.location.assign(res.redirect);
      } else {
        setErrors(res.errors); setFieldErrors(res.fieldErrors ?? {});
        window.scrollTo({ top: 0, behavior: "smooth" });
        setRefresh((n) => n + 1); // availability may have changed
      }
    });
  }

  return (
    <form onSubmit={submit} className="mt-8 grid gap-10 lg:grid-cols-[1.35fr_1fr]" noValidate>
      <div className="space-y-10">
        {errors.length > 0 && (
          <div role="alert" className="rounded-sm bg-pomodoro/10 p-4 text-pomodoro"><ul className="space-y-1">{errors.map((e) => <li key={e}>{e}</li>)}</ul></div>
        )}

        <Section n={1} title="Your event">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field">
              <label htmlFor="c-event">Type of event</label>
              <select id="c-event" className="input" value={meta.eventType} onChange={(e) => setMeta({ eventType: e.target.value })} required {...inv("eventType")}>
                <option value="" disabled>Choose one</option>
                {EVENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>{fe("eventType")}
            </div>
            <div className="field">
              <label htmlFor="c-guests">Number of people</label>
              <input id="c-guests" className="input" type="number" min={1} inputMode="numeric" value={meta.guests ?? ""} onChange={(e) => setMeta({ guests: e.target.value ? Math.max(1, parseInt(e.target.value)) : null })} />
            </div>
          </div>
        </Section>

        <Section n={2} title="Delivery date and time">
          <div className="field max-w-xs">
            <label htmlFor="c-date">Delivery date</label>
            <input id="c-date" className="input" type="date" min={minDate} max={maxDate} value={f.deliveryDate} onChange={set("deliveryDate")} required {...inv("deliveryDate")} />
            <p className="hint">
              {weekdays.length ? `We deliver catering on ${weekdays.map((d) => DAY_NAMES[d]).join(", ")}.` : "Delivery days are being set up."} Please give at least {minAdvanceHours} hours&apos; notice.
            </p>
          </div>
          {dateMsg && <p className="mt-3 font-medium text-pomodoro">{dateMsg}</p>}
          {f.deliveryDate && slots === null && !dateMsg && <p className="mt-3 text-forno-soft">Checking delivery times…</p>}
          {slots && slots.length > 0 && (
            <fieldset className="mt-5">
              <legend className="label">Delivery time</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {slots.map((s) => (
                  <label key={s.id} className={`flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-sm border-2 px-4 py-3 ${f.slotId === s.id ? "border-basilico bg-basilico-soft" : "border-forno/15 bg-white"} ${!s.available ? "cursor-not-allowed opacity-50" : ""}`}>
                    <span className="flex items-center gap-3">
                      <input type="radio" name="slot" value={s.id} disabled={!s.available} checked={f.slotId === s.id} onChange={() => setF((p) => ({ ...p, slotId: s.id }))} className="h-5 w-5 accent-basilico" />
                      <span className="font-semibold tabular-nums">{s.label}</span>
                    </span>
                    <span className="text-right text-xs text-forno-soft">{s.available ? (s.remaining <= 1 ? "Last place" : "Available") : s.reason}</span>
                  </label>
                ))}
              </div>
              {fe("slotId")}
            </fieldset>
          )}
        </Section>

        <Section n={3} title="Delivery address">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field sm:col-span-2"><label htmlFor="c-a1">Address line 1</label><input id="c-a1" className="input" autoComplete="address-line1" value={f.addressLine1} onChange={set("addressLine1")} {...inv("addressLine1")} />{fe("addressLine1")}</div>
            <div className="field sm:col-span-2"><label htmlFor="c-a2">Address line 2 (optional)</label><input id="c-a2" className="input" autoComplete="address-line2" value={f.addressLine2} onChange={set("addressLine2")} /></div>
            <div className="field"><label htmlFor="c-town">Town or city</label><input id="c-town" className="input" autoComplete="address-level2" value={f.town} onChange={set("town")} {...inv("town")} />{fe("town")}</div>
            <div className="field"><label htmlFor="c-pc">Postcode</label><input id="c-pc" className="input uppercase" autoComplete="postal-code" value={f.postcode} onChange={set("postcode")} {...inv("postcode")} />
              {quote?.zone && <p className="hint text-basilico">We deliver to {quote.zone.name}.</p>}{fe("postcode")}</div>
            <div className="field sm:col-span-2"><label htmlFor="c-di">Delivery instructions (optional)</label><textarea id="c-di" className="input" rows={2} placeholder="e.g. Reception on the 3rd floor, ask for Sam" value={f.deliveryInstructions} onChange={set("deliveryInstructions")} /></div>
          </div>
        </Section>

        <Section n={4} title="Your details">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field"><label htmlFor="c-name">Full name</label><input id="c-name" className="input" autoComplete="name" value={f.name} onChange={set("name")} {...inv("name")} />{fe("name")}</div>
            <div className="field"><label htmlFor="c-org">Company or organisation (optional)</label><input id="c-org" className="input" autoComplete="organization" value={f.organisation} onChange={set("organisation")} /></div>
            <div className="field"><label htmlFor="c-email">Email</label><input id="c-email" type="email" className="input" autoComplete="email" value={f.email} onChange={set("email")} {...inv("email")} />{fe("email")}<p className="hint">We&apos;ll send your confirmation here.</p></div>
            <div className="field"><label htmlFor="c-phone">Phone</label><input id="c-phone" type="tel" className="input" autoComplete="tel" value={f.phone} onChange={set("phone")} {...inv("phone")} />{fe("phone")}<p className="hint">For the driver on the day.</p></div>
          </div>
        </Section>

        <Section n={5} title="Dietary needs and notes">
          <div className="grid gap-4">
            <div className="field"><label htmlFor="c-diet">Dietary and allergen requirements</label><textarea id="c-diet" className="input" rows={3} placeholder="List every allergy we should know about" value={f.dietaryNotes} onChange={set("dietaryNotes")} />
              <p className="hint">See our <Link href="/allergens" className="underline" target="_blank">allergen information</Link>. If anyone has a severe allergy, please contact us before ordering.</p></div>
            <div className="field"><label htmlFor="c-notes">Order notes (optional)</label><textarea id="c-notes" className="input" rows={2} value={f.orderNotes} onChange={set("orderNotes")} /></div>
          </div>
        </Section>
      </div>

      {/* Summary */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-sm bg-white p-6 shadow-[0_18px_40px_-28px_rgba(38,34,31,.55)]">
          <h2 className="font-display text-2xl font-medium">Order summary</h2>
          <ul className="mt-4 divide-y divide-forno/10 text-[0.95rem]">
            {(quote?.lines ?? []).map((l, i) => (
              <li key={i} className="flex justify-between gap-3 py-2.5">
                <span>{l.quantity} × {l.name}{l.optionName ? <span className="text-forno-soft"> ({l.optionName})</span> : null}<br /><span className="text-xs text-forno-soft">{gbp(l.unitPricePence)} each</span></span>
                <span className="tabular-nums">{gbp(l.lineTotalPence)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <input aria-label="Discount code" className="input uppercase" placeholder="Discount code" value={f.discountCode} onChange={set("discountCode")} />
            <button type="button" className="btn btn-ghost text-basilico" onClick={() => setAppliedCode(f.discountCode.trim())}>Apply</button>
          </div>
          <dl className="mt-5 space-y-1.5 border-t border-forno/12 pt-4 tabular-nums">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{gbp(quote?.subtotalPence ?? 0)}</dd></div>
            {quote && quote.discountPence > 0 && <div className="flex justify-between text-basilico"><dt>Discount ({quote.discountCode})</dt><dd>−{gbp(quote.discountPence)}</dd></div>}
            <div className="flex justify-between"><dt>Delivery</dt><dd>{quote?.zone ? gbp(quote.deliveryFeePence) : <span className="text-forno-soft">Enter postcode</span>}</dd></div>
            <div className="flex justify-between border-t border-forno/12 pt-2 text-xl font-semibold"><dt>Total</dt><dd>{gbp(quote?.totalPence ?? 0)}</dd></div>
          </dl>
          {loading && <p className="mt-2 text-sm text-forno-soft">Updating prices…</p>}
          {quote?.warnings.map((w) => <p key={w} className="mt-2 text-sm text-pomodoro">{w}</p>)}
          {blocking.length > 0 && <ul className="mt-3 space-y-1 text-sm font-medium text-pomodoro" role="alert">{blocking.map((e) => <li key={e}>{e}</li>)}</ul>}
          {quote?.requiresManualConfirmation && !blocking.length && (
            <p className="mt-4 rounded-sm bg-farina p-3 text-sm">Because this is a large order, we&apos;ll check availability first. You won&apos;t be charged now. We&apos;ll email you payment details once it&apos;s confirmed.</p>
          )}
          <label className="mt-5 flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-5 w-5 accent-basilico" checked={f.acceptTerms} onChange={set("acceptTerms")} {...inv("acceptTerms")} />
            <span>I accept the <Link href="/terms" className="underline" target="_blank">terms</Link> and have read the <Link href="/privacy" className="underline" target="_blank">privacy notice</Link>.</span>
          </label>
          {fe("acceptTerms")}
          <button className="btn btn-primary mt-5 w-full text-base" disabled={!canSubmit}>
            {pending ? "Please wait…" : quote?.requiresManualConfirmation ? "Send order for confirmation" : bank ? `Place order (${gbp(quote?.totalPence ?? 0)})` : `Pay ${gbp(quote?.totalPence ?? 0)} securely`}
          </button>
          {!canSubmit && !pending && (
            <p className="hint mt-2 text-center">
              {!meta.eventType ? "Choose your event type." : !f.slotId ? "Choose a delivery date and time." : !postcodeLooksValid ? "Enter your delivery postcode." : !f.acceptTerms ? "Tick to accept the terms." : ""}
            </p>
          )}
          <p className="mt-4 text-center text-xs text-forno-soft">{bank
            ? `You pay by bank transfer. Our bank details and your payment reference appear as soon as you place the order. Please pay within ${paymentWindowHours} hours to keep your slot.`
            : "Card payments are handled by Stripe. We never see or store your card details."}</p>
        </div>
      </aside>
    </form>
  );
}
