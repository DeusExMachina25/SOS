/**
 * HOW LONG EACH PART OF THE HOME STORY STAYS ON SCREEN.
 *
 * The home page is one drawing that changes as you scroll: the logo opens onto
 * a compass, the compass becomes a floor plan, the plan becomes the nine-dot
 * puzzle. Each part grows out of the one before, so the order is fixed.
 *
 * A bigger number means more scrolling before the next part arrives.
 * The words are in src/components/home/HomeStory.tsx.
 */
export const HOME_BEATS = {
  logo: 1.15, // SOS, then the camera flies through the O
  art: 1.25, // The Art of Second Opinions
  close: 1.6, // Too Close to the Canvas
  why: 1.5, // Why a Second Opinion
  session: 2.5, // How a Session Works
  think: 1.7, // Don't just think it...
  act: 1.1, // We Prefer to ACT Outside the Box
} as const;
