import { env } from "../config/env.js";

// Transactional email through Resend's REST API (POST /emails); no SDK needed for one call.
// Docs: https://resend.com/docs/api-reference/emails/send-email
const RESEND_URL = "https://api.resend.com/emails";
const RETRY_DELAYS_MS = [500, 1500]; // after the first try: retry twice

export const emailEnabled = () => !!env.email.resendApiKey;

export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Returns Resend's email id. Throws on any API error; the caller decides what the user sees.
// `idempotencyKey` (unique per message, kept 24 h by Resend) makes a retried send deliver once.
// Retries only network errors, 429 and 5xx, as Resend recommends; other errors are final.
export async function sendEmail({ to, subject, html, text, idempotencyKey }) {
  for (let attempt = 0; ; attempt += 1) {
    let res;
    try {
      res = await fetch(RESEND_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.email.resendApiKey}`,
          "Content-Type": "application/json",
          ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
        },
        body: JSON.stringify({ from: env.email.from, to: [to], subject, html, text }),
      });
    } catch (err) {
      if (attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw new Error(`Resend unreachable: ${err.message}`);
    }
    const body = await res.json().catch(() => ({}));
    if (res.ok) return body.id;
    if ((res.status === 429 || res.status >= 500) && attempt < RETRY_DELAYS_MS.length) {
      await sleep(RETRY_DELAYS_MS[attempt]);
      continue;
    }
    throw new Error(`Resend ${res.status} ${body.name || ""}: ${body.message || "request failed"}`);
  }
}

// One layout for every email: a greeting, a paragraph, an optional button, a footer line.
function layout({ greeting, lines, button, footer }) {
  const text = [greeting, "", ...lines, ...(button ? ["", button.url] : []), ...(footer ? ["", footer] : [])].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#12302f;max-width:520px">
  <p>${escapeHtml(greeting)}</p>
  ${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("\n  ")}
  ${button ? `<p><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#0b5e59;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">${escapeHtml(button.label)}</a></p>
  <p style="color:#5b6b6d;font-size:13px">Or paste this link into your browser:<br>${escapeHtml(button.url)}</p>` : ""}
  ${footer ? `<p style="color:#5b6b6d;font-size:13px">${escapeHtml(footer)}</p>` : ""}
</div>`;
  return { text, html };
}

export function verificationEmail({ name, instituteName, link }) {
  return {
    subject: "Confirm your email for VaniUpchar",
    ...layout({
      greeting: `Hi ${name},`,
      lines: [`Confirm your email to finish setting up ${instituteName} on VaniUpchar. The link works for 24 hours.`],
      button: { label: "Confirm email", url: link },
      footer: "If you didn't create this account, you can ignore this email.",
    }),
  };
}

export function passwordResetEmail({ name, link }) {
  return {
    subject: "Reset your VaniUpchar password",
    ...layout({
      greeting: `Hi ${name},`,
      lines: ["We received a request to reset your VaniUpchar password. The link works for 1 hour and can be used once."],
      button: { label: "Choose a new password", url: link },
      footer: "If you didn't ask for this, ignore this email; your password stays the same.",
    }),
  };
}

export function appointmentReminderEmail({ name, patientName, caseNumber, when, durationMinutes, link }) {
  return {
    subject: `Reminder: ${patientName} at ${when}`,
    ...layout({
      greeting: `Hi ${name},`,
      lines: [`You have a therapy visit with ${patientName} (${caseNumber}) at ${when}, for ${durationMinutes} minutes.`],
      button: { label: "Open the calendar", url: link },
      footer: "You get this because the visit is booked with you in VaniUpchar.",
    }),
  };
}
