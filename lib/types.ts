export type Channel = "sms" | "email" | "dm" | "phone";
export type Verdict = "scam" | "legit";
export type DrillType = "standard" | "spot_flag" | "preview" | "thread" | "comparison";
export type CalibrationVerdict =
  | "well-calibrated"
  | "cautious-win"
  | "self-aware-miss"
  | "overconfident-miss";

export type UserContext = "personal" | "small_business" | "job_seeker" | "family_safety";

// Pattern families (string on Drill for future-proofing):
// existing: "delivery_toll" | "bank_fraud_alert" | "account_verification" | "tech_support"
//           | "job_seeker" | "invoice_vendor" | "romance_social" | "qr_code"
// new:      "marketplace" | "oauth_consent" | "crypto_wallet"

export type RedFlag = {
  id: string;
  label: string;
};

export type TrickType =
  | "urgency"
  | "authority_impersonation"
  | "secrecy"
  | "small_dollar_bait"
  | "advance_fee"
  | "credential_harvest"
  | "remote_access"
  | "callback_trap"
  | "lookalike_domain"
  | "trust_then_pivot"
  | "emotional_leverage"
  | "fear_lockout"
  | "qr_redirect"
  | "payment_redirect"
  | "social_proof"
  | "overconfidence_trap";

export type AdAvatarColor = "navy" | "green" | "red" | "purple" | "orange" | "teal";
export type AdBannerStyle = "news" | "brand" | "product" | "giveaway" | "notice";

export type FeedAd = {
  initials: string;
  avatar_color: AdAvatarColor;
  /** Optional follower count shown next to "Sponsored", e.g. "212 followers". */
  followers?: string;
  banner: { kicker: string; headline: string; sub?: string; style: AdBannerStyle; chart?: boolean };
  link: { domain: string; title: string; cta: string };
  reactions: string;
  comments: string;
};

export type ArticleMastheadStyle = "tabloid" | "classic" | "local" | "business";

/** A news-style web page as seen in a phone browser. Article text is message.body (paragraphs split
 *  on blank lines), outlet name is message.from_name. Styles are named presets, never raw colors. */
export type NewsArticle = {
  outlet: string;
  /** Shown in full in the mock address bar (wraps, never truncated): often the main tell. */
  domain: string;
  section?: string;
  headline: string;
  dek?: string;
  byline: string;
  date: string;
  pull_quote?: { text: string; who: string };
  comments?: { name: string; text: string; likes?: string }[];
  /** Drawn as a static picture of a form: nothing can be typed. */
  signup?: { title: string; fields: string[]; cta: string; fine_print?: string };
  masthead_style: ArticleMastheadStyle;
};

export type Drill = {
  id: string;
  channel: Channel;
  pattern_family: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  ground_truth: Verdict;
  context?: UserContext;
  ai_amplified: boolean;
  tricks?: TrickType[];
  drill_type?: DrillType;
  framing?: string;
  // spot_flag format
  spot_flag_options?: { id: string; label: string }[];
  spot_flag_correct_id?: string;
  // thread format
  thread?: { sender: "them" | "you"; body: string }[];
  // comparison format
  paired_drill_id?: string;
  comparison_role?: "scam" | "legit";
  // phone drills with a recorded clip (stock AI voice; business callers only)
  audio?: { src: string; kind: "call" | "outgoing" | "voicemail" };
  // drills with a video clip (stock AI avatar; business senders only). Any mp4 URL.
  // captions: URL of a WebVTT file. poster: URL of a still shown before play.
  video?: { src: string; kind: "video_call" | "ad" | "explainer"; poster?: string; captions?: string };
  // sponsored post in a social feed, drawn in HTML (no image). Post text is message.body,
  // page name is message.from_name. Colors are named presets so drill data never holds hex.
  ad?: FeedAd;
  // news-style web page (often the page a sponsored post opens), drawn in HTML.
  article?: NewsArticle;
  message: {
    from_name: string | null;
    from_handle: string;
    subject: string | null;
    body: string;
  };
  red_flags: RedFlag[];
  green_flags?: RedFlag[];
  correct_red_flag_ids: string[];
  explanation: {
    short: string;
    tells: string[];
    safe_move: string;
    consequence: string;
    behavioral_reinforcement: string;
  };
  tags: string[];
};

export type BehaviorChoice = "ignore" | "verify" | "respond" | "click" | "call";

export type Attempt = {
  id: string;
  drillId: string;
  timestamp: number;
  userVerdict: Verdict;
  confidence: number; // 50 | 60 | 70 | 85 | 95
  selectedRedFlagIds: string[];
  isCorrect: boolean;
  brierScore: number; // 0–1
  redFlagRecall: number; // 0–1
  syncedAt: number | null;
  behaviorChoice?: BehaviorChoice;
  drill_type?: DrillType;
  spot_flag_pick?: string;
  spot_flag_correct?: boolean;
  thread_sus_index?: number;
  comparison_pick_id?: string;
};

export type ContentFlag = {
  id: string;
  drillId: string;
  timestamp: number;
  reason: "answer_wrong" | "question_unclear" | "red_flags_wrong" | "other";
  detail: string | null;
  syncedAt: number | null;
};
