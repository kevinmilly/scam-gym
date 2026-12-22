import type { Metadata } from "next";

export const metadata: Metadata = { title: "Get help now" };

export default function HelpLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
