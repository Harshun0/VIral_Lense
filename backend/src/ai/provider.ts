import { config } from "../config.js";
import { createGeminiProvider } from "./gemini.js";
import { createFakeProvider } from "./fake.js";

export type EmbedTask = "document" | "query";

export interface AIProvider {
  name: string;
  embed(texts: string[], task: EmbedTask): Promise<number[][]>;
  /** Streams the model's text. The caller handles validation of the full output. */
  generateStream(opts: { system: string; prompt: string; temperature?: number }): AsyncIterable<string>;
  generate(opts: { system: string; prompt: string; temperature?: number; json?: boolean }): Promise<string>;
}

let provider: AIProvider | undefined;

export function ai(): AIProvider {
  if (!provider) provider = config.AI_PROVIDER === "fake" ? createFakeProvider(config.EMBED_DIM) : createGeminiProvider();
  return provider;
}
