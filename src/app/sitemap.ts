import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/siteUrl";
import { publishedArticles } from "@/lib/articles";

const base = siteUrl() || "http://localhost:3000";

export default function sitemap(): MetadataRoute.Sitemap {
  const articles = publishedArticles().map((a) => `/editorial/${a.slug}`);
  return ["", "/quote-check", "/us", "/platter", "/sketch", "/privacy", "/terms", "/refunds", ...articles].map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
  }));
}
