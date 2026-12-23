import { ARTICLES, type Article } from "@/config/articles";

export type PublishedArticle = Article & { date: string; body: string };

/** An article is live once it has both a date and some text. */
export function isPublished(a: Article): a is PublishedArticle {
  return Boolean(a.date && a.body?.trim());
}

export const publishedArticles = (list: Article[] = ARTICLES) => list.filter(isPublished);

export const formatArticleDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export type Block = { type: "p" | "h2" | "quote"; text: string } | { type: "list"; items: string[] };

/** Turns the plain text of an article into blocks. Text only: nothing in it is ever treated as HTML. */
export function parseBody(body: string): Block[] {
  return body
    .trim()
    .split(/\n\s*\n/)
    .map((chunk): Block => {
      const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
      const text = lines.join(" ");
      if (lines.every((l) => l.startsWith("- "))) return { type: "list", items: lines.map((l) => l.slice(2)) };
      if (text.startsWith("## ")) return { type: "h2", text: text.slice(3) };
      if (text.startsWith("> ")) return { type: "quote", text: lines.map((l) => l.replace(/^> ?/, "")).join(" ") };
      return { type: "p", text };
    });
}
