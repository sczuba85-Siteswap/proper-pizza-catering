import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SEASONS } from "@/lib/seasons";
import { getSettings, onlineOrderingOpen } from "@/lib/settings";
import { HalalBadge, Motif } from "@/components/seasonal";
import { ServiceOptions } from "@/components/service-options";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }): Promise<Metadata> {
  const { key } = await params;
  const s = SEASONS.find((x) => x.key === key);
  if (!s) return {};
  return { title: `${s.headline} in North London`, description: `${s.intro} From Proper Pizza in Finchley Central.`, alternates: { canonical: `/occasions/${s.key}` } };
}

export default async function OccasionPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const s = SEASONS.find((x) => x.key === key);
  if (!s) notFound();
  const settings = await getSettings();
  const o = settings.seasons.overrides[s.key] ?? {};
  const ordersOpen = onlineOrderingOpen(settings);
  return (
    <>
      <section className="tile-texture-light relative overflow-hidden bg-basilico text-avorio">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
          <Motif kind={s.motif} color={s.accent} className="h-14 w-14" />
          <h1 className="font-display mt-5 max-w-3xl text-5xl font-medium leading-[1.02] sm:text-6xl">{o.headline || s.headline}</h1>
          <p className="mt-5 max-w-xl text-lg text-avorio/85">{s.intro}</p>
          <div className="mt-5"><HalalBadge settings={settings} tone="light" /></div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-display text-3xl font-medium">How would you like it?</h2>
        <div className="mt-6"><ServiceOptions settings={settings} eventType={s.eventType} ordersOpen={ordersOpen} /></div>
        <p className="mt-8 text-forno-soft">Planning ahead? <Link href={`/quote?event=${s.eventType}`} className="font-semibold text-pomodoro underline underline-offset-2">Request a quote</Link> to hold your date.</p>
      </section>
    </>
  );
}
