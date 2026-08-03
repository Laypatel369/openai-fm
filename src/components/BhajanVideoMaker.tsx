"use client";

import React, { useState, useRef, useCallback } from "react";
import { Block } from "./ui/Block";
import { Header } from "./ui/Header";
import { Footer } from "./ui/Footer";
import { Button } from "./ui/Button";

type Stage = "idle" | "working" | "done" | "error";

export default function BhajanVideoMaker() {
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const canGenerate = audioFile !== null && imageFile !== null && stage !== "working";

  const handleAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setAudioFile(f);
    setVideoUrl(null);
    setStage("idle");
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setImageFile(f);
    setVideoUrl(null);
    setStage("idle");
  };

  const generate = useCallback(async () => {
    if (!audioFile || !imageFile) return;

    setStage("working");
    setError(null);
    setProgress(0);
    setVideoUrl(null);

    try {
      // Decode audio to get duration
      const arrayBuf = await audioFile.arrayBuffer();
      const audioCtx = new AudioContext();
      const audioBuf = await audioCtx.decodeAudioData(arrayBuf);
      const duration = audioBuf.duration;

      // Load face image
      const img = new Image();
      const imgObjectUrl = URL.createObjectURL(imageFile);
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = rej;
        img.src = imgObjectUrl;
      });

      // Canvas setup — portrait 9:16 crop, max 720px wide
      const W = 720;
      const H = 1280;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d")!;

      // Fit image to canvas (cover)
      const scale = Math.max(W / img.width, H / img.height);
      const sw = img.width * scale;
      const sh = img.height * scale;
      const sx = (W - sw) / 2;
      const sy = (H - sh) / 2;

      // Draw frame with subtle scale-breath animation
      let startTime: number | null = null;
      const drawFrame = (ts: number) => {
        if (!startTime) startTime = ts;
        const elapsed = (ts - startTime) / 1000;
        const breathe = 1 + 0.008 * Math.sin(elapsed * 1.4 * Math.PI);

        ctx.clearRect(0, 0, W, H);
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.scale(breathe, breathe);
        ctx.drawImage(img, sx - W / 2, sy - H / 2, sw, sh);
        ctx.restore();

        // Warm vignette overlay
        const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.72);
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(1, "rgba(40,10,0,0.45)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        animFrameId = requestAnimationFrame(drawFrame);
      };

      let animFrameId = requestAnimationFrame(drawFrame);

      // Audio element for streaming
      const audioEl = new Audio();
      audioEl.src = URL.createObjectURL(audioFile);
      audioEl.volume = 1;

      const webAudioCtx = new AudioContext();
      const source = webAudioCtx.createMediaElementSource(audioEl);
      const dest = webAudioCtx.createMediaStreamDestination();
      source.connect(dest);
      source.connect(webAudioCtx.destination);

      // Combine canvas + audio into one MediaStream
      const canvasStream = canvas.captureStream(25);
      const combined = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);

      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : "video/webm";

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 2_500_000 });

      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      recorder.onstop = () => {
        cancelAnimationFrame(animFrameId);
        const blob = new Blob(chunks, { type: "video/webm" });
        setVideoUrl(URL.createObjectURL(blob));
        setStage("done");
        URL.revokeObjectURL(imgObjectUrl);
        if (timerRef.current) clearInterval(timerRef.current);
      };

      recorder.start(200);
      audioEl.play();
      audioRef.current = audioEl;

      // Progress tracking
      timerRef.current = setInterval(() => {
        const pct = Math.min((audioEl.currentTime / duration) * 100, 99);
        setProgress(pct);
      }, 300);

      // Stop when audio ends
      audioEl.onended = () => recorder.stop();

      // Fallback hard stop (audio + 0.5s buffer)
      setTimeout(() => { if (recorder.state !== "inactive") recorder.stop(); }, (duration + 0.5) * 1000);

    } catch (e) {
      setStage("error");
      setError(String(e));
      if (timerRef.current) clearInterval(timerRef.current);
    }
  }, [audioFile, imageFile]);

  const downloadName = audioFile
    ? audioFile.name.replace(/\.[^.]+$/, "") + ".webm"
    : "bhajan.webm";

  return (
    <div className="flex flex-col gap-x-3 min-h-screen px-5 pt-6 pb-32 md:pb-24">
      <Header devMode={false} setDevMode={() => {}} />

      <main className="flex-1 flex flex-col gap-3 w-full max-w-2xl mx-auto">
        <p className="text-black-50 text-[12px] uppercase tracking-widest mt-1">
          Free Bhajan Video Maker &mdash; no API keys required
        </p>

        {/* Audio upload */}
        <Block title="Step 1 — Bhajan Audio">
          <div className="flex flex-col gap-2">
            <p className="text-[12px] opacity-50">
              Upload your bhajan audio file (MP3, WAV, M4A, OGG).
            </p>
            <input
              type="file"
              accept="audio/*"
              onChange={handleAudioChange}
              className="text-[13px] file:mr-3 file:px-4 file:py-1 file:rounded-lg file:border-0 file:bg-primary file:text-white file:cursor-pointer cursor-pointer"
            />
            {audioFile && (
              <div className="flex flex-col gap-1">
                <audio controls src={URL.createObjectURL(audioFile)} className="w-full rounded-lg mt-1" />
                <span className="text-[11px] opacity-40">{audioFile.name} ({(audioFile.size / 1024 / 1024).toFixed(1)} MB)</span>
              </div>
            )}
          </div>
        </Block>

        {/* Image upload */}
        <Block title="Step 2 — Face / Avatar Image">
          <div className="flex flex-col gap-2">
            <p className="text-[12px] opacity-50">
              Upload a portrait photo to animate (JPG or PNG). Square or portrait aspect works best.
            </p>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="text-[13px] file:mr-3 file:px-4 file:py-1 file:rounded-lg file:border-0 file:bg-primary file:text-white file:cursor-pointer cursor-pointer"
            />
            {imageFile && (
              <img
                src={URL.createObjectURL(imageFile)}
                alt="Avatar preview"
                className="rounded-lg max-h-48 w-auto object-cover mt-1"
              />
            )}
          </div>
        </Block>

        {/* Generate */}
        <Block title="Step 3 — Create Video">
          <div className="flex flex-col gap-3">
            <p className="text-[12px] opacity-50">
              Renders entirely in your browser. The output is a WebM video (plays in Chrome, Firefox, Edge; convert to MP4 with Handbrake for iOS/Safari).
            </p>
            <div className="flex items-center gap-4">
              <Button
                color="default"
                onClick={generate}
                disabled={!canGenerate}
              >
                {stage === "working" ? "Rendering…" : "Create Video"}
              </Button>
              {stage === "working" && (
                <div className="flex items-center gap-2 flex-1">
                  <div className="flex-1 h-1 bg-black-10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <span className="text-[11px] opacity-50">{Math.round(progress)}%</span>
                </div>
              )}
              {stage === "done" && (
                <span className="text-[11px] uppercase text-primary">Done</span>
              )}
              {stage === "error" && (
                <span className="text-[11px] text-red-500">{error}</span>
              )}
            </div>

            {videoUrl && (
              <div className="flex flex-col gap-2 mt-1">
                <video controls src={videoUrl} className="w-full rounded-lg" />
                <a
                  href={videoUrl}
                  download={downloadName}
                  className="text-[12px] underline opacity-60 hover:opacity-100 transition-opacity"
                >
                  Download {downloadName}
                </a>
              </div>
            )}
          </div>
        </Block>

        <p className="text-[11px] opacity-30 text-center pb-2">
          All processing happens locally in your browser. Nothing is uploaded to any server.
        </p>
      </main>

      <Footer devMode={false} />
    </div>
  );
}
