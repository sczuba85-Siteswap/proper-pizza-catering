import Link from "next/link";
import type { Metadata } from "next";
import { getPublicMenu } from "@/lib/catalog";
import { getSettings, onlineOrderingOpen } from "@/lib/settings";
import { MenuBrowser } from "@/components/menu-browser";
import { HalalBadge } from "@/components/seasonal";

export const metadata: Metadata = {
  title: "Catering Menu: Pizzas, Sides, Drinks & Desserts",
  description: "Browse the Proper Pizza catering menu with prices. Order pizzas, garlic bread, sides, salads, dips, drinks and desserts for delivery in Finchley and North London.",
  alternates: { canonical: "/menu" },
};

export default async function MenuPage() {
  const [menu, settings] = await Promise.all([getPublicMenu(), getSettings()]);
  const orderable = onlineOrderingOpen(settings);
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-5xl font-medium sm:text-6xl">The menu</h1>
      <div className="mt-4 flex flex-wrap gap-2"><HalalBadge settings={settings} />
        {settings.bulkDiscount.enabled && settings.bulkDiscount.tiers.map((x) => <p key={x.minPizzas} className="inline-flex items-center rounded-full bg-pomodoro px-3.5 py-1.5 text-sm font-semibold text-white">{x.minPizzas}+ pizzas: {x.percent}% off</p>)}
      </div>
      <p className="mt-4 max-w-2xl text-lg text-forno-soft">
        Every price is shown in pounds (£). Delivery is added at checkout once you enter a postcode.
      </p>
      <p className="mt-2 max-w-2xl text-forno-soft">
        Got an allergy or dietary need? Read our <Link href="/allergens" className="text-pomodoro underline underline-offset-2">allergen information</Link> and tell us about it when you order.
      </p>
      <div className="mt-12">
        {menu.length ? <MenuBrowser menu={menu} orderable={orderable} /> : (
          <div className="rounded-sm bg-farina p-8">
            <p className="text-lg">We&apos;re finalising our catering menu and prices.</p>
            <Link href="/quote" className="btn btn-primary mt-5">Request a catering quote</Link>
          </div>
        )}
      </div>
    </div>
  );
}
