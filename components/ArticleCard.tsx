import { Lock, MessageSquare, RotateCw, ThumbsUp } from "lucide-react";
import type { ArticleMastheadStyle, Drill, NewsArticle } from "@/lib/types";

type Props = {
  message: Drill["message"];
  article: NewsArticle;
};

// Like FeedAdCard, the page imitates a generic news site in a phone browser, not Scam Gym, so it keeps
// its own fixed light palette in both themes and reads as a "screenshot". All outlets are fictional.
const INK = "#16181d";
const MUTED = "#555a63"; // 6.9:1 on white
const LINE = "#dcdfe4";
const CHROME = "#eef0f3";

// Masthead looks are presets shared by scam and legit pages on purpose: the style of the
// masthead must not give the answer away. Plain system fonts only, nothing that copies a real paper.
const MASTHEAD: Record<
  ArticleMastheadStyle,
  { bg: string; ink: string; accent: string; font: string; align: "left" | "center"; rule?: string; upper?: boolean }
> = {
  tabloid: { bg: "#a4161a", ink: "#ffffff", accent: "#a4161a", font: "font-sans font-black italic", align: "left", upper: true },
  classic: { bg: "#ffffff", ink: "#111111", accent: "#8a1c1c", font: "font-serif font-bold", align: "center", rule: "#111111" },
  local: { bg: "#12355b", ink: "#ffffff", accent: "#12355b", font: "font-serif font-bold", align: "left" },
  business: { bg: "#0f3d33", ink: "#ffffff", accent: "#0f3d33", font: "font-sans font-extrabold tracking-tight", align: "left" },
};

function paragraphs(body: string): string[] {
  return body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** A news page in a phone browser. Address bar, comment buttons and the sign-up form are pictures only. */
export default function ArticleCard({ message, article }: Props) {
  const outlet = message.from_name || article.outlet;
  const mast = MASTHEAD[article.masthead_style];

  return (
    <article
      aria-label={`News page from ${outlet}`}
      className="rounded-2xl overflow-hidden border shadow-sm min-w-0"
      style={{ background: "#ffffff", borderColor: LINE, color: INK, colorScheme: "light" }}
    >
      {/* Browser address bar. The domain is real page content: read it out and never cut it off. */}
      <div className="px-2.5 py-2 border-b" style={{ background: CHROME, borderColor: LINE }}>
        <div className="flex items-start gap-2 rounded-full px-3 py-1.5" style={{ background: "#ffffff" }}>
          <Lock size={14} className="mt-[3px] shrink-0" style={{ color: MUTED }} aria-hidden="true" />
          <div className="min-w-0 flex-1 text-[14px] leading-snug break-all">
            <span className="sr-only">Web address: </span>
            {article.domain}
          </div>
          <RotateCw size={14} className="mt-[3px] shrink-0" style={{ color: MUTED }} aria-hidden="true" />
        </div>
      </div>

      {/* Masthead */}
      <div
        className="px-4 py-3"
        style={{
          background: mast.bg,
          color: mast.ink,
          textAlign: mast.align,
          borderBottom: mast.rule ? `3px double ${mast.rule}` : undefined,
        }}
      >
        <div className={`text-2xl leading-tight break-words ${mast.font} ${mast.upper ? "uppercase" : ""}`}>
          {article.outlet}
        </div>
      </div>

      <div className="px-4 pt-4 pb-5">
        {article.section && (
          <div className="text-[12px] font-bold uppercase tracking-wider" style={{ color: mast.accent }}>
            {article.section}
          </div>
        )}
        <h2 className="mt-1 text-[22px] font-serif font-bold leading-tight text-balance break-words">{article.headline}</h2>
        {article.dek && (
          <p className="mt-2 text-[16px] leading-snug" style={{ color: MUTED }}>
            {article.dek}
          </p>
        )}
        <div className="mt-3 pb-3 border-b text-[13px]" style={{ color: MUTED, borderColor: LINE }}>
          <span className="font-semibold" style={{ color: INK }}>{article.byline}</span>
          <span aria-hidden="true"> · </span>
          <span className="sr-only">, </span>
          {article.date}
        </div>

        <div className="mt-3 space-y-3 text-[16px] leading-relaxed font-serif break-words">
          {paragraphs(message.body).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>

        {article.pull_quote && (
          <blockquote className="mt-4 pl-3 border-l-4" style={{ borderColor: mast.accent }}>
            <p className="text-[18px] font-serif italic leading-snug">“{article.pull_quote.text}”</p>
            <footer className="mt-1 text-[13px]" style={{ color: MUTED }}>— {article.pull_quote.who}</footer>
          </blockquote>
        )}

        {article.signup && (
          <section
            aria-label="Sign-up form shown on the page (picture only)"
            className="mt-5 rounded-xl border-2 p-4"
            style={{ borderColor: "#c9ced6", background: "#f7f8fa" }}
          >
            <h3 className="text-[17px] font-bold leading-snug">{article.signup.title}</h3>
            <ul className="mt-3 space-y-2">
              {article.signup.fields.map((f) => (
                <li
                  key={f}
                  className="rounded-md border px-3 py-2.5 text-[15px] break-words"
                  style={{ borderColor: "#b7bdc7", background: "#ffffff", color: MUTED }}
                >
                  {f}
                </li>
              ))}
            </ul>
            {/* Looks like the page's button but does nothing: it is part of the picture. */}
            <div
              className="mt-3 rounded-md px-3 py-3 text-center text-[16px] font-bold"
              style={{ background: "#1f7a3a", color: "#ffffff" }}
            >
              {article.signup.cta}
            </div>
            {article.signup.fine_print && (
              <p className="mt-2 text-[12px] leading-snug" style={{ color: MUTED }}>
                {article.signup.fine_print}
              </p>
            )}
          </section>
        )}

        {article.comments && article.comments.length > 0 && (
          <section aria-label="Reader comments" className="mt-5 pt-3 border-t" style={{ borderColor: LINE }}>
            <h3 className="flex items-center gap-1.5 text-[15px] font-bold">
              <MessageSquare size={16} aria-hidden="true" />
              Comments
            </h3>
            <ul className="mt-2 space-y-3">
              {article.comments.map((c, i) => (
                <li key={i} className="text-[15px] leading-snug">
                  <div className="font-semibold break-words">{c.name}</div>
                  <p className="break-words">{c.text}</p>
                  {c.likes && (
                    <div className="mt-0.5 flex items-center gap-1 text-[13px]" style={{ color: MUTED }}>
                      <ThumbsUp size={12} aria-hidden="true" />
                      {c.likes} <span className="sr-only">likes</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}
