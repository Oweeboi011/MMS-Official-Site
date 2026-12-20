import * as logger from "firebase-functions/logger";

function hasEmailCredentials() {
  return Boolean(process.env.BREVO_API_KEY && process.env.BREVO_FROM_EMAIL);
}

// Roster accounts imported without an email carry one on the reserved .invalid domain: never mail it.
const isPlaceholderEmail = (email) => typeof email === "string" && /\.invalid$/i.test(email.trim());
const ccEmail = (c) => (typeof c === "string" ? c : c?.email);

// ── Email sender (Brevo REST API v3) ─────────────────────────────────────────
async function sendEmail({ to, toName, subject, html, cc: allCc = [] }) {
  if (isPlaceholderEmail(to)) {
    logger.info("Email skipped: placeholder address");
    return false;
  }
  const cc = allCc.filter((c) => !isPlaceholderEmail(ccEmail(c)));
  // Off until the switch: the old site still emails members during sync (SOLUTION-PLAN, Open Climbs migration).
  if (process.env.EMAILS_ENABLED !== "true") {
    logger.info("Email skipped: EMAILS_ENABLED is off");
    return false;
  }
  const apiKey = process.env.BREVO_API_KEY;
  const fromEmail = process.env.BREVO_FROM_EMAIL;

  if (!hasEmailCredentials()) {
    throw new Error("Brevo credentials not configured (BREVO_API_KEY / BREVO_FROM_EMAIL)");
  }

  const body = {
    sender: { name: "MMS Open Climbs", email: fromEmail },
    to: [{ email: to, name: toName }],
    subject,
    htmlContent: html,
  };
  if (cc.length > 0) body.cc = cc;

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  }).catch(() => {
    throw new Error("Brevo connection failed; delivery outcome is unknown.");
  });

  if (!res.ok) {
    throw new Error(`Brevo API error ${res.status}`);
  }
  return true;
}

export { hasEmailCredentials, isPlaceholderEmail, sendEmail };
