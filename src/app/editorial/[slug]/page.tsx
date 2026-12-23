import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ArticleArt from "@/components/editorial/ArticleArt";
import StoryPage from "@/components/story/StoryPage";
import { formatArticleDate, parseBody, publishedArticles } from "@/lib/articles";

type Props = { params: Promise<{ slug: string }> };

/** Only published articles have a page; anything else is a 404. */
export const dynamicParams = false;
export function generateStaticParams() {
  return publishedArticles().map(({ slug }) => ({ slug }));
}

const find = async ({ params }: Props) => {
  const { slug } = await params;
  return publishedArticles().find((a) => a.slug === slug);
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const a = await find(props);
  if (!a) return {};
  return {
    title: `${a.title} | SOS`,
    description: a.excerpt,
    alternates: { canonical: `/editorial/${a.slug}` },
    openGraph: { type: "article", title: a.title, description: a.excerpt, publishedTime: a.date, images: [a.image ?? "/opengraph-image.jpg"] },
  };
}

export default async function ArticlePage(props: Props) {
  const a = await find(props);
  if (!a) notFound();
  return (
    <StoryPage>
      <article className="read">
        <p className="article-meta t-mono">
          <span>{a.category}</span>
          <time dateTime={a.date}>{formatArticleDate(a.date)}</time>
        </p>
        <h1 className="t-display">{a.title}</h1>
        <ArticleArt article={a} />
        {a.author && <p className="t-mono">By {a.author}</p>}
        <div className="body">
          {parseBody(a.body).map((b, i) => {
            if (b.type === "h2") return <h2 key={i} className="t-display">{b.text}</h2>;
            if (b.type === "quote") return <blockquote key={i} className="t-editorial">{b.text}</blockquote>;
            if (b.type === "list") return <ul key={i}>{b.items.map((item) => <li key={item}>{item}</li>)}</ul>;
            return <p key={i}>{b.text}</p>;
          })}
        </div>
        <Link className="back t-mono" href="/us#editorial">&larr; All articles</Link>
      </article>
    </StoryPage>
  );
}
