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

let latest = 0;
async function refresh() {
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
    page.addEventListener("click", (event) => event.preventDefault());
    page.documentElement.scrollTop = scroll;
    note.textContent = "";
  } catch {
    if (turn === latest) note.textContent = "Couldn't update. Check your connection.";
  }
}
refresh();
setInterval(() => {
  if (!document.hidden) refresh();
}, 30_000);

if (form) {
  const unsaved = document.getElementById("unsaved");
  let timer;
  let dirty = false;
  const changed = () => {
    dirty = true;
    unsaved.textContent = "You have unsaved changes.";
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
