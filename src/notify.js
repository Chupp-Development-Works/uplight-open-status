import { ICON_ID, requestEmail } from "./email.js";
import icon from "./email-icon.png";

const TIMEOUT_MS = 8000;

const EMAIL_PROBLEMS = {
  E_SENDER_NOT_VERIFIED: "The From address must be on a domain set up in Cloudflare Email Service.",
  E_SENDER_DOMAIN_NOT_AVAILABLE: "The From address must be on a domain set up in Cloudflare Email Service.",
  E_SENDER_DOMAIN_NOT_CONFIGURED: "The From address must be on a domain set up in Cloudflare Email Service.",
  E_EMAIL_SENDING_NOT_READY: "Cloudflare is still setting up email for this domain. Try again later.",
  E_RECIPIENT_NOT_ALLOWED: "The To address isn't a verified destination address in Cloudflare.",
  E_RECIPIENT_PLAN_RESTRICTED: "The To address isn't a verified destination address in Cloudflare.",
};

async function sendEmail(binding, settings, request, origin) {
  if (!binding) return "This Worker has no EMAIL binding.";
  try {
    await binding.send({
      from: { name: "Uplight", email: settings.requests.emailFrom },
      to: settings.requests.emailTo,
      ...(request.email && { replyTo: request.email }),
      ...requestEmail(settings, request, origin),
      // Sent along with the email, because many mail apps block outside images.
      attachments: [{ content: icon, filename: "uplight.png", type: "image/png", disposition: "inline", contentId: ICON_ID }],
    });
    return null;
  } catch (error) {
    console.error("Email failed", error);
    return EMAIL_PROBLEMS[error?.code] ?? `Cloudflare couldn't send it${error?.code ? ` (${error.code})` : ""}.`;
  }
}

async function callWebhook(url, title, request) {
  const summary = `${title}: request ${request.id} about ${request.about}\nFrom: ${request.email || "no email given"}\n\n${request.message}`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Slack reads "text" and Discord reads "content". Discord allows 2,000
      // characters, and allowed_mentions stops a visitor pinging @everyone.
      body: JSON.stringify({ text: summary, content: summary.slice(0, 1900), allowed_mentions: { parse: [] }, request }),
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await response.body?.cancel();
    return response.ok ? null : `The webhook answered with HTTP ${response.status}.`;
  } catch (error) {
    return error?.name === "TimeoutError" ? "The webhook timed out." : "The webhook couldn't be reached.";
  }
}

// Returns the problems, so an empty list means everything was delivered.
export async function forward(env, settings, { isTest = false, ...request }, origin) {
  const options = settings.requests;
  const problems = await Promise.all([
    options.emailTo && sendEmail(env.EMAIL, settings, { ...request, isTest }, origin),
    options.webhook && callWebhook(options.webhook, settings.title, request),
  ]);
  return problems.filter(Boolean);
}
