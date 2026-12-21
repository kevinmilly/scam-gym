"use client";

import { useEffect, useRef, useState } from "react";
import { Captions, CaptionsOff, Clapperboard, Megaphone, Pause, Play, RotateCcw, Video } from "lucide-react";
import type { Drill } from "@/lib/types";

type VideoInfo = NonNullable<Drill["video"]>;

type Props = {
  message: Drill["message"];
  video: VideoInfo;
};

const KIND_LABEL = {
  video_call: { text: "Video call", Icon: Video },
  ad: { text: "Ad in your feed", Icon: Megaphone },
  explainer: { text: "Video message", Icon: Clapperboard },
} as const;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Browsers honor `default` on <track> unreliably, so set each track's mode directly. */
function setCaptionMode(el: HTMLVideoElement | null, on: boolean) {
  const tracks = el?.textTracks;
  if (!tracks) return;
  for (let i = 0; i < tracks.length; i++) tracks[i].mode = on ? "showing" : "hidden";
}

/** Drills with a video clip. Tap to play (never autoplays), captions on by default, transcript fallback. */
export default function VideoCard({ message, video }: Props) {
  const name = message.from_name || message.from_handle || "Unknown sender";
  const kind = KIND_LABEL[video.kind];

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--surface)", borderColor: "var(--border)" }}
    >
      <div
        className="px-4 py-3 border-b flex items-center gap-3"
        style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}
      >
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          <kind.Icon size={16} strokeWidth={2} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
            {kind.text}
          </div>
          <div className="font-semibold text-base truncate" style={{ color: "var(--text)" }}>
            {name}
          </div>
          {message.from_name && message.from_handle && (
            <div className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
              {message.from_handle}
            </div>
          )}
        </div>
        {video.kind === "ad" && (
          <div
            className="ml-auto text-xs px-2 py-0.5 rounded-full shrink-0"
            style={{ background: "var(--border)", color: "var(--text-muted)" }}
          >
            Sponsored
          </div>
        )}
      </div>

      <VideoPlayer key={video.src} video={video} transcript={message.body} />
    </div>
  );
}

function VideoPlayer({ video, transcript }: { video: VideoInfo; transcript: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(true);

  const isVertical = video.kind === "ad";
  const transcriptOpen = failed || showTranscript;

  // Stop the clip when leaving the drill.
  useEffect(() => {
    const el = videoRef.current;
    return () => el?.pause();
  }, []);

  const applyCaptions = (on: boolean) => setCaptionMode(videoRef.current, on);

  const toggleCaptions = () => {
    const next = !captionsOn;
    setCaptionsOn(next);
    applyCaptions(next);
  };

  const toggle = () => {
    const el = videoRef.current;
    if (!el || failed) return;
    if (playing) {
      el.pause();
      return;
    }
    if (ended) el.currentTime = 0;
    el.play().catch(() => setFailed(true));
  };

  const progress = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
  const ButtonIcon = playing ? Pause : ended ? RotateCcw : Play;
  const buttonLabel = playing ? "Pause video" : ended ? "Play video again" : "Play video";

  return (
    <div className="px-4 py-4">
      <div
        className={`relative mx-auto overflow-hidden rounded-xl w-full ${
          failed ? "h-24" : isVertical ? "aspect-[9/16] max-w-[15rem]" : "aspect-video"
        }`}
        style={{ background: "var(--surface-3)" }}
      >
        <video
          ref={videoRef}
          src={video.src}
          poster={video.poster}
          preload="metadata"
          playsInline
          crossOrigin={video.captions ? "anonymous" : undefined}
          className="absolute inset-0 w-full h-full object-contain cursor-pointer"
          onClick={toggle}
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration);
            applyCaptions(captionsOn);
          }}
          onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
          onPlay={() => {
            setPlaying(true);
            setEnded(false);
          }}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setEnded(true);
          }}
          onError={() => setFailed(true)}
        >
          {video.captions && <track kind="captions" src={video.captions} srcLang="en" label="English" default />}
        </video>

        <div
          className="pointer-events-none absolute top-2 left-2 text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded"
          style={{
            background: "var(--surface)",
            color: "var(--text)",
            opacity: 0.9,
          }}
        >
          Training simulation · Scam Gym
        </div>

        {failed ? (
          <div
            className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            Video unavailable
          </div>
        ) : (
          !playing && (
            <button
              type="button"
              onClick={toggle}
              // Big tap target for touch; keyboard and screen readers use the control-row button below.
              tabIndex={-1}
              aria-hidden="true"
              className="absolute inset-0 m-auto w-16 h-16 rounded-full flex items-center justify-center cursor-pointer motion-safe:transition-transform motion-safe:active:scale-95"
              style={{
                background: "var(--accent)",
                color: "var(--on-accent)",
                boxShadow: "var(--shadow-md)",
              }}
            >
              <ButtonIcon size={28} strokeWidth={2.25} aria-hidden="true" className={ended ? "" : "ml-1"} />
            </button>
          )
        )}
      </div>

      {!failed && (
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={toggle}
            aria-label={buttonLabel}
            className="w-14 h-14 rounded-full flex items-center justify-center shrink-0 cursor-pointer motion-safe:transition-transform motion-safe:active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
          >
            <ButtonIcon size={24} strokeWidth={2.25} aria-hidden="true" className={playing || ended ? "" : "ml-0.5"} />
          </button>
          <div className="flex-1 min-w-0">
            <div
              className="h-2 rounded-full overflow-hidden"
              style={{ background: "var(--surface-2)" }}
              role="progressbar"
              aria-label="Video progress"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(current)}
            >
              <div className="h-full rounded-full" style={{ width: `${progress}%`, background: "var(--accent)" }} />
            </div>
            <div className="mt-1.5 flex justify-between text-sm tabular-nums" style={{ color: "var(--text-muted)" }}>
              <span>{formatTime(current)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>
          {video.captions && (
            <button
              type="button"
              onClick={toggleCaptions}
              aria-pressed={captionsOn}
              aria-label="Captions"
              className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 cursor-pointer border disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ borderColor: "var(--border)", color: "var(--text)" }}
            >
              {captionsOn ? (
                <Captions size={20} strokeWidth={2} aria-hidden="true" />
              ) : (
                <CaptionsOff size={20} strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      )}

      <p className="mt-3 text-xs" role={failed ? "status" : undefined} style={{ color: "var(--text-muted)" }}>
        {failed
          ? "The video couldn't play here. Read the words below instead."
          : "Training simulation · AI-generated video. Watch like it's real."}
      </p>

      {!failed && (
        <button
          type="button"
          onClick={() => setShowTranscript((v) => !v)}
          aria-expanded={showTranscript}
          className="mt-2 text-sm font-semibold underline underline-offset-4 cursor-pointer min-h-11"
          style={{ color: "var(--text)" }}
        >
          {showTranscript ? "Hide the words" : "Read the words instead"}
        </button>
      )}

      {transcriptOpen && (
        <p
          className="mt-3 pt-3 border-t text-base leading-relaxed whitespace-pre-line"
          style={{ color: "var(--text)", borderColor: "var(--border)" }}
        >
          {transcript}
        </p>
      )}
    </div>
  );
}
