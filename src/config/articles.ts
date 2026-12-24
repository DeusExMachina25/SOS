/**
 * THE EDITORIAL ARTICLES (Us page, and /editorial/<slug>).
 *
 * An article with no `body` shows as "Coming soon": no date, no link, no page.
 * To publish one, fill in `date` and paste the text into `body`. That alone
 * gives it a "Read on" link, its own page and a line in the sitemap.
 *
 * Writing the body: plain text between the backticks, with a blank line
 * between paragraphs.
 *   ## A heading        starts a heading
 *   > A quote           starts a pull quote
 *   - A point           starts a bullet (one per line)
 *
 * Picture: put a file in public/editorial/ (about 1600 x 1200) and set
 * `image: "/editorial/name.webp"` and `imageAlt`. With no image, the drawing
 * named in `art` is used.
 */
export interface Article {
  /** The end of the web address: /editorial/<slug>. Don't change it once published. */
  slug: string;
  title: string;
  category: string;
  /** One or two sentences, shown on the card and in search results. */
  excerpt: string;
  art: "holes" | "contours" | "plan";
  /** Publication date, as "2027-01-15". */
  date?: string;
  author?: string;
  image?: string;
  imageAlt?: string;
  body?: string;
}

export const ARTICLES: Article[] = [
  {
    slug: "the-art-of-the-second-opinion",
    title: "The Art of the Second Opinion",
    category: "Strategy",
    excerpt: "Asking someone to poke holes in your work doesn’t mean it’s broken. It’s the quickest way to learn which parts hold.",
    art: "holes",
  },
  {
    slug: "reading-a-site-before-you-draw-on-it",
    title: "Reading a Site Before You Draw on It",
    category: "Site",
    excerpt: "Contours, drainage and where the light falls in December. The plot tells you what it wants long before the first sketch does.",
    art: "contours",
  },
  {
    slug: "the-rooms-people-actually-use",
    title: "The Rooms People Actually Use",
    category: "Interiors",
    excerpt: "Every plan has a room that looks generous on paper and sits empty for a decade. Here’s how to catch it while it’s still a line.",
    art: "plan",
  },
];
