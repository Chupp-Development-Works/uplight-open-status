// The Uplight icon: an arrow whose shaft is a beam of light. The beam follows
// the overall status, so an outage shows in the browser tab.
// Not covered by the software license. See BRAND.md.
const BEAMS = { up: "#5fd3a0", partial: "#f5b041", slow: "#f5b041", delayed: "#f5b041", down: "#ff6b5e" };

export const uplightIcon = (status) => {
  const color = BEAMS[status] ?? "#aab6c6";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${color}" stop-opacity=".1"/><stop offset=".65" stop-color="${color}"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="#1b2330"/><path d="M26 56V31l6-6 6 6v25z" fill="url(#beam)"/><path d="M14 30 32 12l18 18" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
};
