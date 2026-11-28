import Link from "next/link";
import type { Metadata } from "next";
import { getSettings, onlineOrderingOpen } from "@/lib/settings";
import { SEASONS } from "@/lib/seasons";
import { Motif, HalalBadge } from "@/components/seasonal";
import { ServiceOptions } from "@/components/service-options";

export const metadata: Metadata = {
  title: "Event Pizza Catering: Weddings, Birthdays, Parties & More",
  description: "Event pizza catering in North London: weddings, birthdays, weekend parties, Eid and iftar gatherings, Christmas parties and office events. Delivered, or with our mobile pizza oven.",
  alternates: { canonical: "/events" },
};

const EVENTS = [
  { href: "/wedding-catering", name: "Weddings & engagements", note: "Evening food and receptions" },
  { href: "/birthday-party-catering", name: "Birthday parties", note: "Kids' parties to milestone birthdays" },
  { href: "/party-catering", name: "Weekend & private parties", note: "House parties, garden parties, get-togethers" },
  { href: "/occasions/eid-al-fitr", name: "Eid & iftar gatherings", note: "Halal pizza for family and community" },
  { href: "/occasions/christmas", name: "Christmas parties", note: "Office, school and family parties" },
  { href: "/corporate-catering", name: "Office & corporate events", note: "Lunches, meetings, conferences" },
  { href: "/schools-catering", name: "School & university events", note: "Staff, students and celebrations" },
  { href: "/community-catering", name: "Church & community events", note: "Charity, youth and community gatherings" },
];

export default async function EventsPage() {
  const settings = await getSettings();
  const ordersOpen = onlineOrderingOpen(settings);
  return (
    <>
      <section className="tile-texture-light bg-basilico text-avorio">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h1 className="font-display max-w-3xl text-5xl font-medium leading-[1.02] sm:text-6xl">Pizza for every event</h1>
          <p className="mt-5 max-w-xl text-lg text-avorio/85">Weddings, birthdays, weekend parties and celebrations. We deliver to your venue, or bring our mobile pizza oven and bake fresh on the day.</p>
          <div className="mt-5"><HalalBadge settings={settings} tone="light" /></div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-display text-3xl font-medium">Choose your event</h2>
        <ul className="mt-6 grid gap-x-10 border-t border-forno/12 md:grid-cols-2">
          {EVENTS.map((e) => (
            <li key={e.href} className="border-b border-forno/12">
              <Link href={e.href} className="group flex items-baseline justify-between gap-4 py-5">
                <span><span className="font-display block text-2xl group-hover:text-pomodoro">{e.name}</span><span className="text-sm text-forno-soft">{e.note}</span></span>
                <svg width="28" height="14" viewBox="0 0 28 14" aria-hidden className="shrink-0 text-pomodoro"><path d="M0 7h26M20 1l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <h2 className="font-display text-3xl font-medium">Two ways we can cater</h2>
        <div className="mt-6"><ServiceOptions settings={settings} ordersOpen={ordersOpen} /></div>
      </section>
      <section className="tile-texture bg-farina">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="font-display text-3xl font-medium">Seasons and celebrations</h2>
          <ul className="mt-6 flex flex-wrap gap-3">
            {SEASONS.map((s) => (
              <li key={s.key}><Link href={`/occasions/${s.key}`} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 font-medium shadow-sm hover:text-pomodoro"><Motif kind={s.motif} color={s.accent} className="h-5 w-5" />{s.name}</Link></li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
