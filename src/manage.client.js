// Runs in the browser at /manage. Everything still works without it, apart
// from the live view and the Insert buttons.
const frame = document.getElementById("view");
const stage = frame.parentElement;
const note = document.getElementById("view-note");
const form = document.getElementById("look");
let width = 1280;

function fit() {
  // Shrinks a full-size page to fit the pane, so its real layout shows.
  const scale = Math.min(1, stage.clientWidth / width);
  frame.style.width = `${width}px`;
  frame.style.height = `${stage.clientHeight / scale}px`;
  frame.style.transform = `scale(${scale}) translateX(-50%)`;
}
new ResizeObserver(fit).observe(stage);
for (const button of document.querySelectorAll("[data-width]")) {
  button.addEventListener("click", () => {
    width = Number(button.dataset.width);
    for (const other of document.querySelectorAll("[data-width]")) other.setAttribute("aria-pressed", String(other === button));
    fit();
  });
}

// The live view slides in from the side. Your choice is remembered. Until you
// make one, it's open on the Look tab only.
const app = document.querySelector(".app");
const toggle = document.getElementById("toggle-view");
const KEY = "uplight-live-view";
const remember = (value) => {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // Storage can be blocked. The panel still works, it just isn't remembered.
  }
};
const remembered = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const isOpen = () => app.classList.contains("open");
function setOpen(value) {
  app.classList.toggle("open", value);
  toggle.setAttribute("aria-expanded", String(value));
  toggle.hidden = value;
  if (value) refresh();
}
toggle.addEventListener("click", () => {
  setOpen(true);
  remember("open");
  document.getElementById("close-view").focus();
});
document.getElementById("close-view").addEventListener("click", () => {
  setOpen(false);
  remember("closed");
  toggle.focus();
});

const menus = [...document.querySelectorAll(".me")];
document.addEventListener("click", (event) => {
  for (const menu of menus) if (!menu.contains(event.target)) menu.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") for (const menu of menus) menu.open = false;
});

// The windows that the account menu opens.
for (const button of document.querySelectorAll("[data-window]")) {
  const panel = document.getElementById(button.dataset.window);
  const menu = button.closest(".me");
  button.addEventListener("click", () => {
    menu.open = false;
    panel.showModal();
  });
  // A click on the backdrop lands on the dialog itself.
  panel.addEventListener("mousedown", (event) => {
    const box = panel.getBoundingClientRect();
    const isInside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (event.target === panel && !isInside) panel.close();
  });
  // The button it came from is hidden again by now.
  panel.addEventListener("close", () => menu.querySelector("summary").focus());
}

const bannerSite = document.getElementById("banner-site");
if (bannerSite) {
  const code = document.getElementById("banner-code");
  bannerSite.addEventListener("change", () => {
    code.textContent = code.textContent.replace(/data-sites="[^"]*"/, `data-sites="${bannerSite.value}"`);
  });
}

// Copies the code beside the button.
document.addEventListener("click", async (event) => {
  const copy = event.target.closest("[data-copy]");
  if (!copy) return;
  const code = copy.parentElement.querySelector("code");
  try {
    await navigator.clipboard.writeText(code.textContent);
    copy.textContent = "Copied";
  } catch {
    getSelection().selectAllChildren(code);
    copy.textContent = "Press Ctrl+C";
  }
  setTimeout(() => {
    copy.textContent = "Copy";
  }, 2000);
});

function fade(toast) {
  setTimeout(() => {
    toast.classList.add("gone");
    setTimeout(() => toast.remove(), 400);
  }, 5000);
}
function say(message) {
  document.querySelector(".toast")?.remove();
  const toast = document.createElement("p");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.textContent = message;
  document.body.append(toast);
  fade(toast);
}

const toast = document.querySelector(".toast");
if (toast) {
  // Reloading the page shouldn't announce the same thing again.
  const address = new URL(location.href);
  address.searchParams.delete("message");
  address.searchParams.delete("days");
  history.replaceState(null, "", address);
  fade(toast);
}

// One tooltip for anything with data-tip, by mouse or keyboard.
const tip = document.createElement("div");
tip.className = "tip";
tip.setAttribute("role", "tooltip");
tip.hidden = true;
document.body.append(tip);
function showTip(event) {
  const target = event.target.closest?.("[data-tip]");
  tip.hidden = !target;
  if (!target) return;
  tip.textContent = target.dataset.tip;
  const box = target.getBoundingClientRect();
  tip.style.left = `${Math.min(Math.max(8, box.left + box.width / 2 - tip.offsetWidth / 2), innerWidth - tip.offsetWidth - 8)}px`;
  tip.style.top = `${box.top - tip.offsetHeight - 10 > 8 ? box.top - tip.offsetHeight - 10 : box.bottom + 10}px`;
}
document.addEventListener("pointerover", showTip);
document.addEventListener("focusin", showTip);

// A calendar for every date field. Without scripts, the browser's own is used.
const svg = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
const two = (n) => String(n).padStart(2, "0");
const utc = (text) => new Date(`${text}T00:00Z`);
const iso = (date) => date.toISOString().slice(0, 10);
const words = (date, options) => date.toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
let openPicker = null;

function buildPicker(input) {
  const hasTime = input.type === "datetime-local";
  const label = document.querySelector(`label[for="${input.id}"]`);
  const latest = input.max || "9999-12-31";
  const box = document.createElement("div");
  box.className = "picker";
  input.before(box);
  box.append(input);
  const button = document.createElement("button");
  button.type = "button";
  button.id = `${input.id}-button`;
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-expanded", "false");
  box.append(button);
  label?.setAttribute("for", button.id);
  input.type = "hidden";

  const parts = () => {
    const [day = "", time = ""] = input.value.split("T");
    return { day, time };
  };
  const show = () => {
    const { day, time } = parts();
    const text = day ? words(utc(day), { weekday: "short", month: "short", day: "numeric", year: "numeric" }) + (time && `, ${time}`) : "Choose a date";
    button.innerHTML = `<span></span>${svg("M2.500 4h11v9.500h-11zM2.500 7h11M5.500 2v3M10.500 2v3")}`;
    button.firstChild.textContent = text;
  };
  const set = (day, time) => {
    input.value = hasTime ? `${day}T${time || "12:00"}` : day;
    show();
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };

  let panel = null;
  let month = null;
  const close = (refocus) => {
    panel?.remove();
    panel = openPicker = null;
    button.setAttribute("aria-expanded", "false");
    if (refocus) button.focus();
  };
  const draw = (focusDay) => {
    const { day, time } = parts();
    const first = new Date(month);
    const start = new Date(first);
    start.setUTCDate(1 - first.getUTCDay());
    const now = new Date();
    const today = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
    let cells = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => `<span>${d}</span>`).join("");
    for (let i = 0; i < 42; i++) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + i);
      const text = iso(date);
      const classes = [date.getUTCMonth() !== first.getUTCMonth() && "other", text === today && "today"].filter(Boolean).join(" ");
      cells += `<button type="button" data-date="${text}" class="${classes}" aria-pressed="${text === day}" aria-label="${words(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}" tabindex="${text === (focusDay || day || today) ? 0 : -1}"${text > latest ? " disabled" : ""}>${date.getUTCDate()}</button>`;
    }
    const [hour, minute] = (time || "12:00").split(":");
    const choices = (count, step, chosen) =>
      [...new Set([...Array.from({ length: count / step }, (_, i) => two(i * step)), chosen])].sort().map((v) => `<option${v === chosen ? " selected" : ""}>${v}</option>`).join("");
    panel.innerHTML = `<div class="cal-head"><button type="button" data-move="-1" aria-label="Previous month">${svg("M10 3 5 8l5 5")}</button><span role="status">${words(first, { month: "long", year: "numeric" })}</span><button type="button" data-move="1" aria-label="Next month">${svg("M6 3l5 5-5 5")}</button></div><div class="cal-grid">${cells}</div>${hasTime ? `<div class="cal-time"><span>Time</span><select aria-label="Hour">${choices(24, 1, hour)}</select><b>:</b><select aria-label="Minute">${choices(60, 5, minute)}</select><button type="button" class="primary" data-done>Done</button></div>` : ""}`;
    if (focusDay) panel.querySelector(`[data-date="${focusDay}"]`)?.focus();
  };
  const open = () => {
    openPicker?.();
    month = utc(`${(parts().day || iso(new Date())).slice(0, 7)}-01`);
    panel = document.createElement("div");
    panel.className = "cal";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", label?.textContent ?? "Choose a date");
    box.append(panel);
    draw();
    const space = button.getBoundingClientRect();
    panel.classList.toggle("above", space.bottom + panel.offsetHeight + 12 > innerHeight && space.top > panel.offsetHeight + 12);
    button.setAttribute("aria-expanded", "true");
    openPicker = close;
    panel.querySelector('[tabindex="0"]')?.focus();
  };
  button.addEventListener("click", () => (panel ? close() : open()));
  box.addEventListener("click", (event) => {
    const target = event.target.closest("[data-date], [data-move], [data-done]");
    if (!panel || !target) return;
    if (target.dataset.move) {
      month.setUTCMonth(month.getUTCMonth() + Number(target.dataset.move));
      draw();
      panel.querySelector(`[data-move="${target.dataset.move}"]`).focus();
    } else if (target.dataset.date) {
      set(target.dataset.date, parts().time);
      if (hasTime) draw(target.dataset.date);
      else close(true);
    } else close(true);
  });
  box.addEventListener("change", (event) => {
    if (!panel || event.target.tagName !== "SELECT") return;
    const [hour, minute] = [...panel.querySelectorAll("select")].map((s) => s.value);
    set(parts().day || iso(new Date()), `${hour}:${minute}`);
  });
  box.addEventListener("keydown", (event) => {
    if (!panel) return;
    if (event.key === "Escape") return close(true);
    const from = event.target.dataset.date;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!from || !step) return;
    event.preventDefault();
    const to = utc(from);
    to.setUTCDate(to.getUTCDate() + step);
    if (iso(to) > latest) return;
    month = utc(`${iso(to).slice(0, 7)}-01`);
    draw(iso(to));
  });
  // Lets other code change the value and have the button follow.
  input.addEventListener("input", show);
  show();
}
for (const input of document.querySelectorAll('input[type="date"], input[type="datetime-local"]')) buildPicker(input);
document.addEventListener("click", (event) => {
  // The calendar redraws itself on click, so its old buttons are gone by now.
  if (event.target.isConnected && !event.target.closest(".picker")) openPicker?.();
});

let newLogo = "";
let latest = 0;
async function refresh() {
  if (!isOpen()) return;
  const turn = ++latest;
  const options = {};
  if (form) {
    options.method = "POST";
    options.body = new FormData(form);
    options.body.delete("logo"); // No need to upload the file on every change.
  }
  try {
    const response = await fetch("/manage/preview", options);
    const text = await response.text();
    if (turn !== latest) return; // A newer change is already on its way.
    if (!response.ok) {
      note.textContent = response.status === 422 ? text : "Couldn't update. Reload the page.";
      return;
    }
    const page = frame.contentDocument;
    const scroll = page.documentElement?.scrollTop ?? 0;
    page.open();
    page.write(text);
    page.close();
    if (newLogo) showLogo(page);
    page.addEventListener("click", (event) => event.preventDefault());
    page.documentElement.scrollTop = scroll;
    note.textContent = "";
  } catch {
    if (turn === latest) note.textContent = "Couldn't update. Check your connection.";
  }
}
const wide = matchMedia("(min-width: 1001px)").matches;
setOpen(wide && (remembered() ? remembered() === "open" : app.dataset.tab === "look"));

// Keeps this page current. A tiny JSON answer says whether anything is new, and
// only then is the page fetched and the parts marked data-live swapped in. Forms
// are never marked, so nothing you're typing is touched.
const LIVE_MS = 5_000;
const regions = () => document.querySelectorAll("[data-live]");
const lastHtml = new Map([...regions()].map((region) => [region.id, region.innerHTML]));
let version = null;
let asking = false;

async function update() {
  const address = location.href;
  const response = await fetch(address, { cache: "no-store" });
  const next = new DOMParser().parseFromString(await response.text(), "text/html");
  if (!response.ok || address !== location.href) return false; // The filters moved on meanwhile.
  let skipped = false;
  for (const region of regions()) {
    const fresh = next.getElementById(region.id);
    if (!fresh || fresh.innerHTML === lastHtml.get(region.id)) continue;
    // Replacing a button under a click, or one reached by keyboard, would lose it.
    if (region.matches(":active") || region.querySelector(".dragging") || region.contains(document.activeElement)) {
      skipped = true;
      continue;
    }
    lastHtml.set(region.id, fresh.innerHTML);
    region.replaceChildren(...fresh.childNodes);
    tip.hidden = true;
  }
  paintPicked();
  return !skipped;
}

async function poll() {
  if (document.hidden || asking) return;
  asking = true;
  try {
    const response = await fetch("/manage/live.json", { cache: "no-store" });
    if (!response.ok) return;
    const now = (await response.json()).version;
    if (version === null) version = now;
    else if (now !== version) {
      if (await update()) version = now;
      refresh();
    }
  } catch {
    // Offline or signed out. The next try is in a few seconds.
  } finally {
    asking = false;
  }
}
poll();
setInterval(poll, LIVE_MS);

// The small forms for adding and renaming a folder. "toggle" doesn't bubble, so
// it's caught on the way down.
document.addEventListener("toggle", (event) => {
  if (event.target.matches?.(".rename[open]")) event.target.querySelector("input[name=name]").select();
}, true);
function closeForm(form) {
  form.reset();
  const box = form.closest(".rename");
  box.open = false;
  box.querySelector("summary").focus();
}
document.addEventListener("click", (event) => event.target.closest("[data-close]") && closeForm(event.target.form));
document.addEventListener("keydown", (event) => {
  const form = event.key === "Escape" && event.target.closest?.(".rename form");
  if (form) closeForm(form);
});

// Sites: drag a site by its grip, or anywhere on it with a mouse. Folders move by
// their grip, and take their sites along.
const board = document.getElementById("live-sites");
if (board) {
  let drag = null;

  const arrangement = () =>
    JSON.stringify([...board.querySelectorAll(".group")].map((group) => ({ folder: group.dataset.folder, ids: [...group.querySelectorAll("[data-id]")].map((card) => card.dataset.id) })));
  let saved = arrangement();
  let saving = Promise.resolve();

  // One at a time, so a quick second move can't be overtaken by the first.
  const keep = () => {
    saving = saving.then(async () => {
      const groups = arrangement();
      if (groups === saved) return;
      try {
        const response = await fetch("/manage/arrange", { method: "POST", body: new URLSearchParams({ groups }) });
        // A signed-out page answers with a redirect or the sign-in page.
        if (response.status !== 204) throw new Error();
        saved = groups;
        say("Order saved.");
        refresh();
        await update();
        if (!board.querySelector(".dragging")) saved = arrangement();
      } catch {
        say("The new order couldn't be saved. Reload the page and try again.");
      }
    });
  };

  const itemOf = (element) => {
    const head = element.closest(".folder-head");
    return head ? head.closest(".group") : element.closest("[data-id]");
  };
  const isFolder = (item) => item.classList.contains("group");

  // Where the pointer is decides where the item goes. Past the middle of
  // another one means after it.
  function place(x, y) {
    const { item } = drag;
    const under = document.elementFromPoint(x, y);
    if (!under || !board.contains(under)) return;
    if (isFolder(item)) {
      const other = under.closest(".group");
      if (!other || other === item) return;
      const box = other.getBoundingClientRect();
      const before = y < box.top + box.height / 2;
      // Sites without a folder always come first.
      if (before && !other.dataset.folder) return;
      if ((before ? other.previousElementSibling : other.nextElementSibling) !== item) other[before ? "before" : "after"](item);
      return;
    }
    const other = under.closest("[data-id]");
    if (other === item) return;
    if (other) {
      const box = other.getBoundingClientRect();
      const oneColumn = box.width * 1.5 > other.parentElement.clientWidth;
      const before = oneColumn ? y < box.top + box.height / 2 : x < box.left + box.width / 2;
      if ((before ? other.previousElementSibling : other.nextElementSibling) !== item) other[before ? "before" : "after"](item);
      return;
    }
    const list = under.closest(".group")?.querySelector(".modules");
    if (list && list !== item.parentElement) list.append(item);
  }

  function begin() {
    const { item } = drag;
    const model = isFolder(item) ? item.querySelector(".folder-head") : item;
    const box = model.getBoundingClientRect();
    const ghost = model.cloneNode(true);
    ghost.classList.add("ghost");
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.width = `${box.width}px`;
    document.body.append(ghost);
    Object.assign(drag, { ghost, dx: drag.x - box.left, dy: drag.y - box.top, parent: item.parentElement, next: item.nextElementSibling });
    // Keeps the page still under the pointer when a group loses its last site.
    for (const list of board.querySelectorAll(".modules")) list.style.minHeight = `${list.offsetHeight}px`;
    getSelection().removeAllRanges();
    tip.hidden = true;
    item.classList.add("dragging");
    document.documentElement.classList.add("is-dragging");
    requestAnimationFrame(follow);
  }

  // Also scrolls when the pointer is near the top or bottom.
  function follow() {
    if (!drag?.ghost) return; // Dropped.
    const { ghost, x, y, dx, dy } = drag;
    let moved = x !== drag.lastX || y !== drag.lastY;
    drag.lastX = x;
    drag.lastY = y;
    ghost.style.left = `${x - dx}px`;
    ghost.style.top = `${y - dy}px`;
    const edge = 70;
    const by = y < edge ? y - edge : y > innerHeight - edge ? y - innerHeight + edge : 0;
    if (by) {
      let box = board;
      while (box.parentElement && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      const before = box.scrollTop;
      box.scrollBy(0, by / 4);
      moved ||= box.scrollTop !== before;
    }
    // Only when something moved, or the page shifting would count as a move.
    if (moved) place(x, y);
    if (!isFolder(drag.item)) showTarget(drag.item.closest(".group"));
    requestAnimationFrame(follow);
  }

  // Lights up the folder a site is about to go into.
  const showTarget = (group) => {
    for (const other of board.querySelectorAll(".group.over")) if (other !== group) other.classList.remove("over");
    group?.classList.add("over");
  };

  function end(cancelled) {
    const { item, ghost, parent, next } = drag;
    drag = null;
    if (!ghost) return;
    ghost.remove();
    showTarget(null);
    for (const list of board.querySelectorAll(".modules")) list.style.minHeight = "";
    item.classList.remove("dragging");
    document.documentElement.classList.remove("is-dragging");
    document.activeElement?.blur(); // The grip would keep this part of the page from updating.
    if (cancelled) parent.insertBefore(item, next);
    else keep();
  }

  board.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const grip = event.target.closest(".grip");
    if (!grip && (event.pointerType !== "mouse" || event.target.closest("a, button, input, summary, .folder-head"))) return;
    const item = itemOf(event.target);
    if (item) drag = { item, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY };
  });
  document.addEventListener("pointermove", (event) => {
    if (!drag || !event.isPrimary) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    // A few pixels of leeway, so a click isn't taken for a drag.
    if (!drag.ghost && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > 5) begin();
  });
  document.addEventListener("pointerup", () => drag && end(false));
  document.addEventListener("pointercancel", () => drag && end(true));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && drag) return end(true);
    const grip = event.target.closest?.("#live-sites .grip");
    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
    if (!grip || !step || drag) return;
    event.preventDefault();
    const item = itemOf(grip);
    const other = step < 0 ? item.previousElementSibling : item.nextElementSibling;
    if (isFolder(item)) {
      if (!other || !other.dataset.folder) return;
      other[step < 0 ? "before" : "after"](item);
    } else if (other) {
      other[step < 0 ? "before" : "after"](item);
    } else {
      // Past the end of a folder is the next one.
      const group = item.closest(".group");
      const list = (step < 0 ? group.previousElementSibling : group.nextElementSibling)?.querySelector(".modules");
      if (!list) return;
      list[step < 0 ? "append" : "prepend"](item);
    }
    grip.focus();
    grip.scrollIntoView({ block: "nearest" });
    keep();
  });
}

// A newer version on GitHub.
fetch("/manage/update.json").then((response) => response.json()).then(({ latest }) => {
  if (!latest) return;
  const link = document.getElementById("update");
  link.textContent = `Update to ${latest}`;
  link.hidden = false;
}).catch(() => {}); // Not worth a message. The next page tries again.

// Requests: results follow what you type or choose, with no button to press.
const filters = document.getElementById("filters");
if (filters) {
  let timer;
  const apply = () => {
    const chosen = [...new FormData(filters)].filter(([, value]) => value);
    history.replaceState(null, "", `/manage/requests${chosen.length ? `?${new URLSearchParams(chosen)}` : ""}`);
    update().catch(() => {}); // Offline. The next change or check tries again.
  };
  filters.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(apply, 250);
  });
  filters.addEventListener("submit", (event) => {
    event.preventDefault();
    clearTimeout(timer);
    apply();
  });
}
document.addEventListener("visibilitychange", poll);

// Puts a logo that hasn't been uploaded yet into the preview.
function showLogo(page) {
  for (const brand of page.querySelectorAll(".brand")) {
    let image = brand.querySelector(".logo");
    if (!image) {
      image = page.createElement("img");
      image.className = "logo";
      brand.prepend(image);
    }
    image.src = newLogo;
  }
}

// Data tab: click a day to pick it, shift-click to pick a range.
let picked = null;
function paintPicked() {
  if (!picked) return;
  for (const bar of document.querySelectorAll(".strip i")) {
    bar.classList.toggle("picked", bar.parentElement.dataset.site === picked.site && bar.dataset.day >= picked.from && bar.dataset.day <= picked.to);
  }
}
document.addEventListener("click", (event) => {
  const strip = event.target.closest(".strip");
  const day = event.target.dataset.day;
  if (!strip || !day || event.target.classList.contains("none")) return;
  const [site, from, to] = ["site", "from", "to"].map((id) => document.getElementById(id));
  const extend = event.shiftKey && site.value === strip.dataset.site;
  site.value = strip.dataset.site;
  if (!extend) from.value = to.value = day;
  else if (day < from.value) from.value = day;
  else to.value = day;
  for (const field of [from, to]) field.dispatchEvent(new Event("input"));
  picked = { site: site.value, from: from.value, to: to.value };
  paintPicked();
});

// The logo box, on the Look tab and on each site.
function pickLogo(onPick) {
  const drop = document.getElementById("drop");
  const input = document.getElementById("logo");
  const name = document.getElementById("logo-name");
  input.addEventListener("change", () => {
    const file = input.files[0];
    if (!file) return;
    const problem = !input.accept.split(",").includes(file.type) ? "That isn't a PNG, JPEG, WebP or SVG." : file.size > 200 * 1024 ? "That file is over 200 KB. Try a smaller one." : "";
    if (problem) {
      input.value = "";
      name.textContent = problem;
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      drop.querySelector(".tiles").hidden = false;
      for (const image of drop.querySelectorAll("img")) image.src = reader.result;
      name.textContent = `${file.name}, ready to save`;
      if (input.form.elements.removeLogo) input.form.elements.removeLogo.checked = false;
      onPick?.(reader.result);
    };
    reader.readAsDataURL(file);
  });
  // The file input covers the whole box, so the browser handles the drop itself.
  for (const type of ["dragenter", "dragover"]) drop.addEventListener(type, () => drop.classList.add("over"));
  for (const type of ["dragleave", "drop"]) drop.addEventListener(type, () => drop.classList.remove("over"));
}
if (!form && document.getElementById("drop")) pickLogo();

if (form) {
  // The save button appears once there is something to save.
  const saveBar = document.getElementById("save");
  saveBar.classList.add("idle");
  let timer;
  let dirty = false;
  const changed = () => {
    dirty = true;
    saveBar.classList.remove("idle");
    clearTimeout(timer);
    timer = setTimeout(refresh, 250);
  };
  form.addEventListener("input", (event) => {
    if (event.target.name === "accent") form.elements.useAccent.checked = true;
    if (event.target.name === "theme") showValues(event.target.value);
    changed();
  });
  form.addEventListener("submit", () => {
    dirty = false;
  });
  addEventListener("beforeunload", (event) => {
    if (dirty) event.preventDefault();
  });

  const showValues = (theme) => {
    for (const row of document.querySelectorAll("tr[data-values]")) {
      const value = JSON.parse(row.dataset.values)[theme] ?? "";
      row.querySelector(".value").textContent = value;
      const swatch = row.querySelector(".swatch");
      if (/^(#|light-dark)/.test(value)) swatch.style.background = value;
      else swatch.removeAttribute("style");
    }
  };

  // Compares the browser's time zone with the one the status page uses.
  const zone = document.getElementById("zone");
  const mine = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const compareZones = () => {
    const chosen = form.elements.timezone.value;
    zone.hidden = !mine || mine === chosen || ![...form.elements.timezone.options].some((o) => o.value === mine);
    zone.querySelector("span").textContent = `You're in ${mine}, but the status page uses ${chosen}.`;
  };
  form.elements.timezone.addEventListener("change", compareZones);
  zone.querySelector("button").addEventListener("click", () => {
    form.elements.timezone.value = mine;
    compareZones();
    changed();
  });
  compareZones();

  pickLogo((data) => {
    newLogo = data;
    changed();
  });

  const css = form.elements.css;
  for (const button of document.querySelectorAll(".insert")) {
    button.addEventListener("click", () => {
      const row = button.closest("tr");
      const name = row.dataset.name;
      if (!new RegExp(`${name}\\s*:`).test(css.value)) {
        const line = `  ${name}: ${row.querySelector(".value").textContent};\n`;
        const root = css.value.match(/:root\s*\{[ \t]*\n?/);
        css.value = root
          ? css.value.slice(0, root.index) + ":root {\n" + line + css.value.slice(root.index + root[0].length)
          : `:root {\n${line}}\n${css.value}`;
        changed();
      }
      const at = css.value.search(new RegExp(`${name}\\s*:`)) + name.length + 2;
      css.focus();
      css.setSelectionRange(at, css.value.indexOf(";", at)); // Ready to type a new value.
    });
  }
}
