import type { Drill } from "@/lib/types";
import { drillMessage } from "@/lib/drillMessage";
import { Smartphone } from "lucide-react";
import CallCard from "./CallCard";
import VideoCard from "./VideoCard";
import FeedAdCard from "./FeedAdCard";
import ArticleCard from "./ArticleCard";

type Props = { drill: Drill };

export default function MessageCard({ drill }: Props) {
  const { channel } = drill;
  const message = drillMessage(drill);

  if (drill.video) {
    return <VideoCard message={message} video={drill.video} />;
  }
  if (drill.ad) {
    return <FeedAdCard message={message} ad={drill.ad} />;
  }
  if (drill.article) {
    return <ArticleCard message={message} article={drill.article} />;
  }
  if (channel === "email") {
    return <EmailCard message={message} />;
  }
  if (channel === "sms") {
    return <SmsCard message={message} />;
  }
  if (channel === "phone") {
    return <CallCard message={message} audio={drill.audio} />;
  }
  return <DmCard message={message} />;
}

function displayName(message: Drill["message"]): string {
  return message.from_name || message.from_handle || "Unknown";
}

function avatarInitial(message: Drill["message"]): string {
  const source = message.from_name || message.from_handle || "?";
  const match = source.match(/[a-zA-Z0-9]/);
  return (match ? match[0] : "?").toUpperCase();
}

function EmailCard({ message }: { message: Drill["message"] }) {
  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--surface)", borderColor: "var(--border)" }}
    >
      {/* Email header */}
      <div
        className="px-4 py-3 border-b"
        style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
          >
            {avatarInitial(message)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-base truncate" style={{ color: "var(--text)" }}>
              {displayName(message)}
            </div>
            {message.from_name && message.from_handle && (
              <div className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                {message.from_handle}
              </div>
            )}
          </div>
        </div>
        {message.subject && (
          <div className="mt-2 font-semibold text-base" style={{ color: "var(--text)" }}>
            {message.subject}
          </div>
        )}
      </div>

      {/* Email body */}
      <div className="px-4 py-4">
        <p
          className="text-base leading-relaxed whitespace-pre-line"
          style={{ color: "var(--text)" }}
        >
          {message.body}
        </p>
      </div>
    </div>
  );
}

function SmsCard({ message }: { message: Drill["message"] }) {
  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--surface)", borderColor: "var(--border)" }}
    >
      {/* SMS header */}
      <div
        className="px-4 py-3 border-b flex items-center gap-3"
        style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}
      >
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
          style={{ background: "#2a2a38", color: "var(--text-muted)" }}
        >
          <Smartphone size={16} strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div>
          <div className="font-semibold text-base" style={{ color: "var(--text)" }}>
            {displayName(message)}
          </div>
          {message.from_name && message.from_handle && (
            <div className="text-xs" style={{ color: "var(--text-muted)" }}>
              {message.from_handle}
            </div>
          )}
        </div>
      </div>

      {/* SMS bubble */}
      <div className="px-4 py-4">
        <div
          className="inline-block max-w-[85%] px-4 py-3 rounded-2xl rounded-tl-sm text-base leading-relaxed"
          style={{ background: "var(--surface-2)", color: "var(--text)" }}
        >
          {message.body}
        </div>
      </div>
    </div>
  );
}

function DmCard({ message }: { message: Drill["message"] }) {
  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--surface)", borderColor: "var(--border)" }}
    >
      {/* DM header */}
      <div
        className="px-4 py-3 border-b flex items-center gap-3"
        style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}
      >
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
          style={{ background: "#1da1f2", color: "#fff" }}
        >
          {avatarInitial(message)}
        </div>
        <div>
          <div className="font-semibold text-base" style={{ color: "var(--text)" }}>
            {displayName(message)}
          </div>
          {message.from_name && message.from_handle && (
            <div className="text-xs" style={{ color: "var(--text-muted)" }}>
              {message.from_handle}
            </div>
          )}
        </div>
        <div
          className="ml-auto text-xs px-2 py-0.5 rounded-full"
          style={{ background: "var(--border)", color: "var(--text-muted)" }}
        >
          DM
        </div>
      </div>

      {/* DM message */}
      <div className="px-4 py-4">
        <p className="text-base leading-relaxed" style={{ color: "var(--text)" }}>
          {message.body}
        </p>
      </div>
    </div>
  );
}
