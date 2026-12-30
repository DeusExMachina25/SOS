import "server-only";
import nodemailer from "nodemailer";

export interface EmailAttachment {
  filename: string;
  /** Base64-encoded file content. */
  content: string;
  contentType?: string;
}

export interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: EmailAttachment[];
}

/** A mailbox to send from. Only the address and password are needed for Gmail (use an app password). */
function smtpSettings() {
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  if (!user || !password) return null;
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT) || 465;
  // Google shows app passwords in groups of four; the spaces aren't part of it.
  const pass = host === "smtp.gmail.com" ? password.replace(/\s/g, "") : password;
  return { host, port, user, pass };
}

function resendSettings() {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  return key && from ? { key, from } : null;
}

/** Email is switched off until Resend or a mailbox is set up, so dev and forks send nothing. */
export function emailConfigured() {
  return Boolean(resendSettings() || smtpSettings());
}

/**
 * Sends one email through Resend when it is set up, otherwise through the
 * mailbox. Returns false (and logs) instead of throwing, because an email
 * failure must never undo a payment or booking.
 */
export async function sendEmail(email: Email): Promise<boolean> {
  try {
    const resend = resendSettings();
    if (resend) return await sendWithResend(email, resend);
    const smtp = smtpSettings();
    if (smtp) return await sendWithMailbox(email, smtp);
    return false;
  } catch (e) {
    console.error("Email send failed", e);
    return false;
  }
}

async function sendWithResend(email: Email, { key, from }: { key: string; from: string }) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email.to],
      reply_to: process.env.NEXT_PUBLIC_CONTACT_EMAIL || undefined,
      subject: email.subject,
      text: email.text,
      html: email.html,
      attachments: email.attachments?.map((a) => ({
        filename: a.filename,
        content: a.content,
        content_type: a.contentType,
      })),
    }),
  });
  if (!res.ok) {
    console.error("Email send failed", res.status, await res.text());
    return false;
  }
  return true;
}

async function sendWithMailbox(email: Email, { host, port, user, pass }: NonNullable<ReturnType<typeof smtpSettings>>) {
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465, // never send the password unencrypted
    auth: { user, pass },
    // Give up quickly: a payment or form request may be waiting on this.
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 10_000,
  });
  await transport.sendMail({
    from: `SOS <${user}>`,
    to: email.to,
    replyTo: process.env.NEXT_PUBLIC_CONTACT_EMAIL || undefined,
    subject: email.subject,
    text: email.text,
    html: email.html,
    attachments: email.attachments?.map((a) => ({
      filename: a.filename,
      content: a.content,
      encoding: "base64",
      contentType: a.contentType,
    })),
  });
  return true;
}
