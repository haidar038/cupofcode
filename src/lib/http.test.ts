/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { getClientIp, parseRateLimit, rateLimit } from "./http";

const fallback = { limit: 5, windowMs: 3_600_000 };

describe("parseRateLimit", () => {
  test.each([
    ["1/min", { limit: 1, windowMs: 60_000 }],
    ["10 / minute", { limit: 10, windowMs: 60_000 }],
    ["5/hour", { limit: 5, windowMs: 3_600_000 }],
    ["3/jam", { limit: 3, windowMs: 3_600_000 }],
  ])("%s", (raw, expected) => {
    expect(parseRateLimit(raw, fallback)).toEqual(expected);
  });

  test.each([undefined, "", "0/min", "abc", "5/day"])("falls back for %p", (raw) => {
    expect(parseRateLimit(raw, fallback)).toEqual(fallback);
  });
});

describe("getClientIp", () => {
  test("uses the first x-forwarded-for hop", () => {
    const req = new Request("https://x.y", { headers: { "x-forwarded-for": "1.1.1.1, 2.2.2.2" } });
    expect(getClientIp(req)).toBe("1.1.1.1");
  });

  test("falls back to x-real-ip, then unknown", () => {
    expect(getClientIp(new Request("https://x.y", { headers: { "x-real-ip": "3.3.3.3" } }))).toBe("3.3.3.3");
    expect(getClientIp(new Request("https://x.y"))).toBe("unknown");
  });
});

describe("rateLimit (in-memory fallback)", () => {
  test("allows `limit` requests per window, then blocks", async () => {
    const key = `test:${Math.random()}`;
    expect(await rateLimit(key, 2, 60_000)).toBe(true);
    expect(await rateLimit(key, 2, 60_000)).toBe(true);
    expect(await rateLimit(key, 2, 60_000)).toBe(false);
  });
});
