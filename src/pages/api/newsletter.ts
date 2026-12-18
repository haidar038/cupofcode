import type { APIRoute } from "astro";
import * as Sentry from "@sentry/astro";
import { getClientIp, json, parseRateLimit, rateLimit } from "../../lib/http";
import {
  confirmEmail,
  confirmUrl,
  createToken,
  getNewsletterConfig,
  sendEmail,
} from "../../lib/newsletter";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Step 1 of double opt-in: send a signed confirmation link. The address is
 * only stored in Resend after the owner clicks it (/newsletter/konfirmasi),
 * so nobody can subscribe someone else's inbox.
 */
export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json().catch(() => null);
    const email = body?.email?.toString().trim();
    const ip = getClientIp(request);

    if (!email || email.length > 320 || !EMAIL_RE.test(email)) {
      return json({ success: false, message: "Email tidak valid." }, 400);
    }

    // Rate limit newsletter: default 1/minute per IP (env NEWSLETTER_RATE_LIMIT)
    const { limit, windowMs } = parseRateLimit(
      import.meta.env.NEWSLETTER_RATE_LIMIT,
      {
        limit: 1,
        windowMs: 60_000,
      },
    );
    if (!(await rateLimit(`newsletter:${ip}`, limit, windowMs))) {
      return json(
        {
          success: false,
          message: "Terlalu banyak request. Coba lagi sebentar lagi.",
        },
        429,
      );
    }

    const config = getNewsletterConfig();
    // Mock mode when Resend is not configured (local dev).
    if (!config) {
      console.log(
        `[Newsletter] Mock mode, RESEND_API_KEY belum diset: ${email}`,
      );
      return json({ success: true, message: "Registrasi sukses (mock)." }, 200);
    }

    const token = await createToken(email, "confirm", config.secret);
    await sendEmail(config, { to: email, ...confirmEmail(confirmUrl(token)) });

    return json(
      {
        success: true,
        message:
          "Cek inbox kamu dan klik tautan konfirmasi untuk menyelesaikan langganan.",
      },
      200,
    );
  } catch (err) {
    console.error("[Newsletter] Exception:", err);
    Sentry.captureException(err);
    return json(
      {
        success: false,
        message: "Terjadi kesalahan internal. Coba lagi nanti.",
      },
      500,
    );
  }
};
