/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { extraPages, listingHref, totalPages } from "./pagination";

describe("listing pagination", () => {
  test("totalPages minimal 1", () => {
    expect(totalPages(0)).toBe(1);
    expect(totalPages(6)).toBe(1);
    expect(totalPages(7)).toBe(2);
    expect(totalPages(13)).toBe(3);
  });

  test("extraPages hanya halaman 2..total", () => {
    expect(extraPages(4)).toEqual([]);
    expect(extraPages(6)).toEqual([]);
    expect(extraPages(7)).toEqual([2]);
    expect(extraPages(5, 2)).toEqual([2, 3]);
  });

  test("listingHref: halaman 1 tanpa nomor", () => {
    expect(listingHref("/assets", 1)).toBe("/assets");
    expect(listingHref("/assets", 3)).toBe("/assets/3");
  });
});
