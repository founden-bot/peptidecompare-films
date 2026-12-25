/**
 * A film is data: one JSON file in video/films/<slug>.json, written from what a page of peptidecompare.co shows on the day the film is
 * made. Film.tsx draws any film in both formats; scripts/voice.mjs adds the narration and scripts/render.mjs makes the files YouTube gets.
 */

/** "main" is the row the sentence is about, "plain" what it is set beside. */
export type Tone = "main" | "plain";
export type Bar = { label: string; note?: string; value: number; display: string; tone: Tone };
export type Side = { value: string; label: string; note?: string; tone: Tone };
export type Row = { mark: string; label: string; note?: string; /** Drawn grey: not sold, not covered. */ off?: boolean };

/** A drawn vial or nasal spray with the subject on its label, in the opening and the thumbnail. Never a real product's. */
export type Art = { kind: "vial" | "spray"; label: string };

/** Every scene names its chapter (YouTube chapters in the description, from the scenes' timing). */
export type Scene = { chapter: string; narration: string } & (
  | { kind: "title"; kicker: string; title: string; sub: string }
  | { kind: "bars"; heading: string; caption?: string; unit: string; bars: Bar[] }
  | { kind: "stat"; heading: string; value: string; label: string; range?: string }
  | { kind: "versus"; heading: string; left: Side; right: Side }
  | { kind: "list"; heading: string; caption?: string; rows: Row[] }
  /** The spreadsheet as it opens: `cells` line up with `columns`; the columns named in `counted` are the grey ones it works out. */
  | { kind: "sheet"; heading: string; caption?: string; tab: string; columns: string[]; counted: number[]; cells: string[][] }
  | { kind: "outro"; url: string; line: string; lines: string[] }
);

export type Film = {
  slug: string;
  /** The page of peptidecompare.co the short address opens. */
  page: string;
  /** What the film says and shows: peptidecompare.co/<short> (apps/app/src/lib/rx/film-addresses.ts). */
  short: string;
  readOn: string;
  /** Shown top right on every wide frame. */
  stamp: string;
  art: Art[];
  /** The picture people choose from: a few words, very large, on two lines. */
  thumb: { big: string; small: string };
  scenes: Scene[];
  /** The scenes (by index) the vertical Short keeps. Each must stand without the ones left out. */
  shorts: number[];
  youtube: { title: string; shortsTitle: string; description: string; tags: string[] };
};

/** Written by scripts/voice.mjs: one narration file per scene and how long it speaks. */
export type Voice = { voiceModel: string; scenes: { file: string; seconds: number; text: string }[] };
export type FilmProps = { film: Film; voice: Voice | null };
