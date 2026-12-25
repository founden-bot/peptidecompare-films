import React from "react";
import { Composition, Still } from "remotion";
import { Avatar, Banner, Film, Thumb, FPS, calculateFilmMetadata } from "./Film";
import type { FilmProps } from "./types";

/** Placeholder props for the studio; scripts/render.mjs always passes a real film and its voice. */
const sample: FilmProps = {
  voice: null,
  film: {
    slug: "sample", page: "/prices", short: "prices", readOn: "2026-12-25", stamp: "", art: [{ kind: "vial", label: "Rx" }], thumb: { big: "A film", small: "" }, shorts: [0],
    youtube: { title: "", shortsTitle: "", description: "", tags: [] },
    scenes: [{ chapter: "Sample", kind: "title", kicker: "Sample", title: "A film", sub: "Pass a film as props.", narration: "A sample." }],
  },
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Landscape" component={Film} fps={FPS} width={1920} height={1080} durationInFrames={90} defaultProps={sample} calculateMetadata={calculateFilmMetadata} />
    <Composition id="Vertical" component={Film} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={sample} calculateMetadata={calculateFilmMetadata} />
    <Still id="Thumb" component={Thumb} width={1280} height={720} defaultProps={sample} />
    <Still id="Avatar" component={Avatar} width={800} height={800} />
    <Still id="Banner" component={Banner} width={2560} height={1440} />
  </>
);
