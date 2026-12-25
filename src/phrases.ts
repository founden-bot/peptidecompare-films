/**
 * The narration as on-screen phrases: whole sentences when short, otherwise split at commas and colons, so a caption
 * never ends on a dangling word. Shared by Film.tsx (what the frame shows) and scripts/render.mjs (the .srt files),
 * so the captions YouTube gets land on the frames the film shows them.
 */
const MAX = 11; // words a merged caption may hold
const CLAUSE = 15; // a single clause up to this many words stays whole rather than breaking mid-phrase

export const splitPhrases = (text: string): string[] => {
  // A sentence ends at a mark with a space after it: the dot in "PeptideCompare.co/rules" ends nothing.
  const sentences = text.match(/.+?(?:[.!?]+["')]?(?=\s|$)|$)/g) ?? [text];
  const out: string[] = [];
  for (const sentence of sentences.map((x) => x.trim()).filter(Boolean)) {
    if (sentence.split(/\s+/).length <= MAX) {
      out.push(sentence);
      continue;
    }
    // Clauses end at a comma, semicolon or colon; long clauses are cut into even runs of words.
    const clauses = (sentence.match(/.+?(?:[,;:](?=\s|$)|$)/g) ?? [sentence]).map((c) => c.trim()).filter(Boolean);
    const pieces: string[] = [];
    for (const clause of clauses) {
      const words = clause.split(/\s+/);
      if (words.length <= CLAUSE) pieces.push(clause);
      else {
        const per = Math.ceil(words.length / Math.ceil(words.length / CLAUSE));
        for (let i = 0; i < words.length; i += per) pieces.push(words.slice(i, i + per).join(" "));
      }
    }
    let current = "";
    for (const piece of pieces) {
      const joined = current ? `${current} ${piece}` : piece;
      if (current && joined.split(/\s+/).length > MAX) {
        out.push(current);
        current = piece;
      } else current = joined;
    }
    if (current) out.push(current);
  }
  return out;
};
