// The Uplight icon: a U holding a status dot. The dot follows the overall
// status, so an outage shows in the browser tab.
const DOTS = { up: "#5fd3a0", partial: "#f5b041", delayed: "#f5b041", down: "#ff6b5e" };

export const uplightIcon = (status) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#1b2330"/><path d="M17 17v17a15 15 0 0 0 30 0V17" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><circle cx="32" cy="21" r="7.5" fill="${DOTS[status] ?? "#aab6c6"}"/></svg>`;
