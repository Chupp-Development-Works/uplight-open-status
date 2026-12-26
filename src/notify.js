const TIMEOUT_MS = 8000;

const EMAIL_PROBLEMS = {
  E_SENDER_NOT_VERIFIED: "The From address must be on a domain set up in Cloudflare Email Service.",
  E_SENDER_DOMAIN_NOT_AVAILABLE: "The From address must be on a domain set up in Cloudflare Email Service.",
  E_SENDER_DOMAIN_NOT_CONFIGURED: "The From address must be on a domain set up in Cloudflare Email Service.",
  E_EMAIL_SENDING_NOT_READY: "Cloudflare is still setting up email for this domain. Try again later.",
  E_RECIPIENT_NOT_ALLOWED: "The To address isn't a verified destination address in Cloudflare.",
  E_RECIPIENT_PLAN_RESTRICTED: "The To address isn't a verified destination address in Cloudflare.",
};

async function sendEmail(binding, options, title, request) {
  if (!binding) return "This Worker has no EMAIL binding.";
  try {
    await binding.send({
      from: options.emailFrom,
      to: options.emailTo,
      ...(request.email && { replyTo: request.email }),
      subject: `${title}: request about ${request.about}`,
      text: `${request.message}\n\nAbout: ${request.about}\nFrom: ${request.email || "No email given"}`,
    });
    return null;
  } catch (error) {
    console.error("Email failed", error);
    return EMAIL_PROBLEMS[error?.code] ?? `Cloudflare couldn't send it${error?.code ? ` (${error.code})` : ""}.`;
  }
}

async function callWebhook(url, title, request) {
  const summary = `${title}: request about ${request.about}\nFrom: ${request.email || "no email given"}\n\n${request.message}`;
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
export async function forward(env, settings, request) {
  const options = settings.requests;
  const problems = await Promise.all([
    options.emailTo && sendEmail(env.EMAIL, options, settings.title, request),
    options.webhook && callWebhook(options.webhook, settings.title, request),
  ]);
  return problems.filter(Boolean);
}
