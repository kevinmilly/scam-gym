// Generate drill voice clips with ElevenLabs text-to-speech.
// Usage: node scripts/generate-voice-clips.mjs <spec.json> <outDir> [clipId ...]
// Reads ELEVENLABS_API_KEY from .env.local. Skips clips whose mp3 already exists.
import fs from "node:fs";
import path from "node:path";

const [specPath, outDir, ...only] = process.argv.slice(2);
if (!specPath || !outDir) {
  console.error("Usage: node scripts/generate-voice-clips.mjs <spec.json> <outDir> [clipId ...]");
  process.exit(1);
}

const env = fs.readFileSync(".env.local", "utf8").match(/^ELEVENLABS_API_KEY=(.+)$/m);
if (!env) throw new Error("ELEVENLABS_API_KEY missing from .env.local");
const key = env[1].trim().replace(/^["']|["']$/g, "");

const spec = JSON.parse(fs.readFileSync(specPath, "utf8"));
fs.mkdirSync(outDir, { recursive: true });

for (const clip of spec.clips) {
  if (only.length && !only.includes(clip.id)) continue;
  const out = path.join(outDir, `${clip.id}.mp3`);
  if (fs.existsSync(out)) {
    console.log(`skip  ${clip.id} (exists)`);
    continue;
  }
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${clip.voice}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({
        text: clip.text,
        model_id: clip.model ?? spec.model,
        voice_settings: { use_speaker_boost: true, ...clip.settings },
      }),
    }
  );
  if (!res.ok) {
    console.error(`FAIL  ${clip.id}: ${res.status} ${await res.text()}`);
    process.exitCode = 1;
    continue;
  }
  fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log(`ok    ${clip.id} (${clip.text.length} chars)`);
}
