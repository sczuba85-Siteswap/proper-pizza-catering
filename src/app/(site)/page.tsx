import Link from "next/link";
import { getPublicMenu, getPublicPackages } from "@/lib/catalog";
import { getSettings, onlineOrderingOpen } from "@/lib/settings";
import { gbp } from "@/lib/money";
import { SECTORS } from "@/components/site-chrome";
import { OrderStarter } from "@/components/order-starter";
import { PackageCard } from "@/components/package-card";
import { activeSeason } from "@/lib/seasons";
import { HalalBadge, Motif, SeasonScatter } from "@/components/seasonal";

export default async function HomePage() {
  const [settings, menu, packages] = await Promise.all([getSettings(), getPublicMenu(), getPublicPackages()]);
  const products = menu.flatMap((c) => c.products);
  const featured = (products.filter((p) => p.featured).length ? products.filter((p) => p.featured) : products).slice(0, 6);
  const season = activeSeason(settings.seasons);
  const seasonPkg = season?.packageSlug ? packages.find((p) => p.slug === season.packageSlug) : undefined;
  const ordersOpen = onlineOrderingOpen(settings);

  return (
    <>
      {/* Hero */}
      <section className="tile-texture-light relative overflow-hidden bg-basilico text-avorio">
        {season && <SeasonScatter season={season} />}
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="text-crosta">From our kitchen on Ballards Lane, Finchley Central</p>
            <h1 className="font-display mt-5 text-[3.1rem] font-medium leading-[0.98] tracking-[-0.01em] sm:text-[4.6rem] lg:text-[5.4rem]">
              Proper Pizza.<br />Proper Catering.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-avorio/85">
              Authentic pizza, freshly prepared for your workplace, celebration or special event.
            </p>
            <div className="mt-5"><HalalBadge settings={settings} tone="light" /></div>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/order" className="btn btn-primary">Order catering</Link>
              <Link href="/quote" className="btn btn-ghost text-avorio">Request a catering quote</Link>
              <Link href="/menu" className="btn text-avorio underline decoration-crosta decoration-2 underline-offset-[6px] hover:text-crosta">Explore our menu</Link>
            </div>
          </div>
          {settings.heroImageId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/images/${settings.heroImageId}`} alt="Freshly made pizza from Proper Pizza" className="aspect-[4/5] w-full rounded-sm object-cover shadow-2xl" />
          ) : (
            <OrderStarter ordersOpen={ordersOpen} />
          )}
        </div>
      </section>

      {/* Seasonal spotlight */}
      {season && (
        <section className="relative overflow-hidden border-b border-forno/10">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 sm:px-6 md:grid-cols-[auto_1fr_auto]">
            <Motif kind={season.motif} color={season.accent} className="h-16 w-16" />
            <div>
              <h2 className="font-display text-4xl font-medium">{season.headline}</h2>
              <p className="mt-3 max-w-2xl text-lg text-forno-soft">{season.intro}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href={`/occasions/${season.key}`} className="btn text-white" style={{ backgroundColor: season.accent }}>See {season.name} catering</Link>
            </div>
          </div>
          {seasonPkg && <div className="mx-auto max-w-6xl px-4 pb-14 sm:px-6"><div className="max-w-md"><PackageCard p={seasonPkg} orderable={ordersOpen} /></div></div>}
        </section>
      )}

      {/* Who we cater for */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <h2 className="font-display text-4xl font-medium leading-tight sm:text-5xl">Catering for every kind of table</h2>
            <p className="mt-5 max-w-md text-lg text-forno-soft">
              Order a few pizzas for a team meeting or plan food for a full hall. Choose your delivery date and time, then pay by bank transfer. You&apos;ll see the price of every item before you order.
            </p>
          </div>
          <ul className="divide-y divide-forno/12 border-y border-forno/12">
            {SECTORS.map((sct) => (
              <li key={sct.href}>
                <Link href={sct.href} className="group flex items-center justify-between gap-4 py-5">
                  <span className="font-display text-2xl group-hover:text-pomodoro sm:text-[1.9rem]">{sct.label}</span>
                  <svg width="28" height="14" viewBox="0 0 28 14" aria-hidden className="shrink-0 text-pomodoro transition-transform group-hover:translate-x-1"><path d="M0 7h26M20 1l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* From the menu */}
      <section className="tile-texture bg-farina">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-3xl rounded-sm bg-avorio px-6 py-10 shadow-[0_1px_0_#c99a5b,0_20px_50px_-30px_rgba(38,34,31,.5)] sm:px-12">
            <h2 className="font-display text-center text-4xl font-medium">From the menu</h2>
            {featured.length ? (
              <>
                <ul className="mt-8 space-y-4">
                  {featured.map((p) => (
                    <li key={p.id}>
                      <Link href={`/menu#${p.slug}`} className="menu-line group">
                        <span className="font-display text-2xl group-hover:text-pomodoro">{p.name}</span>
                        <span className="leader" aria-hidden />
                        <span className="font-display text-xl tabular-nums">{p.options.length > 1 ? "from " : ""}{gbp(p.options[0].pricePence)}</span>
                      </Link>
                      {p.description && <p className="mt-0.5 text-sm text-forno-soft">{p.description}</p>}
                    </li>
                  ))}
                </ul>
                <div className="mt-10 text-center"><Link href="/menu" className="btn btn-green">See the full menu</Link></div>
              </>
            ) : (
              <p className="mt-6 text-center text-forno-soft">
                Our catering menu and prices are being finalised. <Link href="/quote" className="font-semibold text-pomodoro underline underline-offset-2">Request a quote</Link> and we&apos;ll send you options and prices.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Packages */}
      {packages.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="font-display text-4xl font-medium sm:text-5xl">Catering packages</h2>
          <p className="mt-4 max-w-xl text-lg text-forno-soft">Set packages for common group sizes. Or build your own order from the full menu.</p>
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{packages.slice(0, 3).map((p) => <PackageCard key={p.id} p={p} />)}</div>
          <Link href="/packages" className="mt-8 inline-block font-semibold text-pomodoro underline underline-offset-4">All packages</Link>
        </section>
      )}

      {/* Gallery (owner-uploaded photos only) */}
      {settings.galleryImageIds.length > 0 && (
        <section className="mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 pb-20 sm:px-6 md:grid-cols-4">
          {settings.galleryImageIds.slice(0, 8).map((id, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={id} src={`/api/images/${id}`} alt="" loading="lazy" className={`h-full w-full rounded-sm object-cover ${i === 0 ? "col-span-2 row-span-2 aspect-square" : "aspect-square"}`} />
          ))}
        </section>
      )}

      {/* How ordering works — a genuine sequence */}
      <section className="border-t border-forno/10">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="font-display text-4xl font-medium">How ordering works</h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-4">
            {[
              ["Build your order", "Pick pizzas, sides, drinks and desserts. Prices update as you change quantities."],
              ["Choose a delivery slot", "Pick the date and time you need. You'll only see slots we can deliver in."],
              settings.paymentMethod === "bank_transfer"
                ? ["Pay by bank transfer", "You'll get our bank details and your order reference straight away. Your booking is confirmed when the payment arrives."]
                : ["Pay securely", "Pay by card with Stripe. We never see or store your card details."],
              ["We deliver", "You'll get an order reference and an email at each important step."],
            ].map(([t, d], i) => (
              <li key={t}>
                <span className="font-display text-5xl text-pomodoro">{i + 1}</span>
                <h3 className="mt-3 text-lg font-semibold">{t}</h3>
                <p className="mt-2 text-forno-soft">{d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 max-w-2xl text-forno-soft">Got a large or unusual booking? <Link href="/quote" className="font-semibold text-pomodoro underline underline-offset-2">Request a quote</Link> instead. You don&apos;t pay anything until we&apos;ve agreed the details.</p>
        </div>
      </section>
    </>
  );
}
