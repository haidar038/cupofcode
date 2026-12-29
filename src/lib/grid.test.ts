/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { gridFillers } from "./grid";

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
});
