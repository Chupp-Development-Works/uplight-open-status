// Goes on other websites. It shows a banner only for maintenance that includes
// the site named in data-sites, from the day the owner chose until it ends.
// <script src="https://status.example.com/banner.js" data-sites="website" defer></script>
(() => {
  const script = document.currentScript;
  if (!script) return;
  const feed = new URL("/status.json", script.src);
  const wanted = (script.dataset.sites ?? "").split(",").map((id) => id.trim()).filter(Boolean);
  if (wanted.length === 0) {
    console.warn("Uplight banner: add data-sites with this website's id.");
    return;
  }
  const KEY = "uplight-banner-closed";
  let banner = null;
  let shown = "";

  const closed = () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  };
  const time = (ms) => new Date(ms).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  function show(notice, page) {
    // A change to the times counts as news, so it shows again after being closed.
    const key = `${notice.id} ${notice.active} ${notice.startsAt} ${notice.endsAt}`;
    if (key === shown || key === closed()) return;
    banner?.remove();
    shown = key;
    banner = document.createElement("uplight-banner");
    // A shadow root keeps the website's styles and ours apart.
    const root = banner.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      :host { all: initial; display: block; }
      div { display: flex; align-items: center; gap: 8px 18px; flex-wrap: wrap; padding: 13px 20px; background: var(--uplight-banner, #ffd63d); color: var(--uplight-banner-text, #1d1700); font: 500 16px/1.4 system-ui, sans-serif; }
      p { margin: 0; flex: 1 1 260px; } b { font-weight: 700; } a { color: inherit; text-underline-offset: 3px; }
      button { font: inherit; color: inherit; background: none; border: 0; padding: 6px 8px; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
      :focus-visible { outline: 3px solid currentColor; outline-offset: 2px; }
    </style><div role="status"><p><b></b> <span></span></p><a>See status</a><button type="button">Close</button></div>`;
    const names = notice.sites.filter((site) => wanted.includes(site.id)).map((site) => site.name).join(", ");
    root.querySelector("b").textContent = `${notice.title}.`;
    root.querySelector("span").textContent =
      (notice.active ? `Maintenance is under way until ${time(notice.endsAt)}.` : `Maintenance is planned from ${time(notice.startsAt)} to ${time(notice.endsAt)}.`) +
      (names ? ` Affects ${names}.` : "");
    root.querySelector("a").href = page;
    root.querySelector("button").addEventListener("click", () => {
      try {
        localStorage.setItem(KEY, key);
      } catch {
        // Without storage it comes back on the next page, which is fine.
      }
      hide();
      shown = key;
    });
    document.body.prepend(banner);
  }

  function hide() {
    banner?.remove();
    banner = null;
    shown = "";
  }

  async function check() {
    if (document.hidden) return;
    try {
      const data = await (await fetch(feed)).json();
      const notice = data.maintenance.find(
        (m) =>
          Date.parse(m.bannerFrom) <= Date.now() &&
          Date.parse(m.endsAt) > Date.now() &&
          m.sites.some((site) => wanted.includes(site.id)),
      );
      if (notice) show(notice, data.url);
      else hide();
    } catch {
      // Never let a status problem get in the way of the website itself.
    }
  }
  check();
  setInterval(check, 5 * 60_000);
})();
