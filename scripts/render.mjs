// Renders what YouTube gets for one film: the 16:9 film, the vertical Short (the film's `shorts` scenes), the
// thumbnail, captions for both (.srt from the narration and its timing) and upload.json with the exact title,
// description and tags. Output: out/<slug>/. Usage: node scripts/render.mjs <slug> [--only landscape|vertical|thumb]
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { splitPhrases } from "../src/phrases.ts";

const slug = process.argv[2];
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
if (!slug) throw new Error("usage: node scripts/render.mjs <slug>");
const root = path.resolve(import.meta.dirname, "..");
const film = JSON.parse(fs.readFileSync(path.join(root, "films", `${slug}.json`), "utf8"));
const voicePath = path.join(root, "public", "films", slug, "voice.json");
if (!fs.existsSync(voicePath)) throw new Error(`no narration yet: node scripts/voice.mjs ${slug}`);
const voice = JSON.parse(fs.readFileSync(voicePath, "utf8"));
if (voice.scenes.length !== film.scenes.length || voice.scenes.some((v, i) => v.text !== film.scenes[i].narration)) {
  throw new Error(`narration is out of date with films/${slug}.json: node scripts/voice.mjs ${slug}`);
}
const out = path.join(root, "out", slug);
fs.mkdirSync(out, { recursive: true });

// The same timing as Film.tsx (FPS, LEAD, TAIL; splitPhrases is shared), so captions land on the frames the film shows them.
const FPS = 30, LEAD = 0.25, TAIL = 0.55;
const stamp = (t) => {
  const ms = Math.max(0, Math.round(t * 1000));
  const h = String(Math.floor(ms / 3600000)).padStart(2, "0");
  const m = String(Math.floor(ms / 60000) % 60).padStart(2, "0");
  const s = String(Math.floor(ms / 1000) % 60).padStart(2, "0");
  return `${h}:${m}:${s},${String(ms % 1000).padStart(3, "0")}`;
};
const srt = (f, v) => {
  let start = 0, n = 0;
  const lines = [];
  f.scenes.forEach((scene, i) => {
    const sec = v.scenes[i].seconds;
    const chunks = splitPhrases(scene.narration);
    const total = chunks.reduce((s, c) => s + c.length, 0);
    let acc = 0;
    for (const c of chunks) {
      const a = start + LEAD + (acc / total) * sec;
      acc += c.length;
      const b = start + LEAD + (acc / total) * sec;
      lines.push(`${++n}\n${stamp(a)} --> ${stamp(b)}\n${c}\n`);
    }
    start += Math.ceil((LEAD + sec + TAIL) * FPS) / FPS;
  });
  return lines.join("\n");
};

const shortFilm = { ...film, scenes: film.shorts.map((i) => film.scenes[i]) };
const shortVoice = { ...voice, scenes: film.shorts.map((i) => voice.scenes[i]) };

// The fonts come from Google at every render: a Mac full of other companies' work took over the default 30 s (22 Dec 2026).
const WAIT = 180_000;
const serveUrl = await bundle({ entryPoint: path.join(root, "src", "index.ts"), publicDir: path.join(root, "public") });
const jobs = [
  { id: "Landscape", file: `${slug}.mp4`, props: { film, voice }, srt: `${slug}.srt`, key: "landscape" },
  { id: "Vertical", file: `${slug}-short.mp4`, props: { film: shortFilm, voice: shortVoice }, srt: `${slug}-short.srt`, key: "vertical" },
];
for (const job of jobs) {
  if (only && only !== job.key) continue;
  const composition = await selectComposition({ timeoutInMilliseconds: WAIT, serveUrl, id: job.id, inputProps: job.props });
  const t0 = Date.now();
  await renderMedia({ timeoutInMilliseconds: WAIT, composition, serveUrl, codec: "h264", crf: 18, outputLocation: path.join(out, job.file), inputProps: job.props, audioBitrate: "192k" });
  fs.writeFileSync(path.join(out, job.srt), srt(job.props.film, job.props.voice));
  console.log(`${job.file}: ${(composition.durationInFrames / FPS).toFixed(1)} s, rendered in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
if (!only || only === "thumb") {
  const still = await selectComposition({ timeoutInMilliseconds: WAIT, serveUrl, id: "Thumb", inputProps: { film, voice } });
  await renderStill({ timeoutInMilliseconds: WAIT, composition: still, serveUrl, output: path.join(out, `${slug}-thumb.png`), inputProps: { film, voice } });
  console.log(`${slug}-thumb.png`);
}
// YouTube chapters: every chapter at least 10 seconds (a shorter scene joins the one before), the first at 0:00.
const chapters = (() => {
  let t = 0;
  const marks = [];
  film.scenes.forEach((scene, i) => {
    if (!marks.length || t - marks[marks.length - 1].t >= 10) marks.push({ t, title: scene.chapter });
    t += Math.ceil((LEAD + voice.scenes[i].seconds + TAIL) * FPS) / FPS;
  });
  if (marks.length > 1 && t - marks[marks.length - 1].t < 10) marks.pop();
  const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
  return marks.length >= 3 ? marks.map((m) => `${mmss(m.t)} ${m.title}`).join("\n") : "";
})();
const describe = (medium) =>
  film.youtube.description
    .replace("{chapters}", medium === "video" ? chapters : "")
    .replaceAll("{link}", `https://peptidecompare.co/${film.short}`)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
fs.writeFileSync(
  path.join(out, "upload.json"),
  JSON.stringify(
    {
      slug,
      page: `https://peptidecompare.co${film.page}`,
      readOn: film.readOn,
      landscape: { file: `${slug}.mp4`, captions: `${slug}.srt`, thumbnail: `${slug}-thumb.png`, title: film.youtube.title, description: describe("video"), tags: film.youtube.tags },
      short: { file: `${slug}-short.mp4`, captions: `${slug}-short.srt`, title: film.youtube.shortsTitle, description: describe("short"), tags: film.youtube.tags },
      audience: "Not made for kids",
      category: "Education",
      visibility: "Public",
    },
    null,
    2,
  ) + "\n",
);
console.log(`out/${slug}/upload.json`);
