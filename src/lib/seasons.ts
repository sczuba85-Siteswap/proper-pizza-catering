// Seasonal modes: same brand look, with seasonal touches layered on top.
import { londonDateStr } from "./time";

export type SeasonKey = "valentines" | "halloween" | "christmas" | "newyear" | "ramadan" | "eid-al-fitr" | "eid-al-adha";

export type SeasonDef = {
  key: SeasonKey;
  name: string;
  banner: string;
  headline: string;
  intro: string;
  eventType: string;
  motif: "heart" | "pumpkin" | "star" | "spark" | "crescent" | "lantern";
  accent: string; // one extra accent colour for the season
  particle: "snow" | "spark" | "heart" | "leaf" | "star"; // falling animation
  animationDefault: boolean;
  // Fixed yearly window as MM-DD (null = moves each year, owner sets the dates)
  defaultWindow: { start: string; end: string } | null;
};

export const SEASONS: SeasonDef[] = [
  { key: "valentines", name: "Valentine's Day", banner: "Valentine's Day: pizza to share, delivered to your celebration", headline: "Pizza for Valentine's celebrations", intro: "Treat your team, your friends or someone special. Order for Valentine's Day and choose your delivery time.", eventType: "party", motif: "heart", accent: "#c2185b", particle: "heart", animationDefault: false, defaultWindow: { start: "02-01", end: "02-14" } },
  { key: "halloween", name: "Halloween", banner: "Halloween parties: order pizza for the whole crowd", headline: "Halloween party pizza", intro: "Feeding a house full of witches and zombies? Book pizza for your Halloween party, school disco or office celebration.", eventType: "party", motif: "pumpkin", accent: "#d9661b", particle: "leaf", animationDefault: false, defaultWindow: { start: "10-15", end: "10-31" } },
  { key: "christmas", name: "Christmas parties", banner: "Now booking Christmas parties: office, school and family", headline: "Christmas party pizza catering", intro: "Office Christmas lunches, school parties and family get-togethers. Book early to secure your date.", eventType: "christmas", motif: "star", accent: "#b8892d", particle: "snow", animationDefault: true, defaultWindow: { start: "11-15", end: "12-24" } },
  { key: "newyear", name: "New Year's", banner: "New Year's parties: pizza delivered for the countdown", headline: "New Year's party pizza", intro: "See in the New Year with pizza for everyone. Book your delivery or our mobile pizza oven for your party.", eventType: "party", motif: "spark", accent: "#b8892d", particle: "spark", animationDefault: true, defaultWindow: { start: "12-26", end: "01-01" } },
  { key: "ramadan", name: "Ramadan iftar", banner: "Ramadan Mubarak: halal pizza for iftar gatherings", headline: "Halal pizza for iftar gatherings", intro: "Breaking the fast with family, friends or your community? Order halal pizza delivered in time for iftar.", eventType: "religious", motif: "lantern", accent: "#b8892d", particle: "star", animationDefault: false, defaultWindow: null },
  { key: "eid-al-fitr", name: "Eid al-Fitr", banner: "Eid Mubarak: halal pizza for your Eid celebrations", headline: "Halal pizza for Eid al-Fitr", intro: "Celebrate Eid with family and friends. Order halal pizza for your gathering, or book our mobile pizza oven.", eventType: "religious", motif: "crescent", accent: "#b8892d", particle: "star", animationDefault: false, defaultWindow: null },
  { key: "eid-al-adha", name: "Eid al-Adha", banner: "Eid Mubarak: halal pizza for your Eid al-Adha gatherings", headline: "Halal pizza for Eid al-Adha", intro: "Bringing everyone together for Eid al-Adha? Order halal pizza for the whole family, delivered or cooked fresh at your event.", eventType: "religious", motif: "crescent", accent: "#b8892d", particle: "star", animationDefault: false, defaultWindow: null },
];

export type SeasonOverride = { start?: string | null; end?: string | null; headline?: string | null; banner?: string | null; packageSlug?: string | null; animation?: boolean | null };
export type SeasonSettings = {
  mode: "off" | "auto" | SeasonKey;          // off, follow dates automatically, or force one season on
  overrides: Partial<Record<SeasonKey, SeasonOverride>>; // owner-set dates (YYYY-MM-DD) and copy
};
export const DEFAULT_SEASON_SETTINGS: SeasonSettings = { mode: "auto", overrides: {} };

function inYearlyWindow(today: string, start: string, end: string) {
  const md = today.slice(5);
  return start <= end ? md >= start && md <= end : md >= start || md <= end; // wraps over New Year
}

export type ActiveSeason = SeasonDef & { banner: string; headline: string; packageSlug: string | null; animation: boolean };

/** Which season (if any) is showing today. Pure — unit tested. */
export function activeSeason(cfg: SeasonSettings, today = londonDateStr()): ActiveSeason | null {
  if (cfg.mode === "off") return null;
  const pick = (d: SeasonDef): ActiveSeason => {
    const o = cfg.overrides[d.key] ?? {};
    return { ...d, banner: o.banner || d.banner, headline: o.headline || d.headline, packageSlug: o.packageSlug || null, animation: o.animation ?? d.animationDefault };
  };
  if (cfg.mode !== "auto") {
    const d = SEASONS.find((x) => x.key === cfg.mode);
    return d ? pick(d) : null;
  }
  for (const d of SEASONS) {
    const o = cfg.overrides[d.key];
    if (o?.start && o?.end) { if (today >= o.start && today <= o.end) return pick(d); continue; }
    if (d.defaultWindow && inYearlyWindow(today, d.defaultWindow.start, d.defaultWindow.end)) return pick(d);
  }
  return null;
}
