// Serves the built static app (out/) — the same bundle the Android app ships.
// Usage: node audit/serve.mjs [--port 4600]
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..", "out");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".png": "image/png",
  ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

async function resolveFile(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath.split("?")[0])).replace(/^([\\/])+/, "");
  if (clean.startsWith("..")) return null;
  const base = join(ROOT, clean);
  for (const cand of [base, join(base, "index.html"), base + ".html"]) {
    try { if ((await stat(cand)).isFile()) return cand; } catch { /* next */ }
  }
  return null;
}

export function startServer(port = 4600) {
  const server = http.createServer(async (req, res) => {
    const file = await resolveFile(req.url || "/");
    if (!file) {
      res.writeHead(404, { "Content-Type": TYPES[".html"] });
      res.end(await readFile(join(ROOT, "404.html")).catch(() => "Not found"));
      return;
    }
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(await readFile(file));
  });
  return new Promise((ok) => server.listen(port, () => ok(server)));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf("--port");
  const port = i > 0 ? Number(process.argv[i + 1]) : 4600;
  startServer(port).then(() => console.log(`Serving out/ on http://localhost:${port}`));
}
