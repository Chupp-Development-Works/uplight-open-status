import { alertEmail, ICON_ID, requestEmail } from "./email.js";
import iconDown from "./email-icon-down.png";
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

// `to` has the owner's emailTo, emailFrom and webhook.
async function sendEmail(binding, to, email, { replyTo, picture = icon } = {}) {
  if (!binding) return "This Worker has no EMAIL binding.";
  try {
    await binding.send({
      from: { name: "Uplight", email: to.emailFrom },
      to: to.emailTo,
      ...(replyTo && { replyTo }),
      ...email,
      // Sent along with the email, because many mail apps block outside images.
      attachments: [{ content: picture, filename: "uplight.png", type: "image/png", disposition: "inline", contentId: ICON_ID }],
    });
    return null;
  } catch (error) {
    console.error("Email failed", error);
    return EMAIL_PROBLEMS[error?.code] ?? `Cloudflare couldn't send it${error?.code ? ` (${error.code})` : ""}.`;
  }
}

// Slack reads "text" and Discord reads "content". Discord allows 2,000
// characters, and allowed_mentions stops a visitor pinging @everyone.
async function callWebhook(url, { text, content = text, ...extra }) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, content: content.slice(0, 1900), allowed_mentions: { parse: [] }, ...extra }),
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await response.body?.cancel();
    return response.ok ? null : `The webhook answered with HTTP ${response.status}.`;
  } catch (error) {
    return error?.name === "TimeoutError" ? "The webhook timed out." : "The webhook couldn't be reached.";
  }
}

// Both of these return the problems, so an empty list means it all arrived.
export async function forward(env, settings, { isTest = false, ...request }, origin) {
  const to = settings.requests;
  const text = `${settings.title}: request ${request.id} about ${request.about}\nFrom: ${request.email || "no email given"}\n\n${request.message}`;
  const problems = await Promise.all([
    to.emailTo && sendEmail(env.EMAIL, to, requestEmail(settings, { ...request, isTest }, origin), { replyTo: request.email }),
    to.webhook && callWebhook(to.webhook, { text, request }),
  ]);
  return problems.filter(Boolean);
}

export const channelsIn = ({ emailTo, webhook }) => [emailTo, webhook].filter(Boolean).length;

export async function deliver(env, settings, alert) {
  const to = settings.alerts;
  const { headline, isDown, lines, path } = alert;
  const details = lines.map((line) => `${line.name}: ${line.detail}`);
  const link = `${to.address}${path}`;
  const problems = await Promise.all([
    to.emailTo && sendEmail(env.EMAIL, to, alertEmail(settings, alert), { picture: isDown ? iconDown : icon }),
    to.webhook && callWebhook(to.webhook, {
      text: [headline, ...details, link].join("\n"),
      content: headline, // Discord puts this in the phone notification.
      username: "Uplight",
      embeds: [{
        title: settings.title,
        url: link,
        description: lines.map((line) => `**${line.name}**\n${line.detail}`).join("\n\n").slice(0, 4000),
        color: isDown ? 0xe5484d : 0x2fae7a,
      }],
      alert: { headline, down: isDown, sites: lines.map((line) => ({ name: line.name, status: line.isDown ? "down" : "up", detail: line.detail })) },
    }),
  ]);
  return problems.filter(Boolean);
}
