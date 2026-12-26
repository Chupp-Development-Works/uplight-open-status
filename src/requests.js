import { countAttempt } from "./auth.js";
import { isEmail } from "./config.js";
import { forward } from "./notify.js";
import { renderRequestPage } from "./render.js";
import { CODE, DAY_MS, newCode } from "./store.js";
import { buildBrand } from "./view.js";
import { readChoice } from "./visitor.js";

const MAX_BODY_BYTES = 32 * 1024;
const MIN_FILL_MS = 2000;
const MAX_PER_DAY = 200; // Protects the database and inbox from a flood.

const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy": "frame-ancestors 'none'; form-action 'self'",
};

export async function handleRequest(request, env, ctx, { settings, themes }) {
  if (!settings.requests.open) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const now = Date.now();
  const show = (values, status = 200) =>
    new Response(renderRequestPage(themes, settings, {
      ...buildBrand(settings), opened: now, ...values,
      choices: settings.sites.map((s) => ({ id: s.id, name: s.name, selected: s.id === (values.site ?? url.searchParams.get("site")) })),
    }, readChoice(request, settings, themes)), { status, headers: HEADERS });

  if (request.method === "GET" || request.method === "HEAD") {
    const code = url.searchParams.get("sent") ?? "";
    return show({ sent: url.searchParams.has("sent"), code: CODE.test(code) ? code : "" });
  }
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (request.headers.get("Origin") !== url.origin) return new Response("This request came from another site.", { status: 403 });
  const length = request.headers.get("Content-Length");
  if (length === null || Number(length) > MAX_BODY_BYTES) return new Response("Too large", { status: 413 });

  let form;
  try {
    form = await request.formData();
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const text = (name) => String(form.get(name) ?? "").trim();
  const code = newCode();
  const done = new Response(null, { status: 303, headers: { Location: `/request?sent=${code}`, "Cache-Control": "no-store" } });

  // Bots fill the hidden field or answer instantly. They get the same reply as
  // everyone else, so they can't tell they were caught.
  const opened = Number(text("opened"));
  if (text("website") || !(opened > 0) || now - opened < MIN_FILL_MS) return done;

  const values = { site: text("site"), email: text("email"), message: text("message") };
  if (!values.message || values.message.length > 4000) return show({ ...values, problem: "Write a message of up to 4,000 characters." }, 400);
  if (values.email && !isEmail(values.email)) return show({ ...values, problem: "Check your email address, or leave it empty." }, 400);
  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  const busy = "Too many requests right now. Please try again in 15 minutes.";
  if (!(await countAttempt(env.DB, `request:${ip}`, now))) return show({ ...values, problem: busy }, 429);
  const today = await env.DB.prepare("SELECT COUNT(*) AS n FROM requests WHERE created_at > ?").bind(now - DAY_MS).first();
  if (today.n >= MAX_PER_DAY) return show({ ...values, problem: busy }, 429);

  const about = settings.sites.find((s) => s.id === values.site)?.name ?? "Something else";
  await env.DB.prepare("INSERT INTO requests (code, created_at, about, email, message, done, problem) VALUES (?, ?, ?, ?, ?, 0, '')")
    .bind(code, now, about, values.email, values.message).run();

  // Saved first and forwarded after, so a failed email never loses a request.
  ctx.waitUntil((async () => {
    const problems = await forward(env, settings, { id: code, about, email: values.email, message: values.message, sentAt: new Date(now).toISOString() }, url.origin);
    if (problems.length) await env.DB.prepare("UPDATE requests SET problem = ? WHERE code = ?").bind(problems.join(" "), code).run();
  })());
  return done;
}
