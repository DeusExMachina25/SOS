import type { Metadata } from "next";
import PageBlocks from "@/components/blocks/PageBlocks";
import StoryPage from "@/components/story/StoryPage";

export const metadata: Metadata = {
  title: "The Platter | SOS",
  description: "Our invited experts in architecture, sustainability and travel, and what you can bring to a session with each.",
  alternates: { canonical: "/platter" },
};

/** Blocks and their order are set in src/config/pageLayout.ts. */
export default function PlatterPage() {
  return (
    <StoryPage>
      <PageBlocks page="platter" />
    </StoryPage>
  );
}
