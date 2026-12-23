/**
 * WHICH BLOCKS SHOW ON WHICH PAGE, AND IN WHAT ORDER.
 *
 * This is the only file you need to edit to rearrange the Us and Platter
 * pages, or to add a block under the home page's scroll story.
 *
 *   - Move a block: cut its line from one list and paste it into another.
 *   - Reorder: move the line up or down within its list.
 *   - Remove a block from a page: delete its line (the block stays in the
 *     code, so you can bring it back any time).
 *
 * The codes match the SOS Section Picker. What each one is: see
 * src/components/blocks/registry.tsx.
 */
import type { BlockId } from "@/components/blocks/registry";

export const PAGE_LAYOUT: Record<"home" | "us" | "platter", BlockId[]> = {
  /** Shown after the home page's scroll story, above the footer. */
  home: [],

  us: [
    "U1", // Hero: giant "US" over a dark sea
    "U2", // The Genesis: a blade cuts the render open (Every render hides a section)
    "U3", // Six layers lift apart (Invited, not listed)
    "U6", // Keep your eyes on the prize (colour card with eyes)
    "U7", // Editorial: articles are in src/config/articles.ts
  ],

  platter: [
    "P1", // Hero: Approaching projects from a different ANGLE
    "P2", // The Platter: the pie turns and serves each field and its expert
    "P4", // What they cover
    "P7", // colour boxes
    "P8", // Let's Talk + contact form (Platter version)
  ],
};

/*
 * Not on any page right now (still in the code, add a line above to bring one back):
 *   U4  The Genesis 003: Measured on what stands
 *   U5  The Manifesto: four pillars build a temple
 *   U8  Let's Talk + contact form (Us version)
 *   P6  Investment: one rate per expert
 *   P5  How booking works (its steps now sit inside the home page's
 *       "How a Session Works" beat instead)
 */
