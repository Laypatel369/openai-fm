import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { description } = await req.json();

  if (!description) {
    return NextResponse.json({ error: "description is required" }, { status: 400 });
  }

  const apiKey = process.env.FAL_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "FAL_KEY not configured" }, { status: 500 });
  }

  const prompt = `Portrait photograph of ${description}. Devotional, serene expression, warm saffron and gold tones, soft diffused light, photorealistic, high detail, centered composition.`;

  const falRes = await fetch("https://fal.run/fal-ai/flux-pro/v1.1", {
    method: "POST",
    headers: {
      Authorization: `Key ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prompt,
      image_size: "portrait_4_3",
      num_inference_steps: 28,
      guidance_scale: 3.5,
      num_images: 1,
      enable_safety_checker: true,
    }),
  });

  if (!falRes.ok) {
    const text = await falRes.text();
    return NextResponse.json({ error: text }, { status: falRes.status });
  }

  const data = await falRes.json();
  const imageUrl = data?.images?.[0]?.url ?? null;

  return NextResponse.json({ imageUrl });
}
