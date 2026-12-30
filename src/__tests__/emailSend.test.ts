import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const sendMail = vi.hoisted(() => vi.fn());
const createTransport = vi.hoisted(() => vi.fn(() => ({ sendMail })));
vi.mock("nodemailer", () => ({ default: { createTransport } }));

import { emailConfigured, sendEmail } from "@/lib/email/send";

const email = {
  to: "asha@example.com",
  subject: "Booked",
  text: "Hi",
  html: "<p>Hi</p>",
  attachments: [{ filename: "session.ics", content: "QkVHSU4=", contentType: "text/calendar" }],
};
const fetchMock = vi.fn();

beforeEach(() => {
  for (const key of ["RESEND_API_KEY", "EMAIL_FROM", "SMTP_USER", "SMTP_PASSWORD", "SMTP_HOST", "SMTP_PORT", "NEXT_PUBLIC_CONTACT_EMAIL"]) vi.stubEnv(key, "");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset().mockResolvedValue({ ok: true });
  sendMail.mockReset().mockResolvedValue({});
  createTransport.mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sendEmail", () => {
  it("sends nothing until a mailbox or Resend is set up", async () => {
    expect(emailConfigured()).toBe(false);
    expect(await sendEmail(email)).toBe(false);
    expect(createTransport).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends through Gmail with only an address and an app password", async () => {
    vi.stubEnv("SMTP_USER", "sos@gmail.com");
    vi.stubEnv("SMTP_PASSWORD", "abcd efgh ijkl mnop");
    expect(emailConfigured()).toBe(true);
    expect(await sendEmail(email)).toBe(true);
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: "sos@gmail.com", pass: "abcdefghijklmnop" } }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "SOS <sos@gmail.com>",
        to: "asha@example.com",
        attachments: [{ filename: "session.ics", content: "QkVHSU4=", encoding: "base64", contentType: "text/calendar" }],
      }),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("prefers Resend once it is set up", async () => {
    vi.stubEnv("SMTP_USER", "sos@gmail.com");
    vi.stubEnv("SMTP_PASSWORD", "secret");
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "SOS <bookings@sos.test>");
    expect(await sendEmail(email)).toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("reports a failure instead of throwing, so a booking is never undone", async () => {
    vi.stubEnv("SMTP_USER", "sos@gmail.com");
    vi.stubEnv("SMTP_PASSWORD", "wrong");
    vi.spyOn(console, "error").mockImplementation(() => {});
    sendMail.mockRejectedValue(new Error("535 Username and Password not accepted"));
    expect(await sendEmail(email)).toBe(false);
  });
});
