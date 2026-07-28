import BhajanPipeline from "@/components/BhajanPipeline";

export const metadata = {
  title: "Aatmiyata — Hindi Bhajan Pipeline",
  description: "Generate a lip-synced Hindi devotional bhajan video with Suno, fal.ai, and HeyGen.",
};

export default function BhajanPage() {
  return <BhajanPipeline />;
}
