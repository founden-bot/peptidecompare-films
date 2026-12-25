// Proof frames: one still from the middle-end of each scene, in both formats, to look at before a full render.
// Usage: node scripts/stills.mjs <slug>  -> out/<slug>/proof-<format>-<scene>.png
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
const slug = process.argv[2];
const root = path.resolve(import.meta.dirname, "..");
const film = JSON.parse(fs.readFileSync(path.join(root, "films", `${slug}.json`), "utf8"));
const voice = JSON.parse(fs.readFileSync(path.join(root, "public", "films", slug, "voice.json"), "utf8"));
const out = path.join(root, "out", slug);
fs.mkdirSync(out, { recursive: true });
const FPS = 30, LEAD = 0.25, TAIL = 0.55;
// The fonts come from Google at every render: a Mac full of other companies' work took over the default 30 s (22 Dec 2026).
const WAIT = 180_000;
const serveUrl = await bundle({ entryPoint: path.join(root, "src", "index.ts"), publicDir: path.join(root, "public") });
for (const id of ["Landscape", "Vertical"]) {
  const props = { film, voice };
  const composition = await selectComposition({ timeoutInMilliseconds: WAIT, serveUrl, id, inputProps: props });
  let start = 0;
  for (const [i] of film.scenes.entries()) {
    const frames = Math.ceil((LEAD + voice.scenes[i].seconds + TAIL) * FPS);
    const frame = start + Math.round(frames * 0.6);
    await renderStill({ timeoutInMilliseconds: WAIT, composition, serveUrl, frame, output: path.join(out, `proof-${id.toLowerCase()}-${i}.png`), inputProps: props, imageFormat: "png" });
    start += frames;
  }
}
console.log("proofs in", out);
