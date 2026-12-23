import type { Metadata } from "next";

export const metadata: Metadata = { title: "Check-in complete" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
