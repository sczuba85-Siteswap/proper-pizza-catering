import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  const site = process.env.SITE_URL ?? "https://properpizzacatering.co.uk";
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/basket", "/checkout", "/track"] }], sitemap: `${site}/sitemap.xml` };
}
