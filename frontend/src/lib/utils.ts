import { clsx, type ClassValue } from "clsx";

export const cn = (...v: ClassValue[]) => clsx(v);

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function timeAgo(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function fileKind(name: string): "pdf" | "docx" | "txt" | "md" {
  const ext = name.split(".").pop()?.toLowerCase();
  return ext === "pdf" || ext === "docx" || ext === "md" ? ext : "txt";
}

export const pageLabel = (start: number | null, end: number | null) =>
  start ? (end && end !== start ? `pp. ${start}–${end}` : `p. ${start}`) : null;
