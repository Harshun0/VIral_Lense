import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { config } from "../../config.js";
import { requireAuth } from "../auth/auth.js";
import { HttpError } from "../../lib/errors.js";
import { readStoredFile } from "../../lib/storage.js";
import * as docs from "./service.js";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.MAX_UPLOAD_MB * 1024 * 1024, files: 1 } });
const Id = z.string().uuid("Invalid id");

function requireFile(file: Express.Multer.File | undefined): Express.Multer.File {
  if (!file) throw new HttpError(400, "NO_FILE", "Choose a file to upload");
  return file;
}

export const documentsRouter = Router();
documentsRouter.use(requireAuth);

documentsRouter.get("/", async (req, res) => {
  res.json({ documents: await docs.listDocuments(req.userId!) });
});

documentsRouter.post("/", upload.single("file"), async (req, res) => {
  const file = requireFile(req.file);
  res.status(201).json({ document: await docs.createDocument(req.userId!, file.originalname, file.buffer) });
});

documentsRouter.get("/:id", async (req, res) => {
  res.json({ document: await docs.getDocument(req.userId!, Id.parse(req.params.id)) });
});

documentsRouter.post("/:id/versions", upload.single("file"), async (req, res) => {
  const file = requireFile(req.file);
  res.status(201).json({ document: await docs.createVersion(req.userId!, Id.parse(req.params.id), file.originalname, file.buffer) });
});

documentsRouter.post("/:id/versions/:versionId/retry", async (req, res) => {
  res.json({ document: await docs.retryVersion(req.userId!, Id.parse(req.params.id), Id.parse(req.params.versionId)) });
});

// The original file of the current version, for the in-app viewer. Ownership is checked in the query.
documentsRouter.get("/:id/file", async (req, res) => {
  const f = await docs.getOriginalFile(req.userId!, Id.parse(req.params.id));
  const data = await readStoredFile(f.file_path!);
  res.setHeader("Content-Type", f.mime === "text/markdown" ? "text/plain; charset=utf-8" : f.mime.startsWith("text/") ? `${f.mime}; charset=utf-8` : f.mime);
  res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`);
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.send(data);
});

documentsRouter.delete("/:id", async (req, res) => {
  await docs.deleteDocument(req.userId!, Id.parse(req.params.id));
  res.status(204).end();
});
