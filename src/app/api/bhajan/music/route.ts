import { NextRequest, NextResponse } from "next/server";

const SUNO_BASE = "https://studio-api.suno.ai";

export async function POST(req: NextRequest) {
  const { title, lyrics, tags } = await req.json();

  if (!title || !lyrics) {
    return NextResponse.json({ error: "title and lyrics are required" }, { status: 400 });
  }

  const apiKey = process.env.SUNO_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "SUNO_API_KEY not configured" }, { status: 500 });
  }

  const generateRes = await fetch(`${SUNO_BASE}/api/generate/v2/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prompt: lyrics,
      tags: tags || "bhajan, devotional, hindi, spiritual",
      title,
      make_instrumental: false,
      model: "chirp-v4",
    }),
  });

  if (!generateRes.ok) {
    const text = await generateRes.text();
    return NextResponse.json({ error: text }, { status: generateRes.status });
  }

  const data = await generateRes.json();
  return NextResponse.json(data);
}

export async function GET(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const apiKey = process.env.SUNO_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "SUNO_API_KEY not configured" }, { status: 500 });
  }

  const feedRes = await fetch(`${SUNO_BASE}/api/feed/${id}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  if (!feedRes.ok) {
    return NextResponse.json({ error: await feedRes.text() }, { status: feedRes.status });
  }

  return NextResponse.json(await feedRes.json());
}
