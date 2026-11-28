import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { HalalBadge } from "@/components/seasonal";

export const metadata: Metadata = { title: "Allergens & Dietary Information", alternates: { canonical: "/allergens" } };

export default async function AllergensPage() {
  const st = await getSettings();
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-5xl font-medium">Allergens and dietary information</h1>
      <div className="mt-5"><HalalBadge settings={st} /></div>
      <div className="mt-8 space-y-5 text-lg leading-relaxed">
        <p>Our food is prepared in a kitchen that handles all 14 major allergens, including cereals containing gluten, milk, eggs and nuts. We can&apos;t guarantee any item is free from traces of allergens.</p>
        <p>Where we have confirmed allergen information for a menu item, you&apos;ll find it on the menu under &ldquo;Allergens&rdquo;. If it isn&apos;t shown, please ask us before ordering.</p>
        <p>Always tell us about allergies and dietary needs in the box at checkout or in your quote request. If anyone has a severe allergy, please call us on <a className="underline" href={`tel:${(st.phone ?? "").replace(/\s/g, "")}`}>{st.phone}</a> before you order.</p>
      </div>
    </div>
  );
}
