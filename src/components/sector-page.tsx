import Link from "next/link";
import { getSettings, onlineOrderingOpen } from "@/lib/settings";
import { ServiceOptions } from "./service-options";
import { HalalBadge } from "./seasonal";

export type SectorConfig = {
  eventType: string;
  title: string;
  intro: string;
  goodFor: string[];
  sections: { heading: string; body: string }[];
  quoteLead: string;
  premium?: boolean;
};

export async function SectorPage({ c }: { c: SectorConfig }) {
  const settings = await getSettings();
  const ordersOpen = onlineOrderingOpen(settings);
  return (
    <>
      <section className={`${c.premium ? "bg-forno" : "bg-basilico"} tile-texture-light text-avorio`}>
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
          <h1 className="font-display max-w-3xl text-[2.8rem] font-medium leading-[1.02] sm:text-6xl">{c.title}</h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-avorio/85">{c.intro}</p>
          <div className="mt-5"><HalalBadge settings={settings} tone="light" /></div>
          <div className="mt-8 flex flex-wrap gap-3">
            {ordersOpen && !c.premium && <Link href={`/order?event=${c.eventType}`} className="btn btn-primary">Order catering</Link>}
            <Link href={`/quote?event=${c.eventType}`} className={c.premium || !ordersOpen ? "btn btn-primary" : "btn btn-ghost text-avorio"}>Request a catering quote</Link>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <h2 className="font-display text-3xl font-medium">Good for</h2>
          <ul className="mt-5 space-y-3 text-lg">
            {c.goodFor.map((g) => <li key={g} className="flex gap-3"><span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pomodoro" />{g}</li>)}
          </ul>
        </div>
        <div className="space-y-10">
          {c.sections.map((sct) => (
            <div key={sct.heading}>
              <h2 className="font-display text-3xl font-medium">{sct.heading}</h2>
              <p className="mt-3 max-w-prose text-lg leading-relaxed text-forno-soft">{sct.body}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <h2 className="font-display text-3xl font-medium">Two ways we can cater</h2>
        <div className="mt-6"><ServiceOptions settings={settings} eventType={c.eventType} ordersOpen={ordersOpen} /></div>
      </section>
      <section className="tile-texture bg-farina">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-14 sm:px-6 md:flex-row md:items-center md:justify-between">
          <p className="font-display max-w-xl text-3xl">{c.quoteLead}</p>
          <Link href={`/quote?event=${c.eventType}`} className="btn btn-primary">Request a catering quote</Link>
        </div>
      </section>
    </>
  );
}
