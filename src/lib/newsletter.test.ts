/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { CONFIRM_TOKEN_TTL_MS, createToken, verifyToken } from "./newsletter";

const SECRET = "test-secret-that-is-at-least-32-chars-long";

describe("newsletter tokens", () => {
  test("round-trips the email for the right purpose", async () => {
    const token = await createToken("Budi@Example.com", "confirm", SECRET);
    expect(await verifyToken(token, "confirm", SECRET)).toBe("budi@example.com");
  });

  test("rejects a token used for another purpose", async () => {
    const token = await createToken("a@b.co", "unsubscribe", SECRET);
    expect(await verifyToken(token, "confirm", SECRET)).toBeNull();
    expect(await verifyToken(token, "unsubscribe", SECRET)).toBe("a@b.co");
  });

  test("rejects a token signed with another secret", async () => {
    const token = await createToken("a@b.co", "confirm", SECRET);
    expect(await verifyToken(token, "confirm", `${SECRET}-other`)).toBeNull();
  });

  test("rejects a tampered payload", async () => {
    const token = await createToken("a@b.co", "confirm", SECRET);
    const [, sig] = token.split(".");
    const forged = btoa(JSON.stringify({ e: "victim@b.co", p: "confirm", x: Date.now() + 1e9 }))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    expect(await verifyToken(`${forged}.${sig}`, "confirm", SECRET)).toBeNull();
  });

  test("confirm tokens expire, unsubscribe tokens do not", async () => {
    const now = 1_000_000;
    const confirm = await createToken("a@b.co", "confirm", SECRET, now);
    expect(await verifyToken(confirm, "confirm", SECRET, now + CONFIRM_TOKEN_TTL_MS - 1)).toBe("a@b.co");
    expect(await verifyToken(confirm, "confirm", SECRET, now + CONFIRM_TOKEN_TTL_MS + 1)).toBeNull();

    const unsub = await createToken("a@b.co", "unsubscribe", SECRET, now);
    expect(await verifyToken(unsub, "unsubscribe", SECRET, now + 10 * 365 * 24 * 3600 * 1000)).toBe("a@b.co");
  });

  test.each([null, undefined, "", "abc", "a.b.c", "!!!.???"])("rejects malformed token %p", async (token) => {
    expect(await verifyToken(token, "confirm", SECRET)).toBeNull();
  });
});
