"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Phone, PhoneIncoming, PhoneOutgoing, Play, RotateCcw, Voicemail } from "lucide-react";
import type { Drill } from "@/lib/types";

type Props = {
  message: Drill["message"];
  audio?: Drill["audio"];
};

const KIND_LABEL = {
  call: { text: "Incoming call", Icon: PhoneIncoming },
  outgoing: { text: "You called this number", Icon: PhoneOutgoing },
  voicemail: { text: "Voicemail", Icon: Voicemail },
} as const;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Phone drills. With a clip: a call-style player plus an optional transcript. Without: the transcript. */
export default function CallCard({ message, audio }: Props) {
  const name = message.from_name || message.from_handle || "Unknown caller";
  const kind = audio ? KIND_LABEL[audio.kind] : { text: "Phone call", Icon: Phone };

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
        <div className="min-w-0">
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
      </div>

      {audio ? (
        <AudioPlayer key={audio.src} src={audio.src} transcript={message.body} />
      ) : (
        <div className="px-4 py-4">
          <p className="text-base leading-relaxed whitespace-pre-line" style={{ color: "var(--text)" }}>
            {message.body}
          </p>
        </div>
      )}
    </div>
  );
}

function AudioPlayer({ src, transcript }: { src: string; transcript: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);

  // Stop the clip when leaving the drill.
  useEffect(() => {
    const el = audioRef.current;
    return () => el?.pause();
  }, []);

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      return;
    }
    if (ended) el.currentTime = 0;
    el.play().catch(() => setFailed(true));
  };

  const progress = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
  const ButtonIcon = playing ? Pause : ended ? RotateCcw : Play;
  const buttonLabel = playing ? "Pause recording" : ended ? "Play recording again" : "Play recording";

  return (
    <div className="px-4 py-4">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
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
      />

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={toggle}
          disabled={failed}
          aria-label={buttonLabel}
          className="w-14 h-14 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          <ButtonIcon size={24} strokeWidth={2.25} aria-hidden="true" className={playing || ended ? "" : "ml-0.5"} />
        </button>
        <div className="flex-1 min-w-0">
          <div
            className="h-2 rounded-full overflow-hidden"
            style={{ background: "var(--surface-2)" }}
            role="progressbar"
            aria-label="Recording progress"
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
      </div>

      <p className="mt-3 text-xs" style={{ color: "var(--text-muted)" }}>
        {failed
          ? "The recording couldn't play here. Read the words below instead."
          : "Training simulation · AI-generated voice. Listen like it's a real call."}
      </p>

      {failed || showTranscript ? (
        <p
          className="mt-3 pt-3 border-t text-base leading-relaxed whitespace-pre-line"
          style={{ color: "var(--text)", borderColor: "var(--border)" }}
        >
          {transcript}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => setShowTranscript(true)}
          className="mt-3 text-sm font-semibold underline underline-offset-4 cursor-pointer min-h-11"
          style={{ color: "var(--text)" }}
        >
          Read the words instead
        </button>
      )}
    </div>
  );
}
