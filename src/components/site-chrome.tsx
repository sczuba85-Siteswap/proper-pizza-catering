import Link from "next/link";
import type { Settings } from "@/lib/settings";
import { BasketButton } from "./basket-button";
import { HalalBadge } from "./seasonal";

export const SECTORS = [
  { href: "/events", label: "All events & occasions" },
  { href: "/mobile-pizza-oven", label: "Mobile pizza oven" },
  { href: "/corporate-catering", label: "Offices & corporate" },
  { href: "/schools-catering", label: "Schools & education" },
  { href: "/community-catering", label: "Churches & community" },
  { href: "/party-catering", label: "Parties & celebrations" },
  { href: "/wedding-catering", label: "Weddings & special events" },
];

export function Wordmark({ settings, light = false }: { settings: Settings; light?: boolean }) {
  const src = settings.logoImageId ? `/api/images/${settings.logoImageId}` : "/brand/proper-pizza-logo.webp";
  return (
    <span className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={settings.businessName} width={52} height={52} className="h-12 w-12 sm:h-[52px] sm:w-[52px]" />
      <span className={`font-display text-[1.35rem] font-medium leading-none tracking-tight sm:text-[1.55rem] ${light ? "text-avorio" : "text-forno"}`}>Catering</span>
    </span>
  );
}

export function SiteHeader({ settings }: { settings: Settings }) {
  return (
    <header className="sticky top-0 z-40 border-b border-forno/10 bg-avorio/95 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-white focus:p-2">Skip to content</a>
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label={`${settings.divisionName} home`}><Wordmark settings={settings} /></Link>
        <nav aria-label="Main" className="hidden items-center gap-7 text-[0.95rem] font-medium lg:flex">
          <Link href="/menu" className="hover:text-pomodoro">Menu</Link>
          <Link href="/packages" className="hover:text-pomodoro">Packages</Link>
          <div className="group relative">
            <button className="hover:text-pomodoro" aria-haspopup="true">Who we cater for</button>
            <div className="invisible absolute left-1/2 top-full w-64 -translate-x-1/2 pt-3 opacity-0 transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <ul className="rounded-sm border border-forno/10 bg-white p-2 shadow-lg">
                {SECTORS.map((sct) => <li key={sct.href}><Link href={sct.href} className="block rounded-sm px-3 py-2 hover:bg-farina">{sct.label}</Link></li>)}
              </ul>
            </div>
          </div>
          <Link href="/quote" className="hover:text-pomodoro">Request a quote</Link>
        </nav>
        <div className="flex items-center gap-2">
          <BasketButton />
          <details className="relative lg:hidden">
            <summary className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-sm border border-forno/15" aria-label="Open menu">
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden><path d="M2 5h16M2 10h16M2 15h16" stroke="currentColor" strokeWidth="1.8" /></svg>
            </summary>
            <nav aria-label="Mobile" className="absolute right-0 top-14 w-72 rounded-sm border border-forno/10 bg-white p-3 shadow-xl">
              <ul className="text-base">
                <li><Link href="/order" className="block px-3 py-3 font-semibold text-pomodoro">Order catering</Link></li>
                <li><Link href="/menu" className="block px-3 py-3">Menu</Link></li>
                <li><Link href="/packages" className="block px-3 py-3">Packages</Link></li>
                <li><Link href="/quote" className="block px-3 py-3">Request a quote</Link></li>
                <li className="mt-2 border-t border-forno/10 pt-2 text-sm text-forno-soft px-3">Who we cater for</li>
                {SECTORS.map((sct) => <li key={sct.href}><Link href={sct.href} className="block px-3 py-2.5">{sct.label}</Link></li>)}
              </ul>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ settings }: { settings: Settings }) {
  return (
    <footer className="tile-texture-light bg-basilico text-avorio">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Wordmark settings={settings} light />
          <div className="mt-5"><HalalBadge settings={settings} tone="light" /></div>
          <p className="mt-4 max-w-sm text-avorio/80">Catering from the {settings.businessName} kitchen at {settings.addressLine}.</p>
          <p className="mt-3 text-avorio/80">
            {settings.phone && <><a className="underline-offset-4 hover:underline" href={`tel:${settings.phone.replace(/\s/g, "")}`}>Shop: {settings.phone}</a><br /></>}
            {settings.mobile && <><a className="underline-offset-4 hover:underline" href={`tel:${settings.mobile.replace(/\s/g, "")}`}>Mobile: {settings.mobile}</a>{" · "}<a className="underline-offset-4 hover:underline" href={`https://wa.me/${settings.mobile.replace(/\D/g, "").replace(/^0/, "44")}`} rel="noopener" target="_blank">WhatsApp</a><br /></>}
            {settings.email && <><a className="underline-offset-4 hover:underline" href={`mailto:${settings.email}`}>{settings.email}</a><br /></>}
            {settings.instagramUrl && <a className="underline-offset-4 hover:underline" href={settings.instagramUrl} rel="noopener" target="_blank">Instagram: @{settings.instagramUrl.replace(/\/$/, "").split("/").pop()}</a>}
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl">Order</h2>
          <ul className="mt-4 space-y-2 text-avorio/85">
            <li><Link href="/order">Order catering</Link></li>
            <li><Link href="/menu">Menu</Link></li>
            <li><Link href="/packages">Catering packages</Link></li>
            <li><Link href="/quote">Request a quote</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="font-display text-xl">Who we cater for</h2>
          <ul className="mt-4 space-y-2 text-avorio/85">{SECTORS.map((sct) => <li key={sct.href}><Link href={sct.href}>{sct.label}</Link></li>)}</ul>
        </div>
      </div>
      <div className="border-t border-avorio/15">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-2 px-4 py-5 text-sm text-avorio/70 sm:px-6">
          <span>© {new Date().getFullYear()} {settings.businessName}</span>
          <Link href="/allergens">Allergens & dietary information</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </div>
      </div>
    </footer>
  );
}
