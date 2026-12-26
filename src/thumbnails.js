// Small drawings of each theme for the picker, in that theme's own colors.
const bars = (x, y, width, height, color, count = 18) =>
  Array.from({ length: count }, (_, i) => `<rect x="${(x + (i * width) / count).toFixed(1)}" y="${y}" width="${(width / count - 0.9).toFixed(1)}" height="${height}" rx=".4" fill="${color}"/>`).join("");
const block = (x, y, width, height, color, radius = 1) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${color}"/>`;
const wave = (x, y, width, color) =>
  `<path d="M${x} ${y}l${width * 0.15} -3 ${width * 0.15} 2 ${width * 0.15} -5 ${width * 0.15} 4 ${width * 0.2} -2 ${width * 0.2} 1" fill="none" stroke="${color}" stroke-width="1.2" stroke-linejoin="round"/>`;

const DRAWINGS = {
  standard: (v) => block(24, 14, 62, 8, v.ink) + block(24, 26, 26, 2.5, v.soft) + [36, 65].map((y) => block(24, y, 112, 25, v.card, 3) + block(30, y + 5, 22, 3, v.ink) + bars(30, y + 13, 100, 7, v.up)).join(""),
  split: (v) => block(0, 0, 66, 96, v.up, 0) + block(8, 68, 44, 7, v.onStatus) + block(8, 79, 28, 7, v.onStatus) + [12, 38, 64].map((y) => block(76, y, 24, 3, v.ink) + bars(76, y + 8, 74, 8, v.up)).join(""),
  banner: (v) => block(0, 0, 160, 46, v.up, 0) + block(16, 24, 82, 12, v.onStatus) + [56, 74].map((y) => block(16, y, 26, 3, v.ink) + bars(62, y, 82, 8, v.up)).join(""),
  compact: (v) => block(14, 12, 36, 4, v.ink) + block(120, 12, 26, 4, v.up) + [30, 43, 56, 69, 82].map((y) => block(14, y, 24, 3, v.ink) + bars(56, y - 2, 60, 6, v.up) + block(130, y, 16, 3, v.soft)).join(""),
  panels: (v) => block(12, 9, 34, 4, v.ink) + [[12, 20], [83, 20], [12, 56], [83, 56]].map(([x, y]) => block(x, y, 65, 32, v.card, 3) + block(x + 6, y + 6, 24, 6, v.ink) + wave(x + 6, y + 21, 53, v.up) + bars(x + 6, y + 24, 53, 4, v.up, 14)).join(""),
  board: (v) => [[6, 8, 72, 40], [82, 8, 72, 40], [6, 52, 148, 38]].map(([x, y, w, h], i) => block(x, y, w, h, i === 1 ? v.down : v.card, 3) + block(x + 6, y + 6, 34, 7, i === 1 ? v.onStatus : v.ink) + bars(x + 6, y + h - 9, w - 12, 4, i === 1 ? v.onStatus : v.up)).join(""),
  journal: (v) => block(14, 12, 86, 10, v.ink, 0) + block(14, 34, 72, 0.8, v.soft, 0) + [42, 64].map((y) => block(14, y, 30, 3.5, v.ink) + block(14, y + 7, 66, 2, v.soft) + block(14, y + 12, 52, 2, v.soft)).join("") + [36, 54, 72].map((y) => block(104, y, 20, 3, v.ink) + bars(104, y + 6, 42, 5, v.up, 14)).join(""),
};

export function thumbnail(id, values) {
  const v = Object.fromEntries(["ink", "soft", "card", "up", "down"].map((name) => [name, values[`--${name}`]]));
  v.onStatus = values["--on-status"];
  // A theme someone adds later has no drawing, so it gets the standard one.
  return `<svg viewBox="0 0 160 96" aria-hidden="true">${block(0, 0, 160, 96, values["--bg"], 0)}${(DRAWINGS[id] ?? DRAWINGS.standard)(v)}</svg>`;
}
