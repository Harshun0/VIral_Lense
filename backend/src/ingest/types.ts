export type Block =
  | { kind: "heading"; page: number | null; text: string }
  | { kind: "text"; page: number | null; text: string }
  | { kind: "table"; page: number | null; rows: string[][] };

export interface ParsedDocument {
  pages: number | null;
  /** Pages where no text layer was found (likely scanned images). */
  pagesWithoutText: number;
  blocks: Block[];
}

export interface Chunk {
  ord: number;
  kind: "text" | "table";
  pageStart: number | null;
  pageEnd: number | null;
  heading: string | null;
  content: string;
}
