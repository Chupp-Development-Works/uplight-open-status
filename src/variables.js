// Every theme sets all of these, so custom CSS works the same in any theme.
export const VARIABLES = [
  ["--bg", "Page background"],
  ["--card", "Background of cards, tables and tiles"],
  ["--ink", "Main text"],
  ["--soft", "Secondary text"],
  ["--line", "Borders and dividers"],
  ["--accent", "Buttons and link underlines (the brand color sets this)"],
  ["--on-accent", "Text on buttons"],
  ["--up", "Up"],
  ["--partial", "Partly down, or a day with some downtime"],
  ["--down", "Down"],
  ["--none", "Days with no data"],
  ["--on-status", "Text on a status-colored background"],
  ["--font", "Text font"],
  ["--heading-font", "Heading font"],
  ["--radius", "Corner rounding"],
  ["--width", "Maximum content width"],
  ["--bar-height", "Height of the daily history bars"],
];

const BLOCK = /<style id="variables">([\s\S]*?)<\/style>/;

export const variableStyles = (source) => source.match(BLOCK)?.[1] ?? "";

// The light-mode values, which come first in each theme.
export function variableDefaults(source) {
  const values = {};
  for (const [, name, value] of variableStyles(source).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) values[name] ??= value.trim();
  return values;
}
