import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, type CalculateMetadataFunction } from "remotion";
import { loadFont as loadGeist } from "@remotion/google-fonts/Geist";
import { loadFont as loadGeistMono } from "@remotion/google-fonts/GeistMono";
import type { Art, Bar, FilmProps, Row, Scene, Side, Tone } from "./types";
import { splitPhrases } from "./phrases";

const sans = loadGeist("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] }).fontFamily;
const mono = loadGeistMono("normal", { weights: ["500", "600"], subsets: ["latin"] }).fontFamily;

/** The site's own palette (site-config.ts brand): a pure grey canvas and one near-black ink, no hue. */
const C = { canvas: "#FAFAFA", card: "#FFFFFF", ink: "#141416", muted: "#52525B", line: "#E4E4E7", soft: "#F0F0F1", grey: "#A1A1AA", paper: "#FAFAFA", dim: "#A1A1AA" };
const TONE: Record<Tone, string> = { main: C.ink, plain: C.grey };

export const FPS = 30;
const LEAD = 0.25; // seconds of picture before the voice starts in each scene
const TAIL = 0.55; // seconds after it ends

/** How long a scene runs: its narration, or a reading pace when the film has no voice yet. */
export const sceneSeconds = (scene: Scene, voiced?: number) => LEAD + (voiced ?? Math.max(3, scene.narration.length / 15)) + TAIL;

export const calculateFilmMetadata: CalculateMetadataFunction<FilmProps> = ({ props }) => ({
  durationInFrames: props.film.scenes.reduce((s, sc, i) => s + Math.ceil(sceneSeconds(sc, props.voice?.scenes[i]?.seconds) * FPS), 0),
});

/** One unit = one pixel on a 1080-pixel short side, so the same scene reads the same in 16:9 and 9:16. */
const useLayout = () => {
  const { width, height } = useVideoConfig();
  const vertical = height > width;
  const u = Math.min(width, height) / 1080;
  return { width, height, vertical, u, pad: (vertical ? 64 : 120) * u };
};

const rise = (frame: number, fps: number, delay = 0) => spring({ frame: frame - delay, fps, config: { damping: 200, stiffness: 120, mass: 0.8 } });
const isDark = (s: Scene) => s.kind === "title" || s.kind === "outro";

/** Words drawn as large as the space allows: a short figure fills it, a phrase steps down. */
const fit = (text: string, sizes: [max: number, size: number][], least: number) => sizes.find(([max]) => text.length <= max)?.[1] ?? least;

/** The mark: the icon's two halves without their tile, so it sits on either ground. */
const Mark: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    <g fill={color} stroke={color} strokeWidth={3} strokeLinejoin="round">
      <polygon points="29.75,18.50 29.75,54.50 14.16,45.50 14.16,27.50" />
      <polygon points="34.25,9.50 49.84,18.50 49.84,36.50 34.25,45.50" />
    </g>
  </svg>
);

/** Words as people read them: "BPC-157", an address or a date never breaks across two lines. */
const WHOLE = /([A-Z]{2,}[a-z]?-[A-Za-z0-9]+|PeptideCompare\.co\S*|(?:December|Dec) \d+)/g;
const T: React.FC<{ children: string }> = ({ children }) => <>{children.split(WHOLE).map((x, i) => (i % 2 ? <span key={i} style={{ whiteSpace: "nowrap" }}>{x}</span> : x))}</>;

const WIDE = 166 / 360; // a drawn vessel's width against its height
/** A vial or a nasal spray, drawn: what the film is about, readable at thumbnail size. */
const Vessel: React.FC<{ art: Art; height: number }> = ({ art, height }) => {
  const vial = art.kind === "vial";
  const [x, y, w, h] = vial ? [22, 92, 156, 258] : [32, 136, 136, 214];
  const labelTop = vial ? 176 : 196;
  const size = Math.min(vial ? 46 : 40, (w - 14) / (0.64 * art.label.length));
  return (
    <svg width={height * WIDE} height={height} viewBox="17 0 166 360">
      {vial ? (
        <g><rect x={58} y={8} width={84} height={42} rx={9} fill={C.paper} /><rect x={66} y={46} width={68} height={30} rx={4} fill="#A1A1AA" /><rect x={74} y={72} width={52} height={26} fill="#3F3F46" /></g>
      ) : (
        <g><rect x={86} y={6} width={28} height={84} rx={14} fill={C.paper} /><rect x={48} y={82} width={104} height={24} rx={9} fill="#A1A1AA" /><rect x={68} y={102} width={64} height={38} fill="#3F3F46" /></g>
      )}
      <rect x={x} y={y} width={w} height={h} rx={28} fill="#2A2A2E" stroke="#71717A" strokeWidth={5} />
      <path d={`M ${x + 6} ${labelTop - 26} H ${x + w - 6} V ${y + h - 28} Q ${x + w - 6} ${y + h - 6} ${x + w - 28} ${y + h - 6} H ${x + 28} Q ${x + 6} ${y + h - 6} ${x + 6} ${y + h - 28} Z`} fill="#4B4B52" />
      <rect x={x - 2.5} y={labelTop} width={w + 5} height={104} fill={C.paper} />
      <text x={100} y={labelTop + 52} textAnchor="middle" dominantBaseline="central" fontFamily={sans} fontWeight={700} fontSize={size} letterSpacing={-size * 0.03} fill={C.ink}>{art.label}</text>
      <rect x={x + 14} y={y + 20} width={9} height={50} rx={4.5} fill="#FFFFFF" opacity={0.35} />
    </svg>
  );
};
const Vessels: React.FC<{ art: Art[]; height: number }> = ({ art, height }) => (
  <div style={{ display: "flex", alignItems: "flex-end", gap: height * 0.09 }}>{art.map((a, i) => <Vessel key={i} art={a} height={height} />)}</div>
);

const Chrome: React.FC<{ stamp: string; dark: boolean }> = ({ stamp, dark }) => {
  const { u, pad, vertical } = useLayout();
  return (
    <div style={{ position: "absolute", top: (vertical ? 90 : 52) * u, left: pad, right: pad, display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: sans, color: dark ? C.dim : C.muted, fontSize: 26 * u }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 * u }}>
        <Mark size={54 * u} color={dark ? C.paper : C.ink} />
        <span style={{ fontWeight: 600, fontSize: 34 * u, color: dark ? C.paper : C.ink, letterSpacing: -0.6 * u }}>PeptideCompare.co</span>
      </div>
      {!vertical && <span>{stamp}</span>}
    </div>
  );
};

/** The narration on screen, a phrase at a time, for the many who watch with the sound off. */
const Captions: React.FC<{ text: string; seconds: number; dark: boolean }> = ({ text, seconds, dark }) => {
  const frame = useCurrentFrame();
  const { u, vertical, pad } = useLayout();
  const chunks = React.useMemo(() => splitPhrases(text), [text]);
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const t = frame / FPS - LEAD;
  let acc = 0;
  let current = "";
  for (const c of chunks) {
    const end = ((acc + c.length) / total) * seconds;
    if (t < end || c === chunks[chunks.length - 1]) {
      current = t >= 0 ? c : "";
      break;
    }
    acc += c.length;
  }
  if (!current) return null;
  return (
    <div style={{ position: "absolute", left: pad, right: pad, bottom: (vertical ? 330 : 50) * u, display: "flex", justifyContent: "center" }}>
      <div style={{ background: dark ? "rgba(250,250,250,0.94)" : "rgba(20,20,22,0.92)", color: dark ? C.ink : "#FFFFFF", fontFamily: sans, fontWeight: 500, fontSize: (vertical ? 42 : 36) * u, lineHeight: 1.3, padding: `${11 * u}px ${24 * u}px`, borderRadius: 14 * u, textAlign: "center", textWrap: "balance", maxWidth: vertical ? "100%" : "80%" }}>
        <T>{current}</T>
      </div>
    </div>
  );
};

/** The room a light scene draws in: under the name, above the captions. */
const Body: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { u, vertical, pad } = useLayout();
  return (
    <AbsoluteFill style={{ padding: pad, paddingTop: (vertical ? 240 : 165) * u, paddingBottom: (vertical ? 480 : 150) * u, justifyContent: "center" }}>{children}</AbsoluteFill>
  );
};

const Heading: React.FC<{ text: string; caption?: string }> = ({ text, caption }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical } = useLayout();
  const p = rise(frame, fps);
  return (
    <div style={{ opacity: p, transform: `translateY(${(1 - p) * 24 * u}px)`, fontFamily: sans }}>
      <div style={{ fontWeight: 700, fontSize: (vertical ? 70 : 66) * u, lineHeight: 1.08, color: C.ink, letterSpacing: -2 * u, textWrap: "balance" }}><T>{text}</T></div>
      {caption && <div style={{ fontSize: (vertical ? 34 : 30) * u, color: C.muted, marginTop: 14 * u, lineHeight: 1.35, textWrap: "balance" }}><T>{caption}</T></div>}
    </div>
  );
};

const TitleScene: React.FC<{ s: Extract<Scene, { kind: "title" }>; art: Art[] }> = ({ s, art }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical, pad } = useLayout();
  // The first frame already shows the question: the picture people see before the film moves.
  const p = 0.35 + 0.65 * rise(frame, fps);
  const drawn = 0.5 + 0.5 * rise(frame, fps, 4);
  const rule = interpolate(frame, [6, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const size = vertical ? fit(s.title, [[26, 122], [38, 112]], 100) : fit(s.title, [[24, 132], [36, 114]], 100);
  const words = (
    <div style={{ opacity: p, transform: `translateY(${(1 - p) * 30 * u}px)`, flex: vertical ? "none" : 1, minWidth: 0 }}>
      <div style={{ fontWeight: 500, color: C.dim, fontSize: (vertical ? 40 : 38) * u }}><T>{s.kicker}</T></div>
      <div style={{ fontWeight: 700, color: C.paper, fontSize: size * u, lineHeight: 1.0, letterSpacing: -size * 0.04 * u, marginTop: 22 * u, textWrap: "balance" }}><T>{s.title}</T></div>
      <div style={{ height: 7 * u, width: `${rule * (vertical ? 60 : 44)}%`, background: C.paper, borderRadius: 4 * u, marginTop: 40 * u }} />
      <div style={{ color: "#D4D4D8", fontSize: (vertical ? 44 : 40) * u, marginTop: 32 * u, lineHeight: 1.35, textWrap: "balance" }}><T>{s.sub}</T></div>
    </div>
  );
  const picture = <div style={{ flex: "none", opacity: drawn, transform: `translateY(${(1 - drawn) * 60 * u}px)` }}><Vessels art={art} height={(vertical ? 480 : [620, 560, 440][art.length - 1]) * u} /></div>;
  return vertical ? (
    <AbsoluteFill style={{ background: C.ink, padding: pad, paddingTop: 210 * u, paddingBottom: 520 * u, flexDirection: "column", justifyContent: "center", gap: 70 * u, fontFamily: sans }}>{picture}{words}</AbsoluteFill>
  ) : (
    <AbsoluteFill style={{ background: C.ink, padding: pad, paddingTop: 130 * u, paddingBottom: 130 * u, flexDirection: "row", alignItems: "center", gap: 70 * u, fontFamily: sans }}>{words}{picture}</AbsoluteFill>
  );
};

const BarRow: React.FC<{ bar: Bar; max: number; index: number }> = ({ bar, max, index }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical } = useLayout();
  const p = rise(frame, fps, 10 + index * 7);
  const label = (
    <div style={{ minWidth: 0, fontFamily: sans }}>
      <div style={{ fontWeight: 600, fontSize: (vertical ? 48 : 38) * u, color: C.ink, lineHeight: 1.15 }}><T>{bar.label}</T></div>
      {bar.note && <div style={{ fontSize: (vertical ? 36 : 27) * u, color: C.muted, marginTop: 4 * u }}><T>{bar.note}</T></div>}
    </div>
  );
  const track = (
    <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 18 * u }}>
      <div style={{ flex: 1, height: (vertical ? 44 : 38) * u, background: C.soft, borderRadius: 999, overflow: "hidden" }}>
        <div style={{ width: `${Math.max(0.012, bar.value / max) * p * 100}%`, height: "100%", background: TONE[bar.tone], borderRadius: 999 }} />
      </div>
      <div style={{ fontFamily: mono, fontWeight: 600, fontSize: (vertical ? 54 : 46) * u, color: bar.tone === "main" ? C.ink : C.muted, minWidth: 170 * u, textAlign: "right", opacity: interpolate(p, [0.3, 1], [0, 1], { extrapolateLeft: "clamp" }) }}>{bar.display}</div>
    </div>
  );
  const appear = interpolate(p, [0, 0.4], [0, 1], { extrapolateRight: "clamp" });
  return vertical ? (
    <div style={{ opacity: appear, display: "flex", flexDirection: "column", gap: 14 * u }}>{label}{track}</div>
  ) : (
    <div style={{ opacity: appear, display: "flex", alignItems: "center", gap: 36 * u }}><div style={{ width: 620 * u }}>{label}</div>{track}</div>
  );
};

const BarsScene: React.FC<{ s: Extract<Scene, { kind: "bars" }> }> = ({ s }) => {
  const { u, vertical } = useLayout();
  const max = Math.max(...s.bars.map((b) => b.value)) * 1.04;
  return (
    <Body>
      <Heading text={s.heading} caption={s.caption} />
      <div style={{ marginTop: (vertical ? 60 : 52) * u, display: "flex", flexDirection: "column", gap: (vertical ? 54 : 30) * u }}>
        {s.bars.map((b, i) => <BarRow key={b.label + i} bar={b} max={max} index={i} />)}
      </div>
      <div style={{ fontFamily: sans, fontSize: (vertical ? 34 : 27) * u, lineHeight: 1.35, color: C.muted, marginTop: (vertical ? 48 : 34) * u }}><T>{s.unit}</T></div>
    </Body>
  );
};

const StatScene: React.FC<{ s: Extract<Scene, { kind: "stat" }> }> = ({ s }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical } = useLayout();
  const p = rise(frame, fps, 8);
  const size = fit(s.value, [[6, vertical ? 230 : 250], [10, vertical ? 190 : 220]], vertical ? 140 : 170);
  return (
    <Body>
      <Heading text={s.heading} />
      <div style={{ opacity: p, transform: `translateY(${(1 - p) * 24 * u}px)`, marginTop: (vertical ? 70 : 46) * u, fontFamily: sans }}>
        <div style={{ fontWeight: 700, letterSpacing: -7 * u, fontSize: size * u, color: C.ink, lineHeight: 1 }}>{s.value}</div>
        <div style={{ fontSize: (vertical ? 46 : 42) * u, color: C.ink, marginTop: 26 * u, lineHeight: 1.3, maxWidth: vertical ? "100%" : "88%" }}><T>{s.label}</T></div>
        {s.range && <div style={{ fontSize: (vertical ? 36 : 33) * u, color: C.muted, marginTop: 22 * u, lineHeight: 1.35, maxWidth: vertical ? "100%" : "88%" }}><T>{s.range}</T></div>}
      </div>
    </Body>
  );
};

const VersusScene: React.FC<{ s: Extract<Scene, { kind: "versus" }> }> = ({ s }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical } = useLayout();
  const longest = s.left.value.length > s.right.value.length ? s.left.value : s.right.value;
  const size = fit(longest, [[6, vertical ? 150 : 160], [9, vertical ? 128 : 122], [13, vertical ? 104 : 96]], vertical ? 84 : 78);
  const side = (x: Side, delay: number) => {
    const p = rise(frame, fps, delay);
    const dark = x.tone === "main";
    return (
      <div style={{ flex: 1, fontFamily: sans, opacity: p, transform: `translateY(${(1 - p) * 30 * u}px)`, background: dark ? C.ink : C.card, border: `${2 * u}px solid ${dark ? C.ink : C.line}`, borderRadius: 30 * u, padding: `${(vertical ? 42 : 48) * u}px` }}>
        <div style={{ fontWeight: 700, letterSpacing: -4 * u, fontSize: size * u, color: dark ? C.paper : C.ink, lineHeight: 1.02 }}>{x.value}</div>
        <div style={{ fontWeight: 600, fontSize: (vertical ? 41 : 38) * u, color: dark ? C.paper : C.ink, marginTop: 24 * u, lineHeight: 1.25 }}><T>{x.label}</T></div>
        {x.note && <div style={{ fontSize: (vertical ? 32 : 30) * u, color: dark ? "#D4D4D8" : C.muted, marginTop: 14 * u, lineHeight: 1.35 }}><T>{x.note}</T></div>}
      </div>
    );
  };
  return (
    <Body>
      <Heading text={s.heading} />
      <div style={{ display: "flex", flexDirection: vertical ? "column" : "row", gap: (vertical ? 32 : 44) * u, marginTop: 56 * u, alignItems: "stretch" }}>
        {side(s.left, 8)}
        {side(s.right, 20)}
      </div>
    </Body>
  );
};

const ListScene: React.FC<{ s: Extract<Scene, { kind: "list" }> }> = ({ s }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical } = useLayout();
  const tight = s.rows.length > 5;
  const roomy = vertical && s.rows.length < 5; // a short list on a tall frame speaks louder
  const wide = Math.max(...s.rows.map((r) => r.mark.length)) > 2;
  const row = (r: Row, i: number) => {
    const p = rise(frame, fps, 8 + i * 8);
    return (
      <div key={r.label} style={{ opacity: p, transform: `translateY(${(1 - p) * 18 * u}px)`, display: "flex", alignItems: vertical ? "flex-start" : "center", gap: 30 * u, borderTop: `${2 * u}px solid ${C.line}`, padding: `${(tight ? 15 : roomy ? 34 : 22) * u}px 0` }}>
        <span style={{ flex: "none", minWidth: (wide ? 190 : 62) * u, textAlign: "center", fontFamily: wide ? sans : mono, fontWeight: 600, fontSize: (wide ? 28 : 34) * u, lineHeight: `${62 * u}px`, borderRadius: 999, background: r.off ? C.soft : C.ink, color: r.off ? C.muted : C.paper, boxSizing: "border-box", padding: wide ? `0 ${20 * u}px` : 0 }}>{r.mark}</span>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: vertical ? "column" : "row", alignItems: vertical ? "flex-start" : "baseline", gap: (vertical ? 6 : 30) * u, fontFamily: sans }}>
          <span style={{ fontWeight: 600, fontSize: (roomy ? 52 : vertical ? 44 : 42) * u, lineHeight: 1.2, color: r.off ? C.muted : C.ink, flex: vertical || !r.note ? "none" : `0 0 ${560 * u}px` }}><T>{r.label}</T></span>
          {r.note && <span style={{ fontSize: (roomy ? 40 : vertical ? 34 : 33) * u, color: C.muted, lineHeight: 1.3 }}><T>{r.note}</T></span>}
        </div>
      </div>
    );
  };
  return (
    <Body>
      <Heading text={s.heading} caption={s.caption} />
      <div style={{ marginTop: (vertical ? 44 : 36) * u, borderBottom: `${2 * u}px solid ${C.line}` }}>{s.rows.map(row)}</div>
    </Body>
  );
};

/** The spreadsheet's own sheet, its real columns. On a phone the columns stand under each other, one line of the sheet at a time. */
const SheetScene: React.FC<{ s: Extract<Scene, { kind: "sheet" }> }> = ({ s }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical } = useLayout();
  const p = rise(frame, fps, 6);
  const typed = (i: number) => interpolate(frame, [16 + i * 6, 24 + i * 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cell = (text: string, col: number, order: number) => (
    <span style={{ opacity: typed(order), fontWeight: s.counted.includes(col) ? 700 : 500 }}>{text}</span>
  );
  return (
    <Body>
      <Heading text={s.heading} caption={s.caption} />
      <div style={{ opacity: p, marginTop: 44 * u, background: C.card, border: `${2 * u}px solid ${C.line}`, borderRadius: 22 * u, overflow: "hidden", fontFamily: sans }}>
        {vertical ? (
          s.columns.map((c, col) => (
            <div key={c} style={{ display: "flex", justifyContent: "space-between", gap: 20 * u, padding: `${20 * u}px ${30 * u}px`, borderTop: col ? `${2 * u}px solid ${C.line}` : "none", background: s.counted.includes(col) ? C.soft : C.card, fontSize: 38 * u, color: C.ink }}>
              <span style={{ color: C.muted }}>{c}</span>
              {cell(s.cells[0][col], col, col)}
            </div>
          ))
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 32 * u, color: C.ink }}>
            <thead>
              <tr>{s.columns.map((c, col) => <th key={c} style={{ textAlign: "left", verticalAlign: "bottom", fontWeight: 600, fontSize: 26 * u, lineHeight: 1.2, color: s.counted.includes(col) ? C.ink : C.muted, background: s.counted.includes(col) ? "#E4E4E7" : C.soft, padding: `${18 * u}px ${20 * u}px` }}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {s.cells.map((line, r) => (
                <tr key={r}>{line.map((t, col) => <td key={col} style={{ padding: `${20 * u}px ${20 * u}px`, borderTop: `${2 * u}px solid ${C.line}`, background: s.counted.includes(col) ? C.soft : C.card, whiteSpace: "nowrap" }}>{cell(t, col, r * 3 + col)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        )}
        <div style={{ borderTop: `${2 * u}px solid ${C.line}`, padding: `${12 * u}px ${24 * u}px`, fontSize: 26 * u, fontWeight: 600, color: C.ink }}>{s.tab}</div>
      </div>
    </Body>
  );
};

const OutroScene: React.FC<{ s: Extract<Scene, { kind: "outro" }> }> = ({ s }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical, pad } = useLayout();
  const p = rise(frame, fps, 2);
  return (
    <AbsoluteFill style={{ background: C.ink, padding: pad, justifyContent: "center", fontFamily: sans }}>
      <div style={{ opacity: p, transform: `translateY(${(1 - p) * 24 * u}px)` }}>
        <div style={{ fontWeight: 600, fontSize: (vertical ? 60 : 58) * u, color: C.paper, lineHeight: 1.15, letterSpacing: -1.5 * u, textWrap: "balance" }}><T>{s.line}</T></div>
        <div style={{ display: "inline-block", fontWeight: 700, fontSize: (vertical ? Math.min(68, 1580 / s.url.length) : 92) * u, letterSpacing: -2.5 * u, color: C.ink, background: C.paper, borderRadius: 24 * u, padding: `${20 * u}px ${34 * u}px`, marginTop: 40 * u, whiteSpace: "nowrap" }}>{s.url}</div>
        <div style={{ marginTop: 40 * u }}>
          {s.lines.map((l) => <div key={l} style={{ fontSize: (vertical ? 36 : 33) * u, color: "#D4D4D8", marginTop: 14 * u, lineHeight: 1.35 }}><T>{l}</T></div>)}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const SceneView: React.FC<{ s: Scene; art: Art[] }> = ({ s, art }) => {
  switch (s.kind) {
    case "title": return <TitleScene s={s} art={art} />;
    case "bars": return <BarsScene s={s} />;
    case "stat": return <StatScene s={s} />;
    case "versus": return <VersusScene s={s} />;
    case "list": return <ListScene s={s} />;
    case "sheet": return <SheetScene s={s} />;
    case "outro": return <OutroScene s={s} />;
  }
};

export const Film: React.FC<FilmProps> = ({ film, voice }) => {
  let from = 0;
  return (
    <AbsoluteFill style={{ background: C.canvas }}>
      {film.scenes.map((s, i) => {
        const voiced = voice?.scenes[i]?.seconds;
        const frames = Math.ceil(sceneSeconds(s, voiced) * FPS);
        const start = from;
        from += frames;
        const file = voice?.scenes[i]?.file;
        return (
          <Sequence key={i} from={start} durationInFrames={frames} premountFor={FPS}>
            <SceneView s={s} art={film.art} />
            <Chrome stamp={film.stamp} dark={isDark(s)} />
            <Captions text={s.narration} seconds={voiced ?? Math.max(3, s.narration.length / 15)} dark={isDark(s)} />
            {file && <Sequence from={Math.round(LEAD * FPS)}><Audio src={staticFile(file)} /></Sequence>}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

/** The picture people choose from: a few words as large as they go beside the drawn vials, readable at phone size. */
export const Thumb: React.FC<FilmProps> = ({ film }) => {
  const { u } = useLayout();
  const lines = film.thumb.big.split("\n");
  const picture = [900, 760, 560][film.art.length - 1];
  const room = 1920 - 2 * 76 - 60 - film.art.length * picture * WIDE - (film.art.length - 1) * picture * 0.09;
  const size = Math.min(290, room / (0.57 * Math.max(...lines.map((l) => l.length))));
  return (
    <AbsoluteFill style={{ background: C.ink, padding: `0 ${76 * u}px`, flexDirection: "row", alignItems: "center", gap: 60 * u, fontFamily: sans }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        {lines.map((l) => <div key={l} style={{ fontWeight: 700, fontSize: size * u, color: C.paper, lineHeight: 0.98, letterSpacing: -size * 0.045 * u, whiteSpace: "nowrap" }}>{l}</div>)}
        <div style={{ display: "inline-block", marginTop: 54 * u, fontWeight: 600, fontSize: 76 * u, lineHeight: 1.1, letterSpacing: -2 * u, color: C.ink, background: C.paper, borderRadius: 22 * u, padding: `${20 * u}px ${34 * u}px`, whiteSpace: "nowrap" }}>{film.thumb.small}</div>
      </div>
      <Vessels art={film.art} height={picture * u} />
    </AbsoluteFill>
  );
};

/** The channel's picture: the mark on its ink ground, at the 800 x 800 YouTube asks for (shown as a circle). */
export const Avatar: React.FC = () => (
  <AbsoluteFill style={{ background: C.ink, alignItems: "center", justifyContent: "center" }}><Mark size={600} color={C.paper} /></AbsoluteFill>
);

/** The channel banner, 2560x1440: YouTube shows only the middle 1546x423 on every device, so the name and the line sit there. */
export const Banner: React.FC = () => (
  <AbsoluteFill style={{ background: C.ink, fontFamily: sans }}>
    <div style={{ position: "absolute", left: -420, top: 180, opacity: 0.08 }}><Mark size={1080} color={C.paper} /></div>
    <div style={{ position: "absolute", right: -420, top: 180, opacity: 0.08 }}><Mark size={1080} color={C.paper} /></div>
    <div style={{ position: "absolute", left: (2560 - 1546) / 2, top: (1440 - 423) / 2, width: 1546, height: 423, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <Mark size={150} color={C.paper} />
        <span style={{ fontWeight: 700, fontSize: 124, color: C.paper, letterSpacing: -5 }}>PeptideCompare.co</span>
      </div>
      <div style={{ fontWeight: 500, fontSize: 46, color: "#D4D4D8", marginTop: 26, lineHeight: 1.3, textWrap: "balance" }}>What US clinics charge for prescribed peptides and NAD+, and what the FDA says about each</div>
    </div>
  </AbsoluteFill>
);
