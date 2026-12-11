import { config } from "./config.js";
import { createApp } from "./app.js";
import { migrate } from "./db/migrate.js";
import { resumePending } from "./ingest/process.js";
import { ensureSupabaseBucket, supabaseOptions } from "./lib/storage.js";

await migrate();
if (config.STORAGE_DRIVER === "supabase") await ensureSupabaseBucket(supabaseOptions());
await resumePending();

createApp().listen(config.PORT, () => {
  console.log(`API listening on :${config.PORT} (AI provider: ${config.AI_PROVIDER}, storage: ${config.STORAGE_DRIVER})`);
});
