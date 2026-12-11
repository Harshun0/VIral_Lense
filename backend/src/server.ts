import { config } from "./config.js";
import { createApp } from "./app.js";
import { migrate } from "./db/migrate.js";
import { resumePending } from "./ingest/process.js";

await migrate();
await resumePending();

createApp().listen(config.PORT, () => {
  console.log(`API listening on :${config.PORT} (AI provider: ${config.AI_PROVIDER})`);
});
