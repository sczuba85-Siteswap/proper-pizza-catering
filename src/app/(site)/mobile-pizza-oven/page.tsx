import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSettings } from "@/lib/settings";
import { EVENT_TYPES } from "@/lib/order-status";
import { HalalBadge } from "@/components/seasonal";

export const metadata: Metadata = {
  title: "Mobile Pizza Oven Hire for Events in North London",
  description: "Book Proper Pizza's mobile pizza oven for weddings, birthdays, parties and events in Finchley and North London. Halal pizza baked fresh at your event.",
  alternates: { canonical: "/mobile-pizza-oven" },
};

export default async function MobileOvenPage() {
  const settings = await getSettings();
  if (!settings.confirmedServices.mobileOven) notFound();
  return (
    <>
      <section className="tile-texture-light bg-forno text-avorio">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
          <h1 className="font-display max-w-3xl text-5xl font-medium leading-[1.02] sm:text-7xl">Our pizza oven, at your event</h1>
          <p className="mt-6 max-w-xl text-lg text-avorio/85">We bring our vehicle-mounted pizza oven to your wedding, party or celebration and bake pizza fresh on the spot.</p>
          <div className="mt-5"><HalalBadge settings={settings} tone="light" /></div>
          <Link href="/quote?service=mobile_oven" className="btn btn-primary mt-8">Ask about the mobile oven</Link>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 md:grid-cols-2">
        <div>
          <h2 className="font-display text-3xl font-medium">Popular for</h2>
          <ul className="mt-5 space-y-3 text-lg">
            {EVENT_TYPES.filter((e) => e.value !== "other").map((e) => <li key={e.value} className="flex gap-3"><span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pomodoro" />{e.label}</li>)}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-3xl font-medium">How booking works</h2>
          <ol className="mt-5 space-y-5">
            {[
              ["Tell us about your event", "Date, venue, guest numbers and timings."],
              ["We check the details", "We'll confirm the oven can reach and set up at your venue."],
              ["Get your quote", "We email you a tailored quote. Nothing is booked until you agree."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4"><span className="font-display text-4xl leading-none text-pomodoro">{i + 1}</span><span><strong className="block text-lg">{t}</strong><span className="text-forno-soft">{d}</span></span></li>
            ))}
          </ol>
          <p className="mt-6 text-forno-soft">The oven needs space for the vehicle at your venue. Please mention parking and access in your enquiry.</p>
        </div>
      </section>
    </>
  );
}
