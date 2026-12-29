/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { ContentEntry } from "./content-dates";
import { findStaleContent, lastChecked } from "./freshness";

const now = new Date("2026-12-18T09:00:00Z");
const entry = (file: string, data: ContentEntry["data"]): ContentEntry => ({ id: file, file, data });

describe("lastChecked", () => {
  test("reviewDate ?? updateDate ?? publishDate", () => {
    const dates = { publishDate: "2026-01-01", updateDate: "2026-03-01" };
    expect(lastChecked({ ...dates, reviewDate: "2026-05-01" })?.field).toBe("reviewDate");
    expect(lastChecked(dates)?.field).toBe("updateDate");
    expect(lastChecked({ publishDate: "2026-01-01" })?.field).toBe("publishDate");
    expect(lastChecked({})).toBeUndefined();
  });
});

describe("findStaleContent", () => {
  test("lebih dari 180 hari -> stale, dengan tanggal & jumlah hari", () => {
    const stale = findStaleContent([entry("roadmap", { publishDate: "2026-06-13" })], { now });
    expect(stale).toEqual([
      {
        file: "roadmap",
        lastChecked: "2026-06-13",
        daysSince: 188,
        reason: "publishDate 188 hari lalu, batas 180 hari",
      },
    ]);
  });

  test("tepat di batas belum stale; threshold bisa diatur", () => {
    const edge = entry("edge", { publishDate: "2026-06-21" }); // 180 hari
    expect(findStaleContent([edge], { now })).toEqual([]);
    expect(findStaleContent([edge], { now, staleAfterDays: 179 })).toHaveLength(1);
  });

  test("reviewDate baru membuat konten lama tidak stale", () => {
    const reviewed = entry("roadmap", { publishDate: "2026-06-13", reviewDate: "2026-12-01" });
    expect(findStaleContent([reviewed], { now })).toEqual([]);
  });

  test("aset tanpa tanggal -> belum pernah direview", () => {
    expect(findStaleContent([entry("asset", { type: "skill" })], { now })).toEqual([
      { file: "asset", reason: "belum pernah direview" },
    ]);
  });

  test("snippet tanpa publishDate: hanya reviewDate yang dihitung", () => {
    const unreviewed = entry("snippet-baru", { language: "typescript" });
    const reviewed = entry("snippet-lama", { language: "typescript", reviewDate: "2026-12-01" });
    const old = entry("snippet-basi", { language: "css", reviewDate: "2026-06-01" });
    expect(findStaleContent([unreviewed, reviewed, old], { now })).toEqual([
      { file: "snippet-baru", reason: "belum pernah direview" },
      {
        file: "snippet-basi",
        lastChecked: "2026-06-01",
        daysSince: 200,
        reason: "reviewDate 200 hari lalu, batas 180 hari",
      },
    ]);
  });
});
