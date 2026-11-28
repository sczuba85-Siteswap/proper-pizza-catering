import type { MetadataRoute } from "next";
import { SEASONS } from "@/lib/seasons";
export default function sitemap(): MetadataRoute.Sitemap {
  const site = process.env.SITE_URL ?? "https://properpizzacatering.co.uk";
  const pages = ["", "/menu", "/packages", "/events", "/mobile-pizza-oven", "/corporate-catering", "/schools-catering", "/community-catering", "/party-catering", "/birthday-party-catering", "/wedding-catering", "/quote", "/allergens", "/privacy", "/terms", ...SEASONS.map((x) => `/occasions/${x.key}`)];
  return pages.map((p) => ({ url: `${site}${p}`, changeFrequency: p === "/menu" ? "weekly" : "monthly", priority: p === "" ? 1 : p.startsWith("/occasions") ? 0.6 : 0.8 }));
}
