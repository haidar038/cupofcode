/**
 * Newsletter double opt-in: signed tokens for confirm / unsubscribe links and
 * a thin client for the Resend Contacts + Emails REST API.
 *
 * Tokens are stateless (no database): `base64url(payload).base64url(hmac)`,
 * signed with `NEWSLETTER_SECRET` via Web Crypto HMAC-SHA256.
 */

import { SITE_URL } from "../consts";

export type TokenPurpose = "confirm" | "unsubscribe";

interface TokenPayload {
  /** email */
  e: string;
  /** purpose */
  p: TokenPurpose;
  /** expiry (ms since epoch), 0 = never */
  x: number;
}

/** Confirmation links expire after 48 hours. */
export const CONFIRM_TOKEN_TTL_MS = 48 * 60 * 60 * 1000;

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function createToken(
  email: string,
  purpose: TokenPurpose,
  secret: string,
  now = Date.now(),
): Promise<string> {
  const payload: TokenPayload = {
    e: email.toLowerCase(),
    p: purpose,
    x: purpose === "confirm" ? now + CONFIRM_TOKEN_TTL_MS : 0,
  };
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign(
    "HMAC",
    await importKey(secret),
    encoder.encode(body),
  );
  return `${body}.${toBase64Url(new Uint8Array(signature))}`;
}

/** Returns the email for a valid, unexpired token of the given purpose, else null. */
export async function verifyToken(
  token: string | null | undefined,
  purpose: TokenPurpose,
  secret: string,
  now = Date.now(),
): Promise<string | null> {
  if (!token || token.length > 1024) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;

  const signature = fromBase64Url(sig);
  if (!signature) return null;
  // `verify` compares in constant time.
  const valid = await crypto.subtle.verify(
    "HMAC",
    await importKey(secret),
    signature,
    encoder.encode(body),
  );
  if (!valid) return null;

  const raw = fromBase64Url(body);
  if (!raw) return null;
  let payload: TokenPayload;
  try {
    payload = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return null;
  }
  if (payload.p !== purpose || typeof payload.e !== "string") return null;
  if (payload.x !== 0 && payload.x < now) return null;
  return payload.e;
}

export function confirmUrl(token: string): string {
  return new URL(
    `/newsletter/konfirmasi?token=${encodeURIComponent(token)}`,
    SITE_URL,
  ).href;
}

export function unsubscribeUrl(token: string): string {
  return new URL(
    `/newsletter/berhenti?token=${encodeURIComponent(token)}`,
    SITE_URL,
  ).href;
}

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

export interface NewsletterConfig {
  apiKey: string;
  secret: string;
  from: string;
  /** Resend Segment (formerly Audience) to put confirmed subscribers in. */
  segmentId?: string;
}

/**
 * Reads the server env. Returns null when Resend is not configured (mock
 * mode). Throws when Resend is configured but `NEWSLETTER_SECRET` is missing
 * or too short, because links could otherwise be forged.
 */
export function getNewsletterConfig(): NewsletterConfig | null {
  const apiKey = import.meta.env.RESEND_API_KEY;
  if (!apiKey) return null;
  const secret = import.meta.env.NEWSLETTER_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("NEWSLETTER_SECRET belum diset (minimal 32 karakter).");
  }
  return {
    apiKey,
    secret,
    from: import.meta.env.EMAIL_FROM ?? "Cup of Code <newsletter@cupofcode.cc>",
    // RESEND_AUDIENCE_ID tetap diterima: Audience lama sudah menjadi Segment.
    segmentId:
      import.meta.env.RESEND_SEGMENT_ID ||
      import.meta.env.RESEND_AUDIENCE_ID ||
      undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Resend REST                                                         */
/* ------------------------------------------------------------------ */

const RESEND_API = "https://api.resend.com";

async function resend(
  config: NewsletterConfig,
  method: "POST" | "PATCH",
  path: string,
  body?: unknown,
): Promise<Response> {
  return fetch(`${RESEND_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function ensureOk(resp: Response, what: string): Promise<void> {
  if (!resp.ok)
    throw new Error(`Resend ${what} ${resp.status}: ${await resp.text()}`);
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  headers?: Record<string, string>;
}

export async function sendEmail(
  config: NewsletterConfig,
  message: EmailMessage,
): Promise<void> {
  await ensureOk(
    await resend(config, "POST", "/emails", { from: config.from, ...message }),
    "send email",
  );
}

/**
 * Create the contact (or re-subscribe an existing one) and add it to the
 * segment. Returns true when the contact is new, so callers can send the
 * welcome email once instead of on every click of the confirmation link.
 */
export async function subscribeContact(
  config: NewsletterConfig,
  email: string,
): Promise<boolean> {
  const createResp = await resend(config, "POST", "/contacts", {
    email,
    unsubscribed: false,
    ...(config.segmentId ? { segments: [{ id: config.segmentId }] } : {}),
  });
  if (createResp.ok) return true;

  const errText = await createResp.text();
  const exists = createResp.status === 409 || /already exists/i.test(errText);
  if (!exists)
    throw new Error(`Resend create contact ${createResp.status}: ${errText}`);

  const contact = encodeURIComponent(email);
  await ensureOk(
    await resend(config, "PATCH", `/contacts/${contact}`, {
      unsubscribed: false,
    }),
    "update contact",
  );
  if (config.segmentId) {
    const segResp = await resend(
      config,
      "POST",
      `/contacts/${contact}/segments/${encodeURIComponent(config.segmentId)}`,
    );
    // Already in the segment is fine.
    if (!segResp.ok && segResp.status !== 409)
      await ensureOk(segResp, "add to segment");
  }
  return false;
}

export async function unsubscribeContact(
  config: NewsletterConfig,
  email: string,
): Promise<void> {
  const resp = await resend(
    config,
    "PATCH",
    `/contacts/${encodeURIComponent(email)}`,
    { unsubscribed: true },
  );
  // Unknown contact: nothing to unsubscribe, treat as done.
  if (resp.status === 404) return;
  await ensureOk(resp, "unsubscribe contact");
}

/* ------------------------------------------------------------------ */
/* Email templates                                                     */
/* ------------------------------------------------------------------ */

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export function confirmEmail(link: string): Omit<EmailMessage, "to"> {
  const href = escapeHtml(link);
  return {
    subject: "Konfirmasi langganan Cup of Code",
    html: `<!doctype html><html><body style="font-family:sans-serif;line-height:1.6">
<p>Halo!</p>
<p>Seseorang (semoga kamu) mendaftarkan email ini ke newsletter Cup of Code. Klik tautan di bawah untuk mengonfirmasi langganan:</p>
<p><a href="${href}">Konfirmasi langganan</a></p>
<p>Tautan berlaku 48 jam. Kalau kamu tidak merasa mendaftar, abaikan email ini dan kamu tidak akan menerima email lagi.</p>
</body></html>`,
  };
}

export function welcomeEmail(
  unsubscribeLink: string,
): Omit<EmailMessage, "to"> {
  const href = escapeHtml(unsubscribeLink);
  return {
    subject: "Selamat datang di Cup of Code!",
    html: `<!doctype html><html><body style="font-family:sans-serif;line-height:1.6">
<p>Halo! Langganan newsletter Cup of Code kamu sudah aktif.</p>
<p>Kamu akan menerima update artikel dan resource terbaru dari <a href="${escapeHtml(SITE_URL)}">cupofcode.cc</a>.</p>
<p>Terima kasih!</p>
<hr>
<p style="font-size:12px;color:#666">Tidak mau menerima email lagi? <a href="${href}">Berhenti berlangganan</a>.</p>
</body></html>`,
    headers: { "List-Unsubscribe": `<${unsubscribeLink}>` },
  };
}
