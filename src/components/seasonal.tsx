import Link from "next/link";
import type { ActiveSeason, SeasonDef } from "@/lib/seasons";
import type { Settings } from "@/lib/settings";

/** Small original line-art motifs for each season. */
export function Motif({ kind, className = "", color = "currentColor" }: { kind: SeasonDef["motif"]; className?: string; color?: string }) {
  const p = { fill: "none", stroke: color, strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      {kind === "heart" && <path {...p} d="M16 27S4 19.5 4 11.5A6 6 0 0 1 16 9a6 6 0 0 1 12 2.5C28 19.5 16 27 16 27z" />}
      {kind === "pumpkin" && <g {...p}><path d="M16 9c-7 0-11 4.5-11 9.5S9 27 16 27s11-3.5 11-8.5S23 9 16 9z" /><path d="M16 9c-3 0-4.5 4-4.5 9s1.5 9 4.5 9 4.5-4 4.5-9S19 9 16 9z" /><path d="M16 9V5.5c1.5 0 3 .7 3.5 2" /></g>}
      {kind === "star" && <path {...p} d="M16 3l3.4 8.6L28 12.6l-6.6 5.8 2 8.8L16 22.6l-7.4 4.6 2-8.8L4 12.6l8.6-1z" />}
      {kind === "spark" && <g {...p}><path d="M16 4v7M16 21v7M4 16h7M21 16h7M7.5 7.5l5 5M19.5 19.5l5 5M24.5 7.5l-5 5M12.5 19.5l-5 5" /></g>}
      {kind === "crescent" && <g {...p}><path d="M20 5a11 11 0 1 0 7 19.5A9 9 0 0 1 20 5z" /><path d="M24 9.5l.9 2 2.1.2-1.6 1.4.5 2.1-1.9-1.1-1.9 1.1.5-2.1-1.6-1.4 2.1-.2z" /></g>}
      {kind === "lantern" && <g {...p}><path d="M16 3v3M12 6h8l1.5 3h-11z" /><path d="M10.5 9h11v14l-5.5 4-5.5-4z" /><path d="M16 12v9M13 15c1.5 1 4.5 1 6 0" /></g>}
    </svg>
  );
}

export function SeasonBanner({ season }: { season: ActiveSeason }) {
  return (
    <Link href={`/occasions/${season.key}`} className="block px-4 py-2.5 text-center text-sm font-semibold text-white" style={{ backgroundColor: season.accent }}>
      <span className="inline-flex items-center gap-2">
        <Motif kind={season.motif} className="h-5 w-5" />
        {season.banner}
        <span className="underline underline-offset-2">Book now</span>
      </span>
    </Link>
  );
}

/** A scattered motif border used in the hero during a season. */
const SPOTS: [number, number, number][] = [[4, 10, 34], [46, 6, 22], [92, 70, 40], [2, 82, 28], [55, 88, 24], [96, 4, 20]];
export function SeasonScatter({ season }: { season: ActiveSeason }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {SPOTS.map(([x, y, size], i) => (
        <span key={i} className="absolute opacity-50" style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, transform: `rotate(${(i * 23) % 40 - 20}deg)` }}>
          <Motif kind={season.motif} color={season.accent} className="h-full w-full" />
        </span>
      ))}
    </div>
  );
}

export function HalalBadge({ settings, tone = "dark" }: { settings: Settings; tone?: "dark" | "light" }) {
  if (!settings.halal.all) return null;
  return (
    <p className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold ${tone === "light" ? "bg-avorio/12 text-avorio ring-1 ring-avorio/30" : "bg-basilico-soft text-basilico"}`}>
      <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden><circle cx="10" cy="10" r="8.2" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M6.2 10.3l2.5 2.5 5-5.3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      {settings.halal.statement}{settings.halal.certifier ? ` Certified by ${settings.halal.certifier}.` : ""}
    </p>
  );
}
