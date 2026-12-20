// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase-functions/logger", () => ({ info: vi.fn(), error: vi.fn() }));
const { sendEmail } = await import("../../../src/backend/functions/src/email/sendEmail.js");

const mail = { to: "a@x.com", toName: "A", subject: "Hi", html: "<p>hi</p>" };

describe("sendEmail switch (EMAILS_ENABLED)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("never mails a placeholder .invalid address, as recipient or cc", async () => {
    vi.stubEnv("EMAILS_ENABLED", "true");
    vi.stubEnv("BREVO_API_KEY", "k");
    vi.stubEnv("BREVO_FROM_EMAIL", "noreply@x.com");
    const fetch = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetch);
    await expect(sendEmail({ ...mail, to: "no-email+94-000001@metropolitanms.invalid" })).resolves.toBe(false);
    expect(fetch).not.toHaveBeenCalled();
    await sendEmail({ ...mail, cc: [{ email: "no-email+1@metropolitanms.invalid" }, { email: "b@x.com" }] });
    expect(JSON.parse(fetch.mock.calls[0][1].body).cc).toEqual([{ email: "b@x.com" }]);
  });

  it("sends nothing while emails are off (default during sync)", async () => {
    vi.stubEnv("EMAILS_ENABLED", "");
    vi.stubEnv("BREVO_API_KEY", "k");
    vi.stubEnv("BREVO_FROM_EMAIL", "noreply@x.com");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await expect(sendEmail(mail)).resolves.toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reports missing credentials when sending is enabled", async () => {
    vi.stubEnv("EMAILS_ENABLED", "true");
    vi.stubEnv("BREVO_API_KEY", "");
    vi.stubEnv("BREVO_FROM_EMAIL", "");
    await expect(sendEmail(mail)).rejects.toThrow("Brevo credentials not configured");
  });

  it("does not expose provider response bodies in errors", async () => {
    vi.stubEnv("EMAILS_ENABLED", "true");
    vi.stubEnv("BREVO_API_KEY", "k");
    vi.stubEnv("BREVO_FROM_EMAIL", "noreply@x.com");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 400, text: () => Promise.resolve("private recipient data") }));
    await expect(sendEmail(mail)).rejects.toThrow(/^Brevo API error 400$/);
  });

  it("does not expose network error details", async () => {
    vi.stubEnv("EMAILS_ENABLED", "true");
    vi.stubEnv("BREVO_API_KEY", "k");
    vi.stubEnv("BREVO_FROM_EMAIL", "noreply@x.com");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("private recipient data")));
    await expect(sendEmail(mail)).rejects.toThrow("Brevo connection failed; delivery outcome is unknown.");
  });

  it("sends through Brevo once switched on", async () => {
    vi.stubEnv("EMAILS_ENABLED", "true");
    vi.stubEnv("BREVO_API_KEY", "k");
    vi.stubEnv("BREVO_FROM_EMAIL", "noreply@x.com");
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });
    vi.stubGlobal("fetch", fetch);
    await expect(sendEmail(mail)).resolves.toBe(true);
    expect(fetch).toHaveBeenCalledWith("https://api.brevo.com/v3/smtp/email", expect.objectContaining({ method: "POST" }));
  });
});
