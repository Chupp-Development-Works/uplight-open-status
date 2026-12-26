import { html } from "./html.js";
import { formatTime } from "./time.js";

// The emails the owner gets: visitors' requests, and alerts. They wear Uplight's
// own look, not the status page's. Built from tables with inline styles,
// because many mail apps ignore anything newer.
export const ICON_ID = "uplight-icon";

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const DARK = html`<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {
    .page { background: #0c1119 !important; } .card { background: #171e29 !important; } .ink { color: #eef2f8 !important; }
    .soft, .soft a { color: #a3afc3 !important; } .well { background: #0f151e !important; }
    .line { border-color: #2b3546 !important; } .button { background: #52cf9b !important; } .button a { color: #08110d !important; }
  }
  @media (max-width: 480px) { .pad { padding-left: 22px !important; padding-right: 22px !important; } }
</style>`;

const fact = (label, value) => html`<tr>
  <td class="soft line" width="84" valign="top" style="padding:12px 0;border-top:1px solid #e3e8f0;font:15px/22px ${FONT};color:#5b6780">${label}</td>
  <td class="ink line" valign="top" style="padding:12px 0;border-top:1px solid #e3e8f0;font:15px/22px ${FONT};color:#131b28;word-break:break-word">${value}</td></tr>`;

const GOOD = { strip: "#5fd3a0", edge: "#2fae7a" };
const BAD = { strip: "#ff6b5e", edge: "#d63f3f" };

const well = (text, colors) => html`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px"><tr><td class="well ink" bgcolor="#f3f6fa" style="background:#f3f6fa;border-left:4px solid ${colors.edge};border-radius:0 8px 8px 0;padding:18px 20px;font:17px/27px ${FONT};color:#131b28;white-space:pre-line;word-break:break-word">${text}</td></tr></table>`;

// `peek` is the line mail apps show under the subject.
const letter = ({ heading, intro, peek, colors, body, link, button, after, footer }) => html`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${heading}</title>${DARK}</head>
<body class="page" style="margin:0;padding:0;background:#edf0f5">
<div style="display:none;max-height:0;overflow:hidden">${peek.slice(0, 140)}</div>
<table role="presentation" class="page" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#edf0f5"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px">
  <tr><td class="pad" bgcolor="#1b2330" style="background:#1b2330;border-radius:14px 14px 0 0;padding:22px 36px">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="padding-right:12px"><img src="cid:${ICON_ID}" width="40" height="40" alt="" style="display:block;border:0"></td>
      <td style="font:600 20px/40px ${FONT};color:#ffffff">Uplight</td></tr></table></td></tr>
  <tr><td height="4" bgcolor="${colors.strip}" style="height:4px;font-size:0;line-height:0;background:${colors.strip}">&nbsp;</td></tr>
  <tr><td class="card pad" bgcolor="#ffffff" style="background:#ffffff;border-radius:0 0 14px 14px;padding:34px 36px 36px">
    <h1 class="ink" style="margin:0 0 6px;font:600 28px/34px ${FONT};letter-spacing:-.4px;color:#131b28">${heading}</h1>
    <p class="soft" style="margin:0 0 24px;font:16px/24px ${FONT};color:#5b6780">${intro}</p>
    ${body}
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="button" bgcolor="#1b2330" style="background:#1b2330;border-radius:8px"><a href="${link}" style="display:inline-block;padding:13px 24px;font:600 16px/22px ${FONT};color:#ffffff;text-decoration:none">${button}</a></td></tr></table>
    ${after && html`<p class="soft" style="margin:18px 0 0;font:15px/23px ${FONT};color:#5b6780">${after}</p>`}
  </td></tr>
  <tr><td class="soft pad" align="center" style="padding:22px 36px 0;font:13px/20px ${FONT};color:#5b6780">${footer}</td></tr>
</table></td></tr></table></body></html>`.text;

const footerLink = (href, text) => html`<a href="${href}" style="color:#5b6780">${text}</a>`;

export function requestEmail(settings, request, origin) {
  const { id, about, email, message, sentAt, isTest } = request;
  const sent = formatTime(Date.parse(sentAt), settings.timezone);
  const from = email || "No email given";
  const link = `${origin}/manage/requests${isTest ? "" : `/${id}`}`;
  const reply = email && `Reply to this email to answer ${email}.`;
  return {
    subject: isTest ? `${settings.title}: email is working` : `${settings.title}: request ${id} about ${about}`,
    text: [message, "", `Request: ${id}`, `About: ${about}`, `From: ${from}`, `Sent: ${sent}`, "", ...(reply ? [reply] : []), `Open it in Uplight: ${link}`].join("\n"),
    html: letter({
      heading: isTest ? "Email is working" : "New request",
      intro: isTest ? "Requests from your status page will arrive here, looking like this one." : `Someone sent this from ${settings.title}.`,
      peek: message,
      colors: GOOD,
      body: html`${well(message, GOOD)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:14px 0 28px">${fact("Request", html`<strong style="letter-spacing:1px">${id}</strong>`)}${fact("About", about)}${fact("From", email ? html`<a class="ink" href="mailto:${email}" style="color:#131b28">${email}</a>` : from)}${fact("Sent", sent)}</table>`,
      link,
      button: "Open in Uplight",
      after: reply,
      footer: html`Sent by Uplight for ${settings.title}. ${footerLink(`${origin}/manage/requests/settings`, "Change where requests go")}`,
    }),
  };
}

export function alertEmail(settings, { headline, isDown, lines, path }) {
  const { address } = settings.alerts;
  return {
    subject: `${headline} (${settings.title})`,
    text: [...lines.map((line) => `${line.name}\n${line.detail}\n`), `Open it in Uplight: ${address}${path}`].join("\n"),
    html: letter({
      heading: headline,
      intro: `From ${settings.title}.`,
      peek: lines.map((line) => `${line.name}: ${line.detail}`).join(" "),
      colors: isDown ? BAD : GOOD,
      body: html`${lines.map((line) => well(html`<strong>${line.name}</strong><br>${line.detail}`, line.isDown ? BAD : GOOD))}<div style="height:14px;font-size:0;line-height:0">&nbsp;</div>`,
      link: `${address}${path}`,
      button: "Open in Uplight",
      after: isDown && "Open it to post an update for your visitors.",
      footer: html`Sent by Uplight for ${settings.title}. ${footerLink(`${address}/manage/alerts`, "Change your alerts")}`,
    }),
  };
}
