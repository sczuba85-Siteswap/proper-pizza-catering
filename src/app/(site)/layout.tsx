import Link from "next/link";
import { BasketProvider } from "@/components/basket";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { getSettings, onlineOrderingOpen } from "@/lib/settings";
import { activeSeason } from "@/lib/seasons";
import { SeasonBanner } from "@/components/seasonal";
import { SeasonParticles } from "@/components/season-particles";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  const site = process.env.SITE_URL ?? "https://properpizzacatering.co.uk";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: settings.divisionName,
    parentOrganization: { "@type": "Organization", name: settings.businessName },
    url: site,
    servesCuisine: ["Pizza", "Italian"],
    address: { "@type": "PostalAddress", streetAddress: "105A Ballards Lane", addressLocality: "London", addressRegion: "Finchley Central", postalCode: "N3 1XY", addressCountry: "GB" },
    areaServed: ["Finchley", "North London"],
    ...(settings.phone ? { telephone: settings.phone } : {}),
    ...(settings.email ? { email: settings.email } : {}),
    hasMenu: `${site}/menu`,
    ...(settings.instagramUrl ? { sameAs: [settings.instagramUrl] } : {}),
  };
  const season = activeSeason(settings.seasons);
  const ordersOpen = onlineOrderingOpen(settings);
  return (
    <BasketProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {process.env.PREVIEW_BANNER === "1" && (
        <div className="bg-crosta px-4 py-2 text-center text-sm font-semibold text-forno">Design preview: prices and package details are samples only</div>
      )}
      {!ordersOpen && (
        <div className="bg-forno px-4 py-2 text-center text-sm text-avorio">
          Online ordering opens soon. In the meantime, <Link href="/quote" className="font-semibold underline underline-offset-2">request a catering quote</Link> and we&apos;ll reply by email.
        </div>
      )}
      {season && <SeasonBanner season={season} />}
      {season?.animation && <SeasonParticles season={season} />}
      <SiteHeader settings={settings} />
      <main id="main">{children}</main>
      <SiteFooter settings={settings} />
    </BasketProvider>
  );
}
