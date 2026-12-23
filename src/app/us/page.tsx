import type { Metadata } from "next";
import PageBlocks from "@/components/blocks/PageBlocks";
import StoryPage from "@/components/story/StoryPage";

export const metadata: Metadata = {
  title: "Us | SOS",
  description: "Why we built SOS, who is on the other side of the call, and how we choose them.",
  alternates: { canonical: "/us" },
};

/** Blocks and their order are set in src/config/pageLayout.ts. */
export default function UsPage() {
  return (
    <StoryPage>
      <PageBlocks page="us" />
    </StoryPage>
  );
}
