import HomeStory from "@/components/home/HomeStory";
import PageBlocks from "@/components/blocks/PageBlocks";
import StoryPage from "@/components/story/StoryPage";

export default function Home() {
  return (
    <StoryPage>
      <HomeStory />
      {/* Extra blocks under the scroll story: set in src/config/pageLayout.ts */}
      <PageBlocks page="home" />
    </StoryPage>
  );
}
