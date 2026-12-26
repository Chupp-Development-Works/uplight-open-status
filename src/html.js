import { escapeHtml } from "./template.js";

class Html {
  constructor(text) {
    this.text = text;
  }
}

const toText = (value) => {
  if (value instanceof Html) return value.text;
  if (Array.isArray(value)) return value.map(toText).join("");
  return value === undefined || value === null || value === false ? "" : escapeHtml(value);
};

// Escapes every value unless it was also built with html``.
export const html = (strings, ...values) =>
  new Html(strings.reduce((out, part, i) => out + toText(values[i - 1]) + part));

// For markup and CSS written in this project. Never pass it anything a person typed.
export const raw = (text) => new Html(text);
