import type { Metadata } from "next";

export const metadata: Metadata = { title: "10-round session" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
