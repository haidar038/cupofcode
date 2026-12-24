/// <reference types="bun" />
import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  contentLastmod,
  parseContentDate,
  parseFrontmatter,
  readContentEntries,
} from "./content-dates";

const source = [
  "---",
  'title: "Judul: Pakai Titik Dua"',
  "category: tutorial",
  "description: >-",
  "  Baris lanjutan: bukan field.",
  "publishDate: 2026-06-23",
  "updateDate: '2026-12-18'",
  "variables:",
  '  - "Tone"',
  "---",
  "isi: bukan frontmatter",
].join("\r\n");

describe("parseFrontmatter", () => {
  test("baca field top-level, buang kutip, abaikan baris indent & body", () => {
    expect(parseFrontmatter(source)).toEqual({
      title: "Judul: Pakai Titik Dua",
      category: "tutorial",
      description: ">-",
      publishDate: "2026-06-23",
      updateDate: "2026-12-18",
      variables: "",
    });
  });

  test("tanpa blok frontmatter -> objek kosong", () => {
    expect(parseFrontmatter("# Judul\n\ntitle: x")).toEqual({});
  });
});

describe("parseContentDate", () => {
  test("YYYY-MM-DD -> UTC midnight", () => {
    expect(parseContentDate("2026-06-13")?.toISOString()).toBe("2026-06-13T00:00:00.000Z");
  });

  test.each([undefined, "", "2026-6-13", "2026-02-30", "13-06-2026", "2026-06-13T10:00:00Z"])(
    "%p -> undefined",
    (value) => {
      expect(parseContentDate(value)).toBeUndefined();
    },
  );
});

describe("contentLastmod", () => {
  test("updateDate menang atas publishDate", () => {
    expect(contentLastmod({ publishDate: "2026-06-23", updateDate: "2026-12-18" })).toBe("2026-12-18");
  });

  test("fallback ke publishDate", () => {
    expect(contentLastmod({ publishDate: "2026-06-13" })).toBe("2026-06-13");
  });

  test("reviewDate tidak dihitung sebagai modifikasi", () => {
    expect(contentLastmod({ publishDate: "2026-06-13", reviewDate: "2026-12-01" })).toBe("2026-06-13");
    expect(contentLastmod({ reviewDate: "2026-12-01" })).toBeUndefined();
  });
});

describe("readContentEntries", () => {
  const dir = mkdtempSync(join(tmpdir(), "content-dates-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test("id mengikuti layout <slug>/index.mdoc (juga nested), file pakai /", () => {
    mkdirSync(join(dir, "skills", "ux-writing"), { recursive: true });
    mkdirSync(join(dir, "post-a"));
    writeFileSync(join(dir, "skills", "ux-writing", "index.mdoc"), "---\ntype: skill\n---\n");
    writeFileSync(join(dir, "post-a", "index.mdoc"), "---\npublishDate: 2026-06-13\n---\n");
    writeFileSync(join(dir, "flat.mdoc"), "---\ntitle: Flat\n---\n");
    writeFileSync(join(dir, "notes.txt"), "abaikan");

    const entries = readContentEntries(dir);
    expect(entries.map((e) => e.id)).toEqual(["flat", "post-a", "skills/ux-writing"]);
    expect(entries[1].data).toEqual({ publishDate: "2026-06-13" });
    expect(entries[2].file.endsWith("/skills/ux-writing/index.mdoc")).toBe(true);
    expect(entries[2].file.includes("\\")).toBe(false);
  });
});
