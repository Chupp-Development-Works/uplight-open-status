// Runs on the public status page. It fetches the page again in the background
// and swaps in what changed, and shows details when you point at a day.
let shown = document.body.innerHTML;

const format = (ms) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "short" }).format(ms);

// The page arrives with times in the owner's time zone. Visitors somewhere else
// get their own, with the original a hover away.
function localize() {
  for (const element of document.querySelectorAll("time[data-at]")) {
    const from = Number(element.dataset.at);
    const to = Number(element.dataset.to);
    if (!from) continue;
    let text = format(from);
    if (to) {
      const [startDay, startClock] = text.split(", ");
      const [endDay, endClock] = format(to).split(", ");
      text = startDay === endDay ? `${startDay}, ${startClock.split(" ")[0]} to ${endClock}` : `${text} to ${format(to)}`;
    }
    if (text === element.textContent) continue;
    element.dataset.note = element.textContent;
    element.textContent = text;
  }
}
localize();

// Folders a visitor closed stay closed, here and on their next visit.
const FOLDERS = "uplight-closed-folders";
let closed = [];
try {
  closed = JSON.parse(localStorage.getItem(FOLDERS)) ?? [];
} catch {
  // No storage in this browser. Folders just open again next time.
}
function closeFolders() {
  for (const folder of document.querySelectorAll(".folder")) {
    if (closed.includes(folder.dataset.folder)) folder.open = false;
  }
}
closeFolders();
document.addEventListener("toggle", (event) => {
  const name = event.target.dataset?.folder;
  if (name === undefined) return;
  closed = closed.filter((other) => other !== name);
  if (!event.target.open) closed.push(name);
  try {
    localStorage.setItem(FOLDERS, JSON.stringify(closed));
  } catch {
    // As above.
  }
}, true);

let pop = null;
let current = null;

function close() {
  pop?.remove();
  current?.classList.remove("on");
  pop = current = null;
}

function open(bar, withLink) {
  if (bar === current) return;
  close();
  current = bar;
  bar.classList.add("on");
  // The browser's own tooltip would show on top of ours.
  if (bar.title) {
    bar.setAttribute("aria-label", bar.title);
    bar.removeAttribute("title");
  }
  pop = document.createElement("div");
  pop.className = "pop";
  pop.setAttribute("role", "status");
  const add = (text, className = "", tag = "p") => {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    pop.append(element);
    return element;
  };
  if (bar.dataset.note) {
    add("On the status page's clock");
    add(bar.dataset.note, "day");
  } else {
    const label = bar.getAttribute("aria-label");
    const split = label.indexOf(": ");
    const summary = label.slice(split + 2);
    add(label.slice(0, split), "day");
    add(summary[0].toUpperCase() + summary.slice(1), `is ${bar.className.replace(/\bon\b/, "")}`);
    const status = ["up", "partial", "down"].find((name) => bar.classList.contains(name)) ?? "none";
    pop.style.setProperty("--mark", `var(--${status})`);
    for (const line of bar.dataset.info?.split("; ") ?? []) add(line);
    if (withLink) add("See this day", "", "a").href = bar.href;
    else if (bar.href && bar.dataset.info) add("Click for details");
  }
  document.body.append(pop);
  const box = bar.getBoundingClientRect();
  const left = Math.min(Math.max(12, box.left + box.width / 2 - pop.offsetWidth / 2), innerWidth - pop.offsetWidth - 12);
  const above = box.top - pop.offsetHeight - 12;
  pop.classList.toggle("below", above <= 8);
  pop.style.setProperty("--tail", `${box.left + box.width / 2 - left}px`);
  pop.style.left = `${left + scrollX}px`;
  pop.style.top = `${(above > 8 ? above : box.bottom + 12) + scrollY}px`;
}

const barAt = (event) => event.target.closest?.(".days > a, .days > i, time[data-note]");

document.addEventListener("pointerover", (event) => {
  if (event.pointerType === "touch") return;
  const bar = barAt(event);
  if (bar) open(bar, false);
  else close();
});
document.addEventListener("click", (event) => {
  if (event.pointerType !== "touch") return;
  const bar = barAt(event);
  if (bar) {
    // There's no hover on a touch screen, so a tap shows the details first.
    event.preventDefault();
    open(bar, Boolean(bar.href));
  } else if (!pop?.contains(event.target)) close();
});
document.addEventListener("focusin", (event) => {
  const bar = barAt(event);
  if (bar?.matches(":focus-visible")) open(bar, false);
});
document.addEventListener("focusout", (event) => {
  if (!pop?.contains(event.relatedTarget)) close();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") return close();
  const bar = barAt(event);
  if (!bar?.matches("a") || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  const bars = [...bar.parentElement.querySelectorAll("a")];
  const next = bars[bars.indexOf(bar) + (event.key === "ArrowLeft" ? -1 : 1)];
  if (!next) return;
  event.preventDefault();
  bar.tabIndex = -1; // One stop per site for the Tab key, not ninety.
  next.tabIndex = 0;
  next.focus();
});

// The Uplight icon already carries the status. An owner's own logo gets a dot
// in the corner while something is wrong.
const DOTS = { partial: "#e5263a", slow: "#d9600a", down: "#e5263a", delayed: "#8a94a6" };
async function markIcon() {
  const link = document.querySelector("link[rel=icon]");
  if (!link) return;
  link.dataset.logo ??= link.href;
  const logo = link.dataset.logo;
  const color = DOTS[Object.keys(DOTS).find((status) => document.body.classList.contains(status))];
  if (!logo.includes("/brand/logo")) return;
  if (!color) {
    link.href = logo;
    return;
  }
  const image = new Image();
  image.src = logo;
  try {
    await image.decode();
  } catch {
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext("2d");
  // An SVG with no size of its own reports 0, so treat it as square.
  const [w, h] = [image.naturalWidth || 64, image.naturalHeight || 64];
  const scale = 64 / Math.max(w, h);
  pen.drawImage(image, (64 - w * scale) / 2, (64 - h * scale) / 2, w * scale, h * scale);
  pen.globalCompositeOperation = "destination-out"; // A clear ring, so the dot stands out on any logo.
  pen.arc(46, 46, 20, 0, 7);
  pen.fill();
  pen.globalCompositeOperation = "source-over";
  pen.beginPath();
  pen.fillStyle = color;
  pen.arc(46, 46, 15, 0, 7);
  pen.fill();
  link.href = canvas.toDataURL();
}
markIcon();

function show(next) {
  shown = next.body.innerHTML;
  document.title = next.title;
  document.body.className = next.body.className;
  document.body.replaceChildren(...next.body.childNodes);
  localize();
  closeFolders();
  const newIcon = next.querySelector("link[rel=icon]");
  if (newIcon) document.querySelector("link[rel=icon]")?.replaceWith(newIcon);
  markIcon();
}

// The visitor's own theme. The server reads the cookie and sends the page that
// way, so there's no flash of the other theme on the next visit.
async function changeLook(form, field) {
  const choice = new FormData(form);
  const theme = choice.get("theme") ?? "";
  // The colors are switched off for themes that only have one set.
  const mode = choice.get("mode") ?? form.querySelector("[name=mode]:checked").value;
  const isDefault = !theme && !mode;
  document.cookie = `uplight=${theme}.${mode}; path=/; samesite=lax; max-age=${isDefault ? 0 : 31_536_000}`;
  try {
    const response = await fetch(location.href, { cache: "no-store" });
    if (!response.ok) throw new Error();
    const next = new DOMParser().parseFromString(await response.text(), "text/html");
    const { scrollTop } = document.getElementById("settings");
    for (const style of document.head.querySelectorAll("style")) style.remove();
    document.head.append(...next.head.querySelectorAll("style"));
    show(next);
    const dialog = document.getElementById("settings");
    dialog?.showModal();
    dialog?.querySelector(`[name=${field}]:checked`)?.focus();
    if (dialog) dialog.scrollTop = scrollTop;
  } catch {
    location.reload();
  }
}
document.addEventListener("change", (event) => {
  const form = event.target.closest("#settings form");
  if (form) changeLook(form, event.target.name);
});
document.addEventListener("click", (event) => {
  if (event.target.closest(".open-settings")) document.getElementById("settings").showModal();
  // A click outside the box lands on the dialog itself.
  else if (event.target.id === "settings") event.target.close();
});

async function refresh() {
  if (pop || !getSelection().isCollapsed) return;
  if (document.querySelector(":focus-visible, dialog[open]")) return;
  try {
    const response = await fetch(location.href, { cache: "no-store" });
    if (!response.ok || response.redirected) return;
    const next = new DOMParser().parseFromString(await response.text(), "text/html");
    if (next.body.innerHTML === shown || pop || document.querySelector("dialog[open]")) return;
    show(next);
  } catch {
    // Offline or a blip. The next try is in 30 seconds.
  }
}
// A tab in the background still updates, so its icon and title show an outage,
// but four times less often.
let ticks = 0;
setInterval(() => {
  if (!document.hidden || ++ticks % 4 === 0) refresh();
}, 30_000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
