import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { config } from "./config.js";
import { pool } from "./db/pool.js";
import { errorHandler, HttpError } from "./lib/errors.js";
import { removeUserDir } from "./lib/storage.js";
import { authRouter, requireAuth } from "./modules/auth/auth.js";
import { documentsRouter } from "./modules/documents/routes.js";
import { chatRouter } from "./modules/chat/routes.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }));
  app.use(cors({ origin: config.CORS_ORIGIN.split(","), credentials: true }));
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.get("/api/health", async (_req, res) => {
    await pool.query("SELECT 1");
    res.json({ ok: true, ai: config.AI_PROVIDER });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/documents", documentsRouter);
  app.use("/api/conversations", chatRouter);

  // Deletes the account and everything in it: documents, files, chunks, chats.
  app.delete("/api/account", requireAuth, async (req, res) => {
    await pool.query("DELETE FROM users WHERE id = $1", [req.userId]);
    await removeUserDir(req.userId!);
    res.clearCookie("vl_session", { path: "/" });
    res.status(204).end();
  });

  app.use((_req, _res, next) => next(new HttpError(404, "NOT_FOUND", "Route not found")));
  app.use(errorHandler);
  return app;
}
