import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Scam IQ Quiz — Scam Gym",
  description: "10 realistic messages. Scam or legit? Test yourself, then compare scores with family.",
  openGraph: {
    title: "Scam IQ Quiz — Can you spot the scams?",
    description: "10 realistic messages, the same for everyone today. See who scores higher.",
    images: [{ url: "/api/og/result?type=quiz", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Scam IQ Quiz",
    description: "Test your scam detection skills — 10 questions, free.",
  },
};

export default function QuizLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
