/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { canonicalPath } from "./seo";

describe("canonicalPath", () => {
  test.each([
    ["/", "/"],
    ["/about", "/about"],
    ["/about/", "/about"],
    ["/posts/tutorial/2/", "/posts/tutorial/2"],
    ["//", "/"],
  ])("%s -> %s", (input, expected) => {
    expect(canonicalPath(input)).toBe(expected);
  });
});
