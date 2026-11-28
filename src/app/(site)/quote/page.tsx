import type { Metadata } from "next";
import { QuoteForm } from "./quote-form";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Request a Pizza Catering Quote",
  description: "Request a pizza catering quote from Proper Pizza in Finchley Central for offices, schools, community groups, parties, weddings and events across North London.",
  alternates: { canonical: "/quote" },
};

export default async function QuotePage({ searchParams }: { searchParams: Promise<{ event?: string; guests?: string; package?: string; service?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[0.8fr_1.2fr]">
      <div>
        <h1 className="font-display text-5xl font-medium leading-tight sm:text-6xl">Request a catering quote</h1>
        <p className="mt-5 text-lg text-forno-soft">Tell us about your event and we&apos;ll reply by email with a quote. You won&apos;t pay anything until you&apos;ve agreed the details.</p>
        <p className="mt-4 text-forno-soft">Only need standard menu items? You can order online straight away when online ordering is open.</p>
      </div>
      <QuoteForm defaults={{ event: sp.event ?? "", guests: sp.guests ?? "", pkg: sp.package ?? "", service: sp.service ?? "delivery" }} mobileOven={(await getSettings()).confirmedServices.mobileOven} />
    </div>
  );
}
