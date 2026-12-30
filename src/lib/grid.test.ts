/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { fillerVisibility, gridFillers } from "./grid";

describe("gridFillers", () => {
  test("kosong atau baris penuh tidak butuh filler", () => {
    expect(gridFillers(0)).toEqual([]);
    expect(gridFillers(6)).toEqual([]);
  });

  test("mengisi sisa baris terakhir per breakpoint", () => {
    expect(gridFillers(1)).toEqual([
      { sm: true, lg: true },
      { sm: false, lg: true },
    ]);
    expect(gridFillers(2)).toEqual([{ sm: false, lg: true }]);
    expect(gridFillers(3)).toEqual([{ sm: true, lg: false }]);
    expect(gridFillers(4)).toEqual([
      { sm: false, lg: true },
      { sm: false, lg: true },
    ]);
    expect(gridFillers(5)).toEqual([{ sm: true, lg: true }]);
  });

  test("layout lain: beranda 2 kolom dan /posts md 2 + lg 3", () => {
    expect(gridFillers(7, { sm: 2 })).toEqual([{ sm: true }]);
    expect(gridFillers(4, { sm: 2 })).toEqual([]);
    expect(gridFillers(1, { md: 2, lg: 3 })).toEqual([
      { md: true, lg: true },
      { md: false, lg: true },
    ]);
  });
});

describe("fillerVisibility", () => {
  test("hanya breakpoint yang berubah status", () => {
    expect(fillerVisibility({ sm: true, lg: true })).toBe("sm:flex");
    expect(fillerVisibility({ sm: false, lg: true })).toBe("lg:flex");
    expect(fillerVisibility({ sm: true, lg: false })).toBe("sm:flex lg:hidden");
    expect(fillerVisibility({ sm: true })).toBe("sm:flex");
    expect(fillerVisibility({ md: true, lg: false })).toBe("md:flex lg:hidden");
    expect(fillerVisibility({ md: false, lg: false })).toBe("");
  });
});
