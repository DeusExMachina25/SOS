import type { ReactNode } from "react";
import "./story.css";

/** Body text (Geist) and the display faces the morphing letters use. Loaded only on the story pages. */
const STORY_FONTS =
  "https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500&family=Anton&family=Abril+Fatface&family=Bungee&family=Unbounded:wght@700&family=Shrikhand&display=swap";

/**
 * More display faces for the morphing letters (see FACES in engine.ts). Cut
 * down to the letters of SOS, ACT and ANGLE with `text=`, so all ten together
 * weigh a few kilobytes.
 */
const EXTRA_FONTS =
  "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,144,900;1,144,900&family=Instrument+Serif:ital@0;1&family=DM+Serif+Display:ital@0;1&family=Monoton&family=Rubik+Mono+One&family=Major+Mono+Display&family=Bebas+Neue&family=Bagel+Fat+One&family=Big+Shoulders+Display:wght@900&family=Rampart+One&text=SOACTNGLE&display=swap";

/** Wraps a scroll-story page: its fonts, colours and type (see story.css). */
export default function StoryPage({ children }: { children: ReactNode }) {
  return (
    <div className="story">
      <link rel="stylesheet" href={STORY_FONTS} precedence="default" />
      <link rel="stylesheet" href={EXTRA_FONTS} precedence="default" />
      {children}
    </div>
  );
}
