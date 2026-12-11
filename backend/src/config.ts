import "dotenv/config";
import { z } from "zod";

const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  UPLOAD_DIR: z.string().default("./uploads"),
  MAX_UPLOAD_MB: z.coerce.number().default(25),

  // "gemini" for real use, "fake" for offline tests (deterministic, no network)
  AI_PROVIDER: z.enum(["gemini", "fake"]).default("gemini"),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_CHAT_MODEL: z.string().default("gemini-2.5-flash"),
  GEMINI_EMBED_MODEL: z.string().default("gemini-embedding-001"),
  EMBED_DIM: z.coerce.number().default(768),

  // Retrieval tuning
  CHUNK_TOKENS: z.coerce.number().default(350),
  CHUNK_OVERLAP_TOKENS: z.coerce.number().default(50),
  RETRIEVE_K: z.coerce.number().default(20),
  CONTEXT_K: z.coerce.number().default(8),
  // Below this cosine similarity, a chunk with no keyword match is not evidence.
  MIN_SIMILARITY: z.coerce.number().default(0.55),
});

const parsed = Env.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}
export const config = parsed.data;

if (config.AI_PROVIDER === "gemini" && !config.GEMINI_API_KEY) {
  console.error("GEMINI_API_KEY is required when AI_PROVIDER=gemini");
  process.exit(1);
}
