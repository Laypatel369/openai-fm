"use client";

import React, { useState, useRef } from "react";
import { Block } from "./ui/Block";
import { Header } from "./ui/Header";
import { Footer } from "./ui/Footer";
import { Button } from "./ui/Button";

type Step = "idle" | "loading" | "done" | "error";

interface StepState {
  status: Step;
  error?: string;
}

const DEFAULT_LYRICS = `आत्मियता की धारा बहे
हृदय में प्रेम की ज्योत जले
ईश्वर की महिमा गाएँ हम
अनंत की राह पर चलें हम`;

const DEFAULT_AVATAR = "a serene Indian woman with eyes closed in meditation, wearing a saffron dupatta, bindi on forehead";

export default function BhajanPipeline() {
  const [title, setTitle] = useState("Aatmiyata");
  const [lyrics, setLyrics] = useState(DEFAULT_LYRICS);
  const [tags, setTags] = useState("bhajan, devotional, hindi, spiritual, classical");
  const [avatarDesc, setAvatarDesc] = useState(DEFAULT_AVATAR);

  const [musicStep, setMusicStep] = useState<StepState>({ status: "idle" });
  const [avatarStep, setAvatarStep] = useState<StepState>({ status: "idle" });
  const [videoStep, setVideoStep] = useState<StepState>({ status: "idle" });

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPoll = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const generateMusic = async () => {
    setMusicStep({ status: "loading" });
    setAudioUrl(null);

    try {
      const res = await fetch("/api/bhajan/music", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, lyrics, tags }),
      });

      if (!res.ok) {
        const { error } = await res.json();
        setMusicStep({ status: "error", error });
        return;
      }

      const data = await res.json();
      // Suno returns array of clips; poll for the first one
      const clipId = data?.clips?.[0]?.id ?? data?.id;

      if (!clipId) {
        setMusicStep({ status: "error", error: "No clip ID returned from Suno" });
        return;
      }

      pollRef.current = setInterval(async () => {
        const feedRes = await fetch(`/api/bhajan/music?id=${clipId}`);
        if (!feedRes.ok) return;

        const feed = await feedRes.json();
        const clip = Array.isArray(feed) ? feed[0] : feed;
        const status = clip?.status;

        if (status === "complete" || status === "streaming") {
          const url = clip?.audio_url;
          if (url) {
            stopPoll();
            setAudioUrl(url);
            setMusicStep({ status: "done" });
          }
        } else if (status === "error") {
          stopPoll();
          setMusicStep({ status: "error", error: clip?.error_message ?? "Suno generation failed" });
        }
      }, 4000);
    } catch (e) {
      setMusicStep({ status: "error", error: String(e) });
    }
  };

  const generateAvatar = async () => {
    setAvatarStep({ status: "loading" });
    setImageUrl(null);

    try {
      const res = await fetch("/api/bhajan/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: avatarDesc }),
      });

      const data = await res.json();
      if (!res.ok || !data.imageUrl) {
        setAvatarStep({ status: "error", error: data.error ?? "No image returned" });
        return;
      }

      setImageUrl(data.imageUrl);
      setAvatarStep({ status: "done" });
    } catch (e) {
      setAvatarStep({ status: "error", error: String(e) });
    }
  };

  const generateVideo = async () => {
    if (!audioUrl || !imageUrl) return;
    setVideoStep({ status: "loading" });
    setVideoUrl(null);

    try {
      const res = await fetch("/api/bhajan/lipsync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioUrl, imageUrl }),
      });

      const data = await res.json();
      if (!res.ok || !data.videoId) {
        setVideoStep({ status: "error", error: data.error ?? "No video ID returned" });
        return;
      }

      const { videoId } = data;
      pollRef.current = setInterval(async () => {
        const statusRes = await fetch(`/api/bhajan/lipsync?videoId=${videoId}`);
        if (!statusRes.ok) return;

        const s = await statusRes.json();
        if (s.status === "completed" && s.videoUrl) {
          stopPoll();
          setVideoUrl(s.videoUrl);
          setVideoStep({ status: "done" });
        } else if (s.status === "failed") {
          stopPoll();
          setVideoStep({ status: "error", error: "HeyGen video generation failed" });
        }
      }, 5000);
    } catch (e) {
      setVideoStep({ status: "error", error: String(e) });
    }
  };

  const canGenVideo = audioUrl !== null && imageUrl !== null && videoStep.status !== "loading";

  return (
    <div className="flex flex-col gap-x-3 min-h-screen px-5 pt-6 pb-32 md:pb-24">
      <Header devMode={false} setDevMode={() => {}} />

      <main className="flex-1 flex flex-col gap-3 w-full max-w-(--page-max-width) mx-auto">
        <p className="text-black-50 text-[12px] uppercase tracking-widest mt-1">
          Aatmiyata &mdash; Hindi Bhajan Pipeline
        </p>

        {/* Step 1: Music */}
        <Block title="Step 1 — Music (Suno)">
          <div className="flex flex-col gap-3">
            <div className="flex gap-3">
              <label className="flex flex-col gap-1 flex-1">
                <span className="text-[11px] uppercase opacity-50">Title</span>
                <input
                  className="bg-screen rounded-lg px-4 py-2 shadow-textarea outline-none text-[14px] w-full"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1 flex-[2]">
                <span className="text-[11px] uppercase opacity-50">Tags / Genre</span>
                <input
                  className="bg-screen rounded-lg px-4 py-2 shadow-textarea outline-none text-[14px] w-full"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] uppercase opacity-50">Lyrics (Hindi)</span>
              <textarea
                rows={6}
                className="bg-screen rounded-lg px-4 py-3 shadow-textarea outline-none resize-none text-[14px]"
                value={lyrics}
                onChange={(e) => setLyrics(e.target.value)}
              />
            </label>
            <div className="flex items-center gap-4">
              <Button
                color="default"
                onClick={generateMusic}
                disabled={musicStep.status === "loading"}
              >
                {musicStep.status === "loading" ? "Generating…" : "Generate Bhajan"}
              </Button>
              <StatusBadge step={musicStep} />
            </div>
            {audioUrl && (
              <div className="flex flex-col gap-1">
                <span className="text-[11px] uppercase opacity-50">Audio</span>
                <audio controls src={audioUrl} className="w-full rounded-lg" />
              </div>
            )}
          </div>
        </Block>

        {/* Step 2: Avatar */}
        <Block title="Step 2 — Devotional Avatar (fal.ai FLUX)">
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] uppercase opacity-50">Describe the face / devotee</span>
              <textarea
                rows={3}
                className="bg-screen rounded-lg px-4 py-3 shadow-textarea outline-none resize-none text-[14px]"
                value={avatarDesc}
                onChange={(e) => setAvatarDesc(e.target.value)}
              />
            </label>
            <div className="flex items-center gap-4">
              <Button
                color="default"
                onClick={generateAvatar}
                disabled={avatarStep.status === "loading"}
              >
                {avatarStep.status === "loading" ? "Generating…" : "Generate Avatar"}
              </Button>
              <StatusBadge step={avatarStep} />
            </div>
            {imageUrl && (
              <div className="flex flex-col gap-1">
                <span className="text-[11px] uppercase opacity-50">Avatar</span>
                <img
                  src={imageUrl}
                  alt="Generated devotional avatar"
                  className="rounded-lg max-h-[360px] w-auto object-contain"
                />
              </div>
            )}
          </div>
        </Block>

        {/* Step 3: Lip-sync video */}
        <Block title="Step 3 — Lip-synced Video (HeyGen)">
          <div className="flex flex-col gap-3">
            {!canGenVideo && videoStep.status === "idle" && (
              <p className="text-[12px] opacity-50">
                Complete Steps 1 &amp; 2 first to unlock video generation.
              </p>
            )}
            <div className="flex items-center gap-4">
              <Button
                color="default"
                onClick={generateVideo}
                disabled={!canGenVideo}
              >
                {videoStep.status === "loading" ? "Generating…" : "Generate Talking-Head Video"}
              </Button>
              <StatusBadge step={videoStep} />
            </div>
            {videoUrl && (
              <div className="flex flex-col gap-1">
                <span className="text-[11px] uppercase opacity-50">Video</span>
                <video controls src={videoUrl} className="w-full rounded-lg" />
                <a
                  href={videoUrl}
                  download="aatmiyata.mp4"
                  className="text-[12px] underline opacity-60 hover:opacity-100 transition-opacity mt-1"
                >
                  Download MP4
                </a>
              </div>
            )}
          </div>
        </Block>
      </main>

      <Footer devMode={false} />
    </div>
  );
}

function StatusBadge({ step }: { step: StepState }) {
  if (step.status === "idle") return null;
  if (step.status === "loading")
    return <span className="text-[11px] uppercase opacity-50 animate-pulse">Working…</span>;
  if (step.status === "done")
    return <span className="text-[11px] uppercase text-primary">Done</span>;
  if (step.status === "error")
    return (
      <span className="text-[11px] uppercase text-red-500" title={step.error}>
        Error: {step.error?.slice(0, 60)}
      </span>
    );
  return null;
}
