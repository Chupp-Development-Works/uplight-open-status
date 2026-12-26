import { DAY_MS } from "./store.js";

export const MIN_PASSWORD_LENGTH = 12;
const COOKIE = "uplight_session";
const SESSION_MS = 7 * DAY_MS;
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60_000;

const encoder = new TextEncoder();
const hmacKey = (secret) =>
  crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
const toHex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (hex) => new Uint8Array(hex.match(/../g).map((b) => parseInt(b, 16)));

const sign = async (secret, text) => crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(text));
// crypto.subtle.verify compares in constant time, which === does not.
const verify = async (secret, signature, text) =>
  crypto.subtle.verify("HMAC", await hmacKey(secret), signature, encoder.encode(text));

// Cloudflare sets ctx.access only on requests that Access has authenticated.
// Matching the audience ties it to the one Access application the owner chose,
// so people let in by some other Access policy on the account aren't admins.
export const hasAccess = (access, audience) => Boolean(audience) && access?.aud === audience.trim();

export const passwordMatches = async (given, password) =>
  given.length > 0 && verify(password, await sign(given, "login"), "login");

// Sessions are signed with the password, so changing it signs everyone out.
export async function createSession(password, now) {
  const expires = String(now + SESSION_MS);
  return `${expires}.${toHex(await sign(password, `session:${expires}`))}`;
}

export async function isSignedIn(request, password, now) {
  const cookie = request.headers.get("Cookie")?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d{1,16})\\.([0-9a-f]{64})(?:;|$)`));
  if (!cookie) return false;
  const [, expires, signature] = cookie;
  return Number(expires) > now && verify(password, fromHex(signature), `session:${expires}`);
}

export function sessionCookie(value, url) {
  const secure = url.protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/manage; HttpOnly; SameSite=Strict; Max-Age=${value ? SESSION_MS / 1000 : 0}${secure}`;
}

// Counts the attempt before the password is checked, so a burst of parallel
// guesses can't slip past the limit.
export async function countAttempt(db, ip, now) {
  const cutoff = now - ATTEMPT_WINDOW_MS;
  const existing = await db.prepare("SELECT attempts FROM logins WHERE ip = ? AND since > ?").bind(ip, cutoff).first();
  if (existing?.attempts >= MAX_ATTEMPTS) return false; // No write, so hammering can't use up the daily limit.
  const [, counted] = await db.batch([
    db.prepare("DELETE FROM logins WHERE since <= ?").bind(cutoff),
    db.prepare("INSERT INTO logins (ip, attempts, since) VALUES (?, 1, ?) ON CONFLICT (ip) DO UPDATE SET attempts = attempts + 1 RETURNING attempts").bind(ip, now),
  ]);
  return counted.results[0].attempts <= MAX_ATTEMPTS;
}

export const clearAttempts = (db, ip) => db.prepare("DELETE FROM logins WHERE ip = ?").bind(ip).run();
