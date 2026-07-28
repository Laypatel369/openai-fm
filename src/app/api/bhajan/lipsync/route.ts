import { NextRequest, NextResponse } from "next/server";

const HEYGEN_BASE = "https://api.heygen.com";

export async function POST(req: NextRequest) {
  const { audioUrl, imageUrl } = await req.json();

  if (!audioUrl || !imageUrl) {
    return NextResponse.json({ error: "audioUrl and imageUrl are required" }, { status: 400 });
  }

  const apiKey = process.env.HEYGEN_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "HEYGEN_API_KEY not configured" }, { status: 500 });
  }

  // Upload talking photo
  const uploadRes = await fetch(`${HEYGEN_BASE}/v1/talking_photo`, {
    method: "POST",
    headers: {
      "X-Api-Key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url: imageUrl }),
  });

  if (!uploadRes.ok) {
    const text = await uploadRes.text();
    return NextResponse.json({ error: `Photo upload failed: ${text}` }, { status: uploadRes.status });
  }

  const { data: uploadData } = await uploadRes.json();
  const talkingPhotoId = uploadData?.talking_photo_id;

  if (!talkingPhotoId) {
    return NextResponse.json({ error: "Failed to get talking_photo_id" }, { status: 500 });
  }

  // Submit video generation
  const videoRes = await fetch(`${HEYGEN_BASE}/v2/video/generate`, {
    method: "POST",
    headers: {
      "X-Api-Key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      video_inputs: [
        {
          character: {
            type: "talking_photo",
            talking_photo_id: talkingPhotoId,
            talking_style: "stable",
          },
          voice: {
            type: "audio",
            audio_url: audioUrl,
          },
          background: {
            type: "color",
            value: "#fdf0e0",
          },
        },
      ],
      dimension: { width: 1280, height: 720 },
      aspect_ratio: "16:9",
    }),
  });

  if (!videoRes.ok) {
    const text = await videoRes.text();
    return NextResponse.json({ error: `Video generation failed: ${text}` }, { status: videoRes.status });
  }

  const { data: videoData } = await videoRes.json();
  return NextResponse.json({ videoId: videoData?.video_id });
}

export async function GET(req: NextRequest) {
  const videoId = new URL(req.url).searchParams.get("videoId");
  if (!videoId) return NextResponse.json({ error: "videoId required" }, { status: 400 });

  const apiKey = process.env.HEYGEN_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "HEYGEN_API_KEY not configured" }, { status: 500 });
  }

  const statusRes = await fetch(`${HEYGEN_BASE}/v1/video_status.get?video_id=${videoId}`, {
    headers: { "X-Api-Key": apiKey },
  });

  if (!statusRes.ok) {
    return NextResponse.json({ error: await statusRes.text() }, { status: statusRes.status });
  }

  const { data } = await statusRes.json();
  return NextResponse.json({
    status: data?.status,
    videoUrl: data?.video_url ?? null,
    thumbnailUrl: data?.thumbnail_url ?? null,
  });
}
