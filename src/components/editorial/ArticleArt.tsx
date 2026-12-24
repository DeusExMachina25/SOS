import Image from "next/image";
import type { Article } from "@/config/articles";

/** Uneven rings around a hilltop, like contour lines on a survey. */
const CONTOURS = Array.from({ length: 11 }, (_, i) => {
  const r = 18 + i * 21;
  const ring = Array.from({ length: 61 }, (_, j) => {
    const a = (j / 60) * Math.PI * 2;
    const q = r * (1 + 0.2 * Math.sin(a * 2 + 0.6) + 0.1 * Math.sin(a * 3 + i * 0.22));
    return `${(236 + q * 1.15 * Math.cos(a)).toFixed(1)} ${(190 + q * 0.8 * Math.sin(a)).toFixed(1)}`;
  });
  return `M${ring.join("L")}Z`;
});

const DRAWINGS: Record<Article["art"], React.ReactNode> = {
  // A sheet someone has poked holes in
  holes: (
    <>
      <rect x="60" y="40" width="260" height="220" fill="var(--ink)" />
      {[[150, 96, 26], [232, 150, 17], [205, 214, 34], [120, 190, 12]].map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill="var(--panel)" stroke="var(--violet)" strokeWidth="2" />
      ))}
      <path d="M60 40L320 260" stroke="var(--bg)" strokeWidth="1" opacity=".35" />
    </>
  ),
  // Contours and a low sun
  contours: (
    <>
      {CONTOURS.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="var(--ink)" strokeWidth={i % 4 ? 1 : 2} opacity={i % 4 ? 0.5 : 0.95} />
      ))}
      <circle cx="322" cy="62" r="25" fill="var(--clay)" />
      <path d="M300 78L190 160" stroke="var(--clay)" strokeWidth="2" strokeDasharray="6 6" />
    </>
  ),
  // A plan with everyone in every room but one
  plan: (
    <>
      <path d="M60 50H340V250H60ZM200 50V160M60 160H120M160 160H340M260 160V190M260 226V250" fill="none" stroke="var(--ink)" strokeWidth="4" />
      <rect x="203" y="53" width="134" height="104" fill="var(--violet)" opacity=".55" />
      {[[90, 90], [112, 120], [150, 84], [100, 206], [136, 222], [176, 196], [214, 224], [300, 206]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="6" fill="var(--clay)" />
      ))}
    </>
  ),
};

/** The article's photo, or its drawing when there isn't one. */
export default function ArticleArt({ article }: { article: Article }) {
  if (article.image) {
    return <Image className="article-art" src={article.image} alt={article.imageAlt ?? ""} width={1600} height={1200} sizes="(max-width: 820px) 100vw, 760px" />;
  }
  return (
    <svg className="article-art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {DRAWINGS[article.art]}
    </svg>
  );
}
