import type { ReactNode } from "react";
import "./story.css";

/** Body text (Geist) and the display faces the morphing letters use. Loaded only on the story pages. */
const STORY_FONTS =
  "https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500&family=Anton&family=Abril+Fatface&family=Bungee&family=Unbounded:wght@700&family=Shrikhand&display=swap";

/** Wraps a scroll-story page: its fonts, colours and type (see story.css). */
export default function StoryPage({ children }: { children: ReactNode }) {
  return (
    <div className="story">
      <link rel="stylesheet" href={STORY_FONTS} precedence="default" />
      {children}
    </div>
  );
}
