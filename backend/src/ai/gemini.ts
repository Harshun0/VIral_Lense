import { GoogleGenAI } from "@google/genai";
import { config } from "../config.js";
import type { AIProvider } from "./provider.js";

const BATCH = 50;

function normalize(v: number[]): number[] {
  // gemini-embedding-001 only returns unit vectors at 3072 dims; truncated outputs must be re-normalised.
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
  return v.map((x) => x / n);
}

async function withRetry<T>(fn: () => Promise<T>, attempts = 4): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const status = (err as { status?: number }).status;
      if (status && status < 500 && status !== 429) throw err;
      await new Promise((r) => setTimeout(r, 500 * 2 ** i));
    }
  }
  throw lastErr;
}

export function createGeminiProvider(): AIProvider {
  const client = new GoogleGenAI({ apiKey: config.GEMINI_API_KEY! });

  return {
    name: "gemini",

    async embed(texts, task) {
      const out: number[][] = [];
      for (let i = 0; i < texts.length; i += BATCH) {
        const batch = texts.slice(i, i + BATCH);
        const res = await withRetry(() =>
          client.models.embedContent({
            model: config.GEMINI_EMBED_MODEL,
            contents: batch,
            config: { taskType: task === "query" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT", outputDimensionality: config.EMBED_DIM },
          }),
        );
        const vectors = res.embeddings?.map((e) => e.values ?? []) ?? [];
        if (vectors.length !== batch.length) throw new Error("Embedding count mismatch");
        out.push(...vectors.map(normalize));
      }
      return out;
    },

    async *generateStream({ system, prompt, temperature = 0.1 }) {
      const stream = await withRetry(() =>
        client.models.generateContentStream({
          model: config.GEMINI_CHAT_MODEL,
          contents: prompt,
          config: { systemInstruction: system, temperature },
        }),
      );
      for await (const chunk of stream) {
        if (chunk.text) yield chunk.text;
      }
    },

    async generate({ system, prompt, temperature = 0.2, json }) {
      const res = await withRetry(() =>
        client.models.generateContent({
          model: config.GEMINI_CHAT_MODEL,
          contents: prompt,
          config: { systemInstruction: system, temperature, ...(json ? { responseMimeType: "application/json" } : {}) },
        }),
      );
      return res.text ?? "";
    },
  };
}
