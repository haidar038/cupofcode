import { readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";

/**
 * Baca tanggal konten langsung dari file .mdoc, tanpa astro:content, agar
 * bisa dipakai di astro.config.mjs (lastmod sitemap) dan script bun
 * (check:freshness). Frontmatter di sini cukup baris `key: value` sederhana.
 */
export type Frontmatter = Record<string, string>;

export interface ContentEntry {
  /** Sama dengan id glob loader: `<slug>/index.mdoc` -> `<slug>`. */
  id: string;
  /** Path relatif terhadap cwd, pakai `/`. */
  file: string;
  data: Frontmatter;
}

const FRONTMATTER_RE = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const FIELD_RE = /^([A-Za-z_][\w-]*):[ \t]*(.*)$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Field top-level `key: value`; baris list/multiline diabaikan. */
export function parseFrontmatter(source: string): Frontmatter {
  const block = FRONTMATTER_RE.exec(source)?.[1];
  const data: Frontmatter = {};
  if (!block) return data;
  for (const line of block.split(/\r?\n/)) {
    const match = FIELD_RE.exec(line);
    if (!match) continue;
    const value = match[2].trim();
    const quoted = /^(["'])(.*)\1$/.exec(value);
    data[match[1]] = quoted ? quoted[2] : value;
  }
  return data;
}

/** Tanggal YYYY-MM-DD (UTC, sama dengan z.coerce.date()); selain itu undefined. */
export function parseContentDate(value: string | undefined): Date | undefined {
  const match = value ? DATE_RE.exec(value) : null;
  if (!match) return undefined;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  // Tolak tanggal yang tidak ada (mis. 2026-02-30 bergeser ke Maret).
  return toIsoDate(date) === value ? date : undefined;
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Tanggal modifikasi konten untuk sitemap: updateDate ?? publishDate.
 * reviewDate sengaja tidak dihitung: review tanpa perubahan isi bukan modifikasi.
 */
export function contentLastmod(data: Frontmatter): string | undefined {
  const date = parseContentDate(data.updateDate) ?? parseContentDate(data.publishDate);
  return date ? toIsoDate(date) : undefined;
}

/** Semua file .mdoc di bawah `dir` (rekursif), urut berdasarkan id. */
export function readContentEntries(dir: string): ContentEntry[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".mdoc"))
    .map((name) => {
      const file = join(dir, name).split(sep).join("/");
      return {
        id: name.split(sep).join("/").replace(/(?:^|\/)index\.mdoc$|\.mdoc$/, ""),
        file,
        data: parseFrontmatter(readFileSync(file, "utf8")),
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}
