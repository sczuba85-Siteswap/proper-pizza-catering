import Link from "next/link";
import type { Metadata } from "next";
import { getPublicPackages } from "@/lib/catalog";
import { getSettings, onlineOrderingOpen } from "@/lib/settings";
import { PackageCard } from "@/components/package-card";

export const metadata: Metadata = {
  title: "Pizza Catering Packages for Offices, Parties & Events",
  description: "Pizza catering packages from Proper Pizza in Finchley for office lunches, small and large groups and events in North London.",
  alternates: { canonical: "/packages" },
};

export default async function PackagesPage() {
  const [packages, settings] = await Promise.all([getPublicPackages(), getSettings()]);
  const orderable = onlineOrderingOpen(settings);
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-5xl font-medium sm:text-6xl">Catering packages</h1>
      <p className="mt-4 max-w-2xl text-lg text-forno-soft">
        Packages make ordering for a group simple. Want something different? Build your own order from the <Link href="/menu" className="text-pomodoro underline underline-offset-2">full menu</Link>, or ask us for a custom quote.
      </p>
      {packages.length ? (
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{packages.map((p) => <PackageCard key={p.id} p={p} orderable={orderable} />)}</div>
      ) : (
        <div className="mt-12 rounded-sm bg-farina p-8">
          <p className="text-lg">Our packages are being finalised. Tell us about your event and we&apos;ll put a quote together.</p>
          <Link href="/quote" className="btn btn-primary mt-5">Request a catering quote</Link>
        </div>
      )}
    </div>
  );
}
