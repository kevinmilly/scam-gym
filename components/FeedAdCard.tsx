import { Globe, Heart, MessageCircle, MoreHorizontal, Share2, ThumbsUp } from "lucide-react";
import type { AdAvatarColor, AdBannerStyle, Drill, FeedAd } from "@/lib/types";

type Props = {
  message: Drill["message"];
  ad: FeedAd;
};

// The post imitates a generic social app, not Scam Gym, so it uses its own fixed light palette
// in both themes: it reads as a "screenshot of your phone" sitting on the page. No platform names.
const INK = "#050505";
const MUTED = "#5d6066"; // 6.2:1 on white
const LINE = "#dadde1";
const STRIP = "#f0f2f5";

const AVATAR: Record<AdAvatarColor, string> = {
  navy: "#1f3b6e",
  green: "#2f7a4a",
  red: "#b3261e",
  purple: "#6a3fa0",
  orange: "#b85a12",
  teal: "#1d6f74",
};

// Banner backgrounds are presets so drill data never carries raw colors. Styles are shared by
// scam and legit ads on purpose: the look of the banner must not give the answer away.
const BANNER: Record<AdBannerStyle, { bg: string; ink: string }> = {
  news: { bg: "linear-gradient(135deg,#0b1d3a 0%,#183a6b 60%,#1e5aa8 100%)", ink: "#ffffff" },
  brand: { bg: "linear-gradient(135deg,#e9f4ee 0%,#cfe8da 100%)", ink: "#123524" },
  product: { bg: "linear-gradient(135deg,#7a1414 0%,#c2410c 100%)", ink: "#ffffff" },
  giveaway: { bg: "linear-gradient(135deg,#3b1a6b 0%,#7c3aed 55%,#db2777 100%)", ink: "#ffffff" },
  notice: { bg: "linear-gradient(180deg,#f4f7fb 0%,#e3ebf5 100%)", ink: "#13294b" },
};

function TrendLine() {
  return (
    <svg viewBox="0 0 300 80" className="absolute right-0 bottom-0 w-3/4 opacity-50" aria-hidden="true">
      <polyline points="0,72 40,66 80,68 120,52 160,48 200,30 240,26 300,4" fill="none" stroke="#7ee0a3" strokeWidth="4" />
    </svg>
  );
}

/** A sponsored post as it would appear in a social feed. The Like/Comment/Share row is decoration only. */
export default function FeedAdCard({ message, ad }: Props) {
  const page = message.from_name || message.from_handle || "Sponsored";
  const banner = BANNER[ad.banner.style];

  return (
    <article
      aria-label={`Sponsored post from ${page}`}
      className="rounded-2xl overflow-hidden border shadow-sm"
      style={{ background: "#ffffff", borderColor: LINE, color: INK, colorScheme: "light" }}
    >
      <div className="flex items-center gap-2.5 px-3 pt-3">
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
          style={{ background: AVATAR[ad.avatar_color], color: "#ffffff" }}
          aria-hidden="true"
        >
          {ad.initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-base leading-tight break-words">{page}</div>
          <div className="flex flex-wrap items-center gap-x-1 text-[13px]" style={{ color: MUTED }}>
            <span>Sponsored</span>
            {ad.followers && <span>· {ad.followers}</span>}
            <span aria-hidden="true">·</span>
            <Globe size={12} aria-hidden="true" />
          </div>
        </div>
        <MoreHorizontal size={20} style={{ color: MUTED }} aria-hidden="true" />
      </div>

      <p className="px-3 py-2.5 text-base leading-snug whitespace-pre-line">{message.body}</p>

      <div
        className="relative aspect-[1.91/1] px-4 py-4 flex flex-col justify-end overflow-hidden"
        style={{ background: banner.bg, color: banner.ink }}
      >
        {ad.banner.chart && <TrendLine />}
        <div className="relative text-[11px] font-bold tracking-widest opacity-90">{ad.banner.kicker}</div>
        <div className="relative mt-1 text-lg font-extrabold leading-tight text-balance">{ad.banner.headline}</div>
        {ad.banner.sub && <div className="relative mt-1 text-[13px] opacity-90">{ad.banner.sub}</div>}
      </div>

      <div className="flex items-center gap-3 px-3 py-2.5" style={{ background: STRIP }}>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] uppercase break-all" style={{ color: MUTED }}>
            {ad.link.domain}
          </div>
          <div className="text-[15px] font-semibold leading-tight">{ad.link.title}</div>
        </div>
        {/* Looks like the ad's button but does nothing: it is part of the picture. */}
        <span className="text-[14px] font-semibold px-3 py-2 rounded-md shrink-0" style={{ background: "#e4e6eb" }}>
          {ad.link.cta}
        </span>
      </div>

      <div>
        <div className="flex justify-between px-3 py-2 text-[13px]" style={{ color: MUTED }}>
          <span className="flex items-center gap-1.5">
            <span className="flex" aria-hidden="true">
              <span className="w-[18px] h-[18px] rounded-full flex items-center justify-center" style={{ background: "#2d6fd6" }}>
                <ThumbsUp size={10} color="#ffffff" fill="#ffffff" />
              </span>
              <span className="-ml-1 w-[18px] h-[18px] rounded-full flex items-center justify-center ring-2 ring-white" style={{ background: "#e0405a" }}>
                <Heart size={10} color="#ffffff" fill="#ffffff" />
              </span>
            </span>
            {ad.reactions} <span className="sr-only">reactions</span>
          </span>
          <span>{ad.comments}</span>
        </div>
        <div aria-hidden="true" className="grid grid-cols-3 border-t text-[14px] font-semibold" style={{ borderColor: LINE, color: MUTED }}>
          <span className="flex items-center justify-center gap-1.5 py-2"><ThumbsUp size={16} />Like</span>
          <span className="flex items-center justify-center gap-1.5 py-2"><MessageCircle size={16} />Comment</span>
          <span className="flex items-center justify-center gap-1.5 py-2"><Share2 size={16} />Share</span>
        </div>
      </div>
    </article>
  );
}
