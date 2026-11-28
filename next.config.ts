import type { NextConfig } from "next";
import { readFileSync } from "fs";

// Single source of truth for the shipped version: the Android versionName/versionCode.
function androidVersion(): string {
  try {
    const gradle = readFileSync("android/app/build.gradle", "utf8");
    const name = gradle.match(/versionName\s+"([^"]+)"/)?.[1];
    const code = gradle.match(/versionCode\s+(\d+)/)?.[1];
    if (name) return code ? `${name} (${code})` : name;
  } catch { /* fall through */ }
  return process.env.npm_package_version ?? "unknown";
}

const isMobile = process.env.BUILD_TARGET === "mobile";

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_APP_VERSION: androidVersion() },
  ...(isMobile && {
    output: "export",
    images: { unoptimized: true },
    trailingSlash: true,
  }),
};

export default nextConfig;
