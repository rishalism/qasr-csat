import "server-only";

export interface Email {
  to: { email: string; name?: string }[];
  subject: string;
  text: string;
  html: string;
}

export type SendResult = { ok: true; via: "resend" | "mailpit" | "log" } | { ok: false; error: string };

const FROM_EMAIL = () => process.env.ALERT_FROM_EMAIL ?? "alerts@qasarlaban.test";
const FROM_NAME = "Qasar Laban Alerts";

/**
 * Transport order: Resend (RESEND_API_KEY) in production, Mailpit (MAILPIT_URL)
 * for local development, otherwise log only. Never throws.
 */
export async function sendEmail(mail: Email): Promise<SendResult> {
  if (!mail.to.length) return { ok: true, via: "log" };
  try {
    if (process.env.RESEND_API_KEY) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: `${FROM_NAME} <${FROM_EMAIL()}>`,
          to: mail.to.map((t) => t.email),
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
        }),
      });
      return res.ok ? { ok: true, via: "resend" } : { ok: false, error: `Resend ${res.status}` };
    }
    if (process.env.MAILPIT_URL) {
      const res = await fetch(`${process.env.MAILPIT_URL.replace(/\/$/, "")}/api/v1/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          From: { Email: FROM_EMAIL(), Name: FROM_NAME },
          To: mail.to.map((t) => ({ Email: t.email, Name: t.name ?? "" })),
          Subject: mail.subject,
          Text: mail.text,
          HTML: mail.html,
        }),
      });
      return res.ok ? { ok: true, via: "mailpit" } : { ok: false, error: `Mailpit ${res.status}` };
    }
    console.info(`[email:log] to=${mail.to.map((t) => t.email).join(",")} subject="${mail.subject}"`);
    return { ok: true, via: "log" };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "send failed" };
  }
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
