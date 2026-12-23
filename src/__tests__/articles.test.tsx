import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Editorial from "@/components/blocks/us/Editorial";
import { ARTICLES, type Article } from "@/config/articles";
import { siteUrl } from "@/lib/siteUrl";
import { isPublished, parseBody, publishedArticles } from "@/lib/articles";

const draft: Article = { slug: "a", title: "A", category: "Site", excerpt: "x", art: "plan" };

describe("editorial articles", () => {
  it("counts an article as published only with a date and some text", () => {
    expect(isPublished(draft)).toBe(false);
    expect(isPublished({ ...draft, date: "2027-01-15" })).toBe(false);
    expect(isPublished({ ...draft, date: "2027-01-15", body: "  " })).toBe(false);
    expect(isPublished({ ...draft, date: "2027-01-15", body: "Words." })).toBe(true);
  });

  it("turns plain text into headings, quotes, lists and paragraphs", () => {
    expect(parseBody("One\nline.\n\n## Two\n\n> Three\n> more\n\n- a\n- b")).toEqual([
      { type: "p", text: "One line." },
      { type: "h2", text: "Two" },
      { type: "quote", text: "Three more" },
      { type: "list", items: ["a", "b"] },
    ]);
  });

  it("has a unique, web-safe address and a real date for every article", () => {
    const slugs = ARTICLES.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    slugs.forEach((s) => expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/));
    ARTICLES.forEach((a) => a.date && expect(Number.isNaN(Date.parse(a.date))).toBe(false));
  });

  it("links only to published articles", () => {
    const html = renderToStaticMarkup(<Editorial />);
    expect((html.match(/href="\/editorial\//g) ?? []).length).toBe(publishedArticles().length);
    expect((html.match(/Coming soon/g) ?? []).length).toBe(ARTICLES.length - publishedArticles().length);
  });
});

describe("the site's public address", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("prefers the setting, then Vercel's production domain, then nothing", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://a.example/");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "b.example");
    expect(siteUrl()).toBe("https://a.example");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(siteUrl()).toBe("https://b.example");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(siteUrl()).toBe("");
  });
});
