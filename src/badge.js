import { escapeHtml } from "./template.js";

const COLORS = { up: "#0f7d57", slow: "#9a5b00", partial: "#9a5b00", down: "#c22f3d" };
const WORDS = { up: "up", slow: "slow", partial: "partly down", down: "down", maintenance: "maintenance", pending: "checking" };

// Close enough for the common sans-serif fonts. textLength does the exact fit.
const widthOf = (text) => [...text].reduce((sum, c) => sum + (/[A-HJ-Z0-9mw%@]/.test(c) ? 8 : /[Iiljtfr.,:;'! ]/.test(c) ? 4.2 : 6.7), 0);

// The small "API: up" image for a readme or a website.
export function badge(label, status) {
  const name = label.length > 40 ? `${label.slice(0, 39)}…` : label;
  const word = WORDS[status] ?? "unknown";
  const [a, b] = [name, word].map((text) => Math.round(widthOf(text)));
  const left = a + 16;
  const wide = left + b + 16;
  const text = (x, width, value) => `<text x="${x}" y="15" textLength="${width}" lengthAdjust="spacingAndGlyphs">${escapeHtml(value)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="22" role="img" aria-label="${escapeHtml(`${name}: ${word}`)}"><title>${escapeHtml(`${name}: ${word}`)}</title><clipPath id="r"><rect width="${wide}" height="22" rx="5"/></clipPath><g clip-path="url(#r)"><rect width="${left}" height="22" fill="#1b2330"/><rect x="${left}" width="${b + 16}" height="22" fill="${COLORS[status] ?? "#5b6780"}"/></g><g fill="#fff" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11.5">${text(8, a, name)}${text(left + 8, b, word)}</g></svg>`;
}
