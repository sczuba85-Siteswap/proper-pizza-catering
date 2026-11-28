"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { EVENT_TYPES, SERVICE_TYPES } from "@/lib/order-status";
import { submitQuote, type QuoteState } from "./actions";

function F({ name, label, error, hint, children }: { name: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={`q-${name}`}>{label}</label>
      {children}
      {hint && !error && <p className="hint">{hint}</p>}
      {error && <p id={`q-${name}-err`} className="mt-1 text-sm font-medium text-pomodoro">{error}</p>}
    </div>
  );
}

export function QuoteForm({ defaults, mobileOven }: { defaults: { event: string; guests: string; pkg: string; service: string }; mobileOven: boolean }) {
  const [state, action, pending] = useActionState<QuoteState, FormData>(submitQuote, { ok: false });
  const e = state.errors ?? {};
  const doneRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (state.ok) doneRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [state.ok]);
  const v = state.values ?? {};
  if (state.ok)
    return (
      <div ref={doneRef} className="scroll-mt-28 rounded-sm border-t-4 border-basilico bg-white p-8 shadow-sm" role="status">
        <h2 className="font-display text-3xl">Nearly done: send it to us</h2>
        <p className="mt-3 text-lg">{state.message}</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {state.whatsappUrl && (
            <a href={state.whatsappUrl} target="_blank" rel="noopener" className="btn text-base text-white" style={{ backgroundColor: "#1f8f4e" }}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.4-.3z"/></svg>
              Send on WhatsApp
            </a>
          )}
          {state.mailtoUrl && <a href={state.mailtoUrl} className="btn btn-ghost text-base text-basilico">Send by email</a>}
        </div>
        <p className="mt-4 text-sm text-forno-soft">Your request opens with all your details filled in. Just press send. You haven&apos;t been charged anything.</p>
        <Link href="/menu" className="mt-6 inline-block text-sm underline">Browse the menu</Link>
      </div>
    );
  const inv = (n: string) => ({ "aria-invalid": Boolean(e[n]) || undefined, "aria-describedby": e[n] ? `q-${n}-err` : undefined });
  return (
    <form key={JSON.stringify(v)} action={action} className="grid gap-5 rounded-sm bg-white p-6 shadow-sm sm:grid-cols-2 sm:p-8" noValidate>
      {state.message && !state.ok && <p className="sm:col-span-2 rounded-sm bg-pomodoro/10 p-3 text-sm font-medium text-pomodoro" role="alert">{state.message}</p>}
      <F name="name" label="Your name" error={e.name}><input id="q-name" name="name" defaultValue={v.name} className="input" autoComplete="name" required {...inv("name")} /></F>
      <F name="organisation" label="Company or organisation (optional)" error={e.organisation}><input id="q-organisation" name="organisation" defaultValue={v.organisation} className="input" autoComplete="organization" /></F>
      <F name="email" label="Email" error={e.email}><input id="q-email" name="email" defaultValue={v.email} type="email" className="input" autoComplete="email" required {...inv("email")} /></F>
      <F name="phone" label="Telephone" error={e.phone}><input id="q-phone" name="phone" defaultValue={v.phone} type="tel" className="input" autoComplete="tel" required {...inv("phone")} /></F>
      <F name="eventType" label="Type of event" error={e.eventType}>
        <select id="q-eventType" name="eventType" className="input" defaultValue={v.eventType ?? defaults.event} required {...inv("eventType")}>
          <option value="" disabled>Choose one</option>
          {EVENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </F>
      <fieldset className="sm:col-span-2">
        <legend className="label">How would you like your pizza?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {SERVICE_TYPES.filter((x) => mobileOven || x.value !== "mobile_oven").map((x) => (
            <label key={x.value} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border-2 border-forno/15 bg-white px-3 py-2 has-[:checked]:border-basilico has-[:checked]:bg-basilico-soft">
              <input type="radio" name="serviceType" value={x.value} defaultChecked={(v.serviceType ?? defaults.service) === x.value} className="h-5 w-5 accent-basilico" />
              <span className="text-sm font-medium">{x.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <F name="eventDate" label="Event date" error={e.eventDate}><input id="q-eventDate" name="eventDate" defaultValue={v.eventDate} type="date" className="input" {...inv("eventDate")} /></F>
      <F name="deliveryTime" label="Time needed" hint="Delivery or serving time, e.g. 12:30"><input id="q-deliveryTime" name="deliveryTime" defaultValue={v.deliveryTime} className="input" /></F>
      <F name="guests" label="Number of people" error={e.guests}><input id="q-guests" name="guests" type="number" min={1} inputMode="numeric" className="input" defaultValue={v.guests ?? defaults.guests} {...inv("guests")} /></F>
      <div className="sm:col-span-2"><F name="address" label="Venue or delivery address and postcode"><textarea id="q-address" name="address" defaultValue={v.address} className="input" rows={2} autoComplete="street-address" /></F></div>
      <div className="sm:col-span-2"><F name="pizzaEstimate" label="Estimated pizza quantities (optional)" hint="e.g. 10 large pizzas, half vegetarian"><input id="q-pizzaEstimate" name="pizzaEstimate" defaultValue={v.pizzaEstimate} className="input" /></F></div>
      <div className="sm:col-span-2"><F name="dietary" label="Dietary and allergen requirements" hint="Please list every allergy we need to know about."><textarea id="q-dietary" name="dietary" defaultValue={v.dietary} className="input" rows={3} /></F></div>
      <div className="sm:col-span-2"><F name="message" label="Anything else?"><textarea id="q-message" name="message" className="input" rows={4} defaultValue={v.message ?? (defaults.pkg ? `I'm interested in the ${defaults.pkg.replace(/-/g, " ")} package.` : "")} /></F></div>
      <div className="hidden" aria-hidden><label>Leave blank<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div className="sm:col-span-2">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="consent" className="mt-0.5 h-5 w-5 accent-basilico" {...inv("consent")} />
          <span>I agree that Proper Pizza can use these details to reply to my enquiry, as described in the <Link href="/privacy" className="underline">privacy notice</Link>.</span>
        </label>
        {e.consent && <p id="q-consent-err" className="mt-1 text-sm font-medium text-pomodoro">{e.consent}</p>}
      </div>
      <div className="sm:col-span-2"><button className="btn btn-primary w-full sm:w-auto" disabled={pending}>{pending ? "Sending…" : "Send enquiry"}</button></div>
    </form>
  );
}
