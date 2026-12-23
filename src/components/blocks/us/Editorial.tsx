import Link from "next/link";
import ArticleArt from "@/components/editorial/ArticleArt";
import { ARTICLES } from "@/config/articles";
import { formatArticleDate, isPublished } from "@/lib/articles";

/** U7: Editorial. Articles, and how to publish one, are in src/config/articles.ts. */
export default function Editorial() {
  return (
    <section className="editorial" id="editorial">
      <div className="wrap">
        <header>
          <h2 className="t-display">Editorial.</h2>
          <p className="t-mono">Thinking out loud</p>
        </header>
        <div className="grid-3">
          {ARTICLES.map((a) => (
            <article key={a.slug}>
              <ArticleArt article={a} />
              <p className="article-meta t-mono">
                <span>{a.category}</span>
                <span>{isPublished(a) ? formatArticleDate(a.date) : "Coming soon"}</span>
              </p>
              <h3 className="t-display">{a.title}</h3>
              <p className="excerpt">{a.excerpt}</p>
              {isPublished(a) && (
                <Link className="t-mono" href={`/editorial/${a.slug}`} aria-label={`Read on: ${a.title}`}>
                  Read on &rarr;
                </Link>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
