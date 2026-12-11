import { createHash } from "node:crypto";
import type { AIProvider } from "./provider.js";

/**
 * Deterministic, offline provider used by the test suite and for running the app
 * without an API key. Embeddings are signed feature hashing over word stems, so
 * texts that share words are close in vector space. "Generation" is extractive:
 * it picks the source sentence with the most word overlap with the question.
 * It is NOT meant to be smart, only predictable.
 */
const STOP = new Set(
  "a an the and or of to in on for is are was were be been with by at as it its this that these those from what which who how when where why do does did can could should would will shall may might i you we they he she my our your their me us them not no yes if then than so such any all each into about over under per".split(" "),
);

export function rawWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !STOP.has(w));
}

export function words(text: string): string[] {
  return rawWords(text).map(stem);
}

function stem(w: string): string {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("es")) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s")) return w.slice(0, -1);
  return w;
}

function hashEmbed(text: string, dim: number): number[] {
  const v = new Array<number>(dim).fill(0);
  for (const w of words(text)) {
    const h = createHash("md5").update(w).digest();
    const idx = h.readUInt32LE(0) % dim;
    v[idx] += h[4] & 1 ? 1 : -1;
  }
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  if (n === 0) {
    v[0] = 1;
    return v;
  }
  return v.map((x) => x / n);
}

function extractiveAnswer(prompt: string): string {
  const question = /<question>([\s\S]*?)<\/question>/.exec(prompt)?.[1] ?? "";
  const qWords = new Set(words(question));
  let best = { score: 0, sentence: "", id: "" };
  for (const m of prompt.matchAll(/<source id="(\d+)"[^>]*>([\s\S]*?)<\/source>/g)) {
    const [, id, body] = m;
    for (const sentence of body.split(/(?<=[.!?])\s+|\n+/)) {
      const score = new Set(words(sentence).filter((w) => qWords.has(w))).size;
      if (score > best.score) best = { score, sentence: sentence.trim(), id };
    }
  }
  const needed = Math.min(2, qWords.size);
  if (best.score < needed || !best.sentence) return "NOT_FOUND";
  return `According to the document, ${best.sentence.replace(/^[|\s]+/, "")} [${best.id}]`;
}

export function createFakeProvider(dim: number): AIProvider {
  return {
    name: "fake",
    async embed(texts) {
      return texts.map((t) => hashEmbed(t, dim));
    },
    async *generateStream({ prompt }) {
      const answer = extractiveAnswer(prompt);
      for (const part of answer.match(/\S+\s*/g) ?? [answer]) yield part;
    },
    async generate({ prompt, json }) {
      if (json) {
        const body = /<document>([\s\S]*?)<\/document>/.exec(prompt)?.[1] ?? "";
        const sentences = body.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/).slice(0, 2).join(" ");
        const counts = new Map<string, number>();
        for (const w of words(body)) if (w.length > 4) counts.set(w, (counts.get(w) ?? 0) + 1);
        const topics = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w]) => w);
        return JSON.stringify({ summary: sentences.slice(0, 400) || "Empty document.", topics });
      }
      return extractiveAnswer(prompt);
    },
  };
}
