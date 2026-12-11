import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";

/**
 * Original files live on local disk under UPLOAD_DIR/<userId>/<versionId><ext>.
 * They are never served statically: the only way out is an authenticated, ownership-checked route.
 */
const root = path.resolve(config.UPLOAD_DIR);

export function storagePath(userId: string, versionId: string, ext: string): string {
  return path.join(root, userId, `${versionId}${ext}`);
}

export async function saveFile(filePath: string, data: Buffer): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, data, { mode: 0o600 });
}

export const readStoredFile = (filePath: string) => readFile(filePath);

/** Deletion must actually succeed; a missing file counts as already deleted. */
export async function removeFile(filePath: string | null | undefined): Promise<void> {
  if (!filePath) return;
  await rm(filePath, { force: true });
}

export async function removeUserDir(userId: string): Promise<void> {
  await rm(path.join(root, userId), { recursive: true, force: true });
}
