import { MIN_PASSWORD_LENGTH } from "./auth.js";
import { allGroups, BEAT_EVERY, isHeartbeat, KEEP_DAYS, LEAD_DAYS, MAX_FOLDER_NAME, MAX_SITES, METHODS } from "./config.js";
import { HOME, version } from "./update.js";
import { DAY_MS } from "./store.js";
import { html, raw } from "./html.js";
import { FONT_CSS } from "./partials.js";
import { uplightIcon } from "./icon.js";
import { thumbnail } from "./thumbnails.js";
import { dayOf, duration, formatTime, toInput } from "./time.js";
import { VARIABLES } from "./variables.js";

const MESSAGES = {
  saved: "Saved. Visitors see it within a minute.",
  "saved-alerts": "Saved.",
  removed: "Removed.",
  "to-done": "Moved to Done.",
  "to-archive": "Moved to Archive.",
  "to-inbox": "Moved to the inbox.",
  sent: "Test sent. Check that it arrived.",
  posted: "Update posted.",
  incident: "Posted. Visitors see it within a minute. Remember to resolve it here when it's over.",
  resolved: "Resolved.",
  beat: "Saved. Now set up the ping below.",
  ended: "Maintenance ended. Checks start again within a minute.",
};
const STATUS = { up: "Up", slow: "Slow", down: "Down", maintenance: "Maintenance", pending: "Checking" };

const CSS = html`<style>${raw(FONT_CSS)}
  :root { --bg: #f2f4f8; --card: #fff; --well: #f6f8fb; --side: #101722; --ink: #131b28; --soft: #56617a; --line: #dfe4ec; --field: #b4bdcc; --accent: #131b28; --on: #fff; --pick: #2456c4; --good: #0f7d57; --warn: #935900; --bad: #c22f3d; --font: "Uplight Sans", system-ui, sans-serif; }
  @media (prefers-color-scheme: dark) { :root { color-scheme: dark; --bg: #0e131b; --card: #171e29; --well: #0f151e; --side: #090d13; --ink: #eef2f8; --soft: #99a5ba; --line: #28324380; --field: #45526a; --accent: #eef2f8; --on: #0e131b; --pick: #8fb4ff; --good: #52cf9b; --warn: #eab04a; --bad: #ff8585; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 1rem/1.5 var(--font); font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased; }
  .app { height: 100vh; height: 100dvh; display: grid; grid-template-columns: 260px minmax(0, 1fr) 0px; transition: grid-template-columns .28s ease; overflow: hidden; }
  .app.open { grid-template-columns: 260px minmax(0, 1fr) minmax(380px, 44vw); } @media (prefers-reduced-motion: reduce) { .app { transition: none; } }
  @supports not selector(::-webkit-scrollbar) { * { scrollbar-width: thin; scrollbar-color: var(--field) transparent; } } ::-webkit-scrollbar { width: 14px; height: 14px; } ::-webkit-scrollbar-thumb { background: var(--field); border: 4px solid transparent; border-radius: 99px; background-clip: padding-box; } ::-webkit-scrollbar-thumb:hover { background-color: var(--soft); } ::-webkit-scrollbar-corner { background: none; }
  .tip { position: fixed; z-index: 20; max-width: 300px; padding: 9px 13px; border-radius: 9px; background: var(--ink); color: var(--bg); font-size: .95rem; line-height: 1.4; pointer-events: none; white-space: pre-line; }
  .side { background: var(--side); color: #c3cddd; padding: 24px 14px 20px; display: flex; flex-direction: column; gap: 28px; position: relative; z-index: 5; min-height: 0; }
  .who { display: flex; align-items: center; gap: 12px; padding: 0 10px; color: #fff; font-weight: 600; line-height: 1.25; } .who img { width: 34px; height: 34px; object-fit: contain; flex: none; } .who span { min-width: 0; overflow-wrap: break-word; }
  nav { display: flex; flex-direction: column; gap: 3px; }
  nav a { padding: 10px 12px; border-radius: 8px; color: inherit; text-decoration: none; display: flex; align-items: center; gap: 12px; } nav svg { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; } nav a > span { margin-left: auto; display: flex; } nav a > span:empty { display: none; } nav a:hover { color: #fff; background: #ffffff0d; }
  nav a[aria-current] { background: #ffffff1a; color: #fff; font-weight: 600; } .count { background: #52cf9b; color: #08110d; border-radius: 99px; padding: 0 8px; font-size: .875rem; line-height: 1.5; font-weight: 600; align-self: center; }
  .side-end { margin-top: auto; display: grid; gap: 4px; }
  .me { margin: 0; position: relative; min-width: 0; } .me summary { list-style: none; display: flex; align-items: center; gap: 11px; padding: 8px 10px; border-radius: 8px; margin: 0; color: #fff; font-weight: 500; } .me summary::-webkit-details-marker { display: none; } .me summary:hover, .me[open] summary { background: #ffffff14; }
  .face { width: 34px; height: 34px; border-radius: 50%; background: #52cf9b; color: #08110d; display: grid; place-items: center; font-weight: 700; flex: none; } .face svg { width: 22px; height: 22px; fill: currentColor; } .face img { width: 100%; height: 100%; border-radius: 50%; } .face:has(.cf) { background: #fff; } .face .cf { width: 25px; height: auto; border-radius: 0; }
  .me .who-am-i { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .menu { position: absolute; bottom: calc(100% + 8px); left: 0; right: 0; min-width: 232px; background: #2b3547; color: #fff; border-radius: 10px; padding: 14px 8px 12px; z-index: 5; box-shadow: 0 12px 40px #0006; } .menu p { margin: 0; padding: 0 10px; overflow-wrap: anywhere; } .menu .soft { color: #b9c4d6; font-size: .95rem; }
  .menu :is(a, button) { display: block; width: 100%; padding: 9px 10px; border: 0; border-radius: 7px; background: none; color: #fff; font: inherit; font-weight: 500; text-align: left; text-decoration: none; } .menu :is(a, button):hover { background: #ffffff17; } .menu .name { font-size: .97rem; } .menu p + :is(a, button) { margin-top: 7px; } .menu .version { border-top: 1px solid #ffffff24; margin: 8px 0 0; padding-top: 11px; }
  .center { position: relative; min-width: 0; min-height: 0; } main { height: 100%; overflow: auto; padding: 32px clamp(20px, 3vw, 48px) 0; } .has-view main { padding-right: clamp(62px, 5vw, 80px); } main > * { max-width: 1320px; margin-inline: auto; } main::after { content: ""; display: block; height: 48px; }
  .handle { position: absolute; right: 0; top: 50%; translate: 0 -50%; writing-mode: vertical-rl; border-radius: 10px 0 0 10px; border-right: 0; padding: 18px 9px; z-index: 2; }
  .modules { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(330px, 100%), 1fr)); gap: 18px; } .modules > .wide { grid-column: 1 / -1; } .modules .card > h2:first-child { margin-top: 0; } .modules .field:last-child, .modules .card > p:last-child { margin-bottom: 0; }
  .side-end .update[hidden] { display: none; } .side-end .update { display: block; padding: 10px 14px; border-radius: 9px; background: #ffd63d; color: #1d1700; font-weight: 600; text-decoration: none; } .side-end .update:hover { background: #ffe06b; } ol { padding-left: 1.3em; margin: 6px 0 0; } ol li { margin-top: 5px; }
  .grip { margin-left: auto; border-color: transparent; background: none; cursor: grab; touch-action: none; } .grip svg { stroke-width: 2.6; } .folder-head .grip { margin: 0 -8px 0 -9px; }
  .dragging { opacity: .35; outline: 2px dashed var(--pick); outline-offset: 2px; border-radius: 12px; } .ghost { position: fixed; z-index: 40; margin: 0; pointer-events: none; box-shadow: 0 18px 44px #0005; rotate: 1.2deg; } .folder-head.ghost { background: var(--card); padding: 12px 18px; border-radius: 12px; }
  .is-dragging, .is-dragging * { cursor: grabbing !important; user-select: none; } .group > .modules:empty { min-height: 76px; border: 2px dashed var(--field); border-radius: 12px; } .group.over { outline: 3px solid var(--pick); outline-offset: 3px; border-radius: 16px; } .is-folder { margin-top: 22px; padding: 16px 18px 18px; border: 1px solid var(--field); border-radius: 16px; } .is-folder > .modules:empty::before { content: "Drag sites in here"; margin: auto; color: var(--soft); }
  .rename > summary { margin: 0; font-weight: 500; } .head:has(.new-folder) { align-items: center; } .head .new-folder { margin: 0 0 0 auto; } .new-folder .button { color: var(--ink); text-decoration: none; } .folder-head .rename, .folder-head form { display: flex; align-items: center; } .folder-head { align-items: baseline; } .folder-head .grip { align-self: center; } .link { border: 0; background: none; padding: 0; color: var(--soft); text-decoration: underline; text-underline-offset: .2em; font-weight: inherit; } .is-dragging .handle { visibility: hidden; } .group[data-folder=""] > .modules:empty::before { content: "Drag a site here to take it out of its folder"; margin: auto; color: var(--soft); }
  .folder-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; margin: 0 0 14px; } .folder-head h2 { margin: 0; } .folder-head form { margin: 0; } .folder-head .rename { margin: 0; } .rename summary { cursor: pointer; color: var(--soft); text-decoration: underline; text-underline-offset: .2em; list-style: none; } .rename summary::-webkit-details-marker { display: none; } .rename[open] summary { display: none; } .rename form { flex-wrap: nowrap; } .rename form input[name=name] { width: 220px; min-width: 0; flex: 0 1 220px; } .rename form button { flex: none; }
  @media (max-width: 620px) { .head:has(.new-folder[open]) { flex-wrap: wrap; } .head .new-folder[open], .folder-head .rename[open] { order: 1; flex: 1 1 100%; min-width: 0; } .rename[open] form input[name=name] { width: 0; flex: 1 1 0; } .rename[open] button { padding-inline: 12px; } }
  .site-card { display: flex; flex-direction: column; gap: 16px; max-width: 560px; } .site-card .row { display: flex; justify-content: space-between; gap: 14px; align-items: baseline; } .site-card .url { overflow-wrap: anywhere; margin: 2px 0 0; } .site-card .actions { margin-top: auto; } .site-card .state { white-space: nowrap; }
  .site-card .spark { width: 100%; height: 64px; border-bottom: 1px solid var(--line); } .no-chart { height: 64px; display: grid; place-items: center; background: var(--well); border-radius: 8px; margin: 0; } .site-card .row.soft { font-size: .95rem; margin-top: -6px; } .push { margin-left: auto; }
  .drop { border: 2px dashed var(--field); border-radius: 12px; padding: 18px; display: block; margin: 0; font-weight: normal; position: relative; } .drop:hover, .drop.over { border-color: var(--pick); background: var(--well); } .drop:focus-within { outline: 3px solid var(--pick); outline-offset: 2px; }
  .drop input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; } .tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; } .tiles span { height: 112px; border-radius: 9px; display: grid; place-items: center; background: #fff; box-shadow: inset 0 0 0 1px var(--line); padding: 16px; } .tiles span + span { background: #0e131b; } .tiles img { max-width: 100%; height: 72px; object-fit: contain; }
  details.fold { margin: 0; } .fold > summary { margin: 0; font-size: 1.25rem; display: flex; align-items: center; gap: 12px; list-style: none; } .fold > summary::-webkit-details-marker { display: none; } .fold > summary::after { content: ""; width: 9px; height: 9px; border: solid currentColor; border-width: 0 2px 2px 0; rotate: 45deg; margin-left: auto; margin-right: 6px; transition: rotate .2s; } .fold[open] > summary::after { rotate: 225deg; } .fold[open] > summary { margin-bottom: 20px; } .fold summary .soft { font-size: 1rem; font-weight: normal; }
  .css { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(380px, 100%), 1fr)); gap: 24px 32px; } .css textarea { min-height: 420px; resize: vertical; } .vars { max-height: 420px; overflow: auto; }
  .strip { display: flex; align-items: flex-end; gap: 2px; height: 44px; margin: 14px 0 0; } .strip i { flex: 1; height: 100%; border-radius: 2px; cursor: pointer; background: linear-gradient(to top, var(--good) var(--ok, 100%), var(--bad) 0); } .strip .none { height: 3px; background: var(--field); cursor: default; } .strip .removed { background: none; box-shadow: inset 0 0 0 1px var(--soft); } .strip i.picked { outline: 2px solid var(--pick); outline-offset: 1px; }
  .picker { position: relative; } .picker > button { width: 100%; text-align: left; font-weight: normal; background: var(--well); padding: 10px 13px; display: flex; justify-content: space-between; align-items: center; gap: 10px; } .picker > button svg { width: 18px; height: 18px; fill: none; stroke: var(--soft); stroke-width: 1.6; flex: none; }
  .cal { position: absolute; z-index: 6; top: calc(100% + 6px); left: 0; width: 304px; background: var(--card); border: 1px solid var(--field); border-radius: 12px; padding: 14px; box-shadow: 0 14px 44px #0005; } .cal.above { top: auto; bottom: calc(100% + 6px); }
  .cal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-weight: 600; } .cal-head button { border: 0; background: none; padding: 8px 10px; line-height: 0; } .cal-head button:hover { background: var(--well); } .cal-head svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; text-align: center; } .cal-grid span { color: var(--soft); font-size: .875rem; padding: 4px 0; } .cal-grid button { border: 0; background: none; padding: 0; height: 36px; font-weight: 500; border-radius: 8px; } .cal-grid button:hover { background: var(--well); } .cal-grid .today { box-shadow: inset 0 0 0 1.5px var(--field); } .cal-grid [aria-pressed=true] { background: var(--accent); color: var(--on); } .cal-grid .other { color: var(--soft); }
  .cal-time { display: flex; align-items: center; gap: 8px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line); } .cal-time span { margin-right: auto; font-weight: 600; } .cal-time select { width: auto; padding: 6px 8px; } .cal-time button { padding: 7px 13px; }
  .toast { position: fixed; bottom: 22px; right: 22px; z-index: 30; max-width: min(380px, calc(100vw - 44px)); margin: 0; padding: 14px 20px; border-radius: 11px; background: var(--ink); color: var(--bg); font-weight: 500; box-shadow: 0 12px 40px #0005; display: flex; align-items: center; gap: 12px; animation: toast .25s ease-out; transition: opacity .3s, translate .3s; } .toast::before { content: ""; width: 10px; height: 10px; border-radius: 50%; background: #35b985; flex: none; } .toast.gone { opacity: 0; translate: 0 10px; } @keyframes toast { from { opacity: 0; translate: 0 14px; } } @media (prefers-reduced-motion: reduce) { .toast { animation: none; transition: none; } }
  .window { width: min(640px, calc(100vw - 32px)); max-height: min(760px, calc(100dvh - 32px)); padding: 28px 30px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); color: var(--ink); overflow: auto; box-shadow: 0 24px 80px #0007; } .window::backdrop { background: #05080dad; } .window h2 { margin: 0 0 18px; } .window .foot { display: flex; justify-content: flex-end; margin-top: 22px; }
  .window ol { list-style: none; margin: 0; padding: 0; } .window li { padding: 12px 0; margin: 0; overflow-wrap: anywhere; line-height: 1.4; } .window li + li { border-top: 1px solid var(--line); } .window li .soft { font-size: .95rem; }
  .way { border: 1px solid var(--field); border-radius: 10px; padding: 16px 18px; margin-top: 16px; } .way-head { display: flex; align-items: center; gap: 12px; } .way-head .face { box-shadow: 0 0 0 1px var(--line); } .way-head .state { margin-left: auto; } .way > p { margin: 12px 0 0; } .way .snippet { margin-top: 8px; }
  .areas { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 18px; background: var(--line); padding: 4px; border-radius: 11px; width: fit-content; } .areas a { padding: 7px 16px; border-radius: 8px; text-decoration: none; color: var(--soft); font-weight: 600; } .areas a[aria-current] { background: var(--card); color: var(--ink); }
  .mail { max-width: 1100px; } .filters { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; margin-bottom: 18px; } .filters [type=search] { flex: 1 1 280px; width: auto; background: var(--card); } .filters select { width: auto; max-width: 240px; background: var(--card); } .filters .choice { align-items: center; } .filters .choice input { top: 0; }
  .card.inbox { list-style: none; margin: 0; padding: 0; overflow: hidden; } .inbox li + li { border-top: 1px solid var(--line); } .inbox a { display: grid; grid-template-columns: 210px minmax(0, 1fr) auto auto; align-items: baseline; gap: 18px; padding: 14px 24px 14px 38px; text-decoration: none; position: relative; } .inbox a:hover { background: var(--well); } .inbox a:focus-visible { outline-offset: -3px; }
  .inbox .from, .inbox .line { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .inbox .line b { font-weight: 500; margin-right: 8px; } .inbox .when { grid-column: 4; color: var(--soft); white-space: nowrap; min-width: 52px; text-align: right; } .inbox .down { white-space: nowrap; font-size: .95rem; }
  .unread .from, .inbox .unread .line b, .unread .when { font-weight: 700; color: var(--ink); } .unread a::before { content: ""; position: absolute; left: 17px; top: 22px; width: 9px; height: 9px; border-radius: 50%; background: var(--pick); }
  .hide { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } .item.letter { padding: 0 0 18px; border-bottom: 1px solid var(--line); align-items: baseline; } .message { font-size: 1.1rem; line-height: 1.65; margin: 22px 0 0; max-width: 68ch; }
  @media (max-width: 760px) { .inbox a { grid-template-columns: minmax(0, 1fr) auto; gap: 2px 14px; padding-right: 18px; } .inbox .line { grid-column: 1 / -1; } .inbox .when { grid-area: 1 / 2; } .inbox .down { grid-column: 1 / -1; } }
  .snippet { display: flex; gap: 12px; align-items: flex-start; background: var(--well); border-radius: 8px; padding: 14px 16px; } .snippet code { flex: 1; min-width: 0; overflow-wrap: anywhere; line-height: 1.55; }
  .stats { display: flex; flex-wrap: wrap; gap: 12px 52px; } .stats b { display: block; font-size: 2rem; line-height: 1.15; letter-spacing: -.03em; font-weight: 600; }
  .zone { background: var(--well); border-radius: 8px; padding: 12px 14px; margin: 14px 0 0; } .zone button { margin-top: 8px; display: block; } [hidden] { display: none !important; }
  .view { overflow: hidden; visibility: hidden; transition: visibility .28s; } .open .view { visibility: visible; } .view > * { min-width: 360px; }
  .view { display: flex; flex-direction: column; min-width: 0; padding: 18px 18px 18px 0; gap: 14px; }
  .view-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-left: 4px; min-height: 36px; }
  .stage { flex: 1; overflow: hidden; position: relative; border-radius: 12px; border: 1px solid var(--line); background: var(--card); } .stage iframe { position: absolute; top: 0; left: 50%; border: 0; transform-origin: 0 0; }
  .seg { display: flex; background: var(--line); border-radius: 9px; padding: 3px; } .seg button { border: 0; background: none; border-radius: 7px; color: var(--soft); padding: 4px 13px; }
  .seg button[aria-pressed=true] { background: var(--card); color: var(--ink); }
  @media (max-width: 1000px) { .app, .app.open { height: auto; min-height: 100vh; display: block; overflow: visible; } .side { gap: 14px; padding: 16px 14px; overflow: visible; } nav { flex-direction: row; flex-wrap: wrap; } nav a { padding: 7px 11px; } .side-end { margin: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; } .me { margin-left: auto; } .menu { bottom: auto; top: calc(100% + 8px); left: auto; } .me summary { max-width: 60vw; }
    main, .has-view main { height: auto; overflow: visible; padding-right: clamp(20px, 3vw, 48px); } .handle { position: fixed; z-index: 3; top: auto; right: 16px; bottom: 16px; translate: none; writing-mode: horizontal-tb; border-right: 1px solid var(--field); border-radius: 99px; padding: 9px 18px; } main::after { height: 88px; } .view { position: fixed; inset: 0 0 0 auto; width: min(94vw, 620px); background: var(--bg); padding: 16px; translate: 100% 0; transition: translate .28s ease, visibility .28s; z-index: 4; } .view > * { min-width: 0; } .open .view { translate: 0 0; box-shadow: 0 0 60px #0007; } }
  h1 { font-size: 1.9rem; line-height: 1.15; letter-spacing: -.025em; font-weight: 600; margin: 0; } h2 { font-size: 1.25rem; font-weight: 600; letter-spacing: -.01em; margin: 40px 0 14px; } p { margin: 0 0 12px; }
  a { color: inherit; text-underline-offset: .22em; text-decoration-color: var(--field); } a:hover { text-decoration-color: currentColor; } .soft { color: var(--soft); }
  .narrow-list { max-width: 940px; } .head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 20px; }
  .card { background: var(--card); border-radius: 12px; padding: 24px; }
  .list { padding: 6px 0; } .item .actions { flex: none; } .item { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px; padding: 16px 24px; } .item + .item { border-top: 1px solid var(--line); }
  .item > div:first-child { flex: 1 1 150px; min-width: 0; overflow-wrap: anywhere; } .name { font-weight: 600; font-size: 1.06rem; }
  .spark { width: 120px; height: 34px; flex: none; } .spark path { fill: none; stroke: var(--good); stroke-width: 1.75; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; } .spark rect { fill: var(--bad); opacity: .4; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; } form { margin: 0; }
  .site-logo { height: 1.7em; width: auto; max-width: 6em; object-fit: contain; vertical-align: -.5em; margin-right: .6em; }
  .state { font-weight: 600; display: inline-flex; align-items: center; gap: .45em; margin-left: 6px; } .state::before { content: ""; width: .55em; height: .55em; border-radius: 50%; background: currentColor; }
  .up { color: var(--good); } .down { color: var(--bad); font-weight: 600; } .pending, .maintenance { color: var(--soft); }
  label, legend { display: block; font-weight: 600; margin-bottom: 6px; padding: 0; } .field { margin-bottom: 22px; } fieldset { border: 0; padding: 0; margin: 0 0 20px; min-width: 0; }
  .slow { color: var(--warn); } .field select { width: 100%; }
  /* Only the fields for the kind of site that's chosen. */
  form:has(#kind-beat:checked) .for-url, form:has(#kind-url:checked) .for-beat { display: none; }
  .hint { color: var(--soft); font-size: .95rem; margin: 6px 0 0; }
  input:not([type=radio], [type=checkbox], [type=color]), select, textarea { width: 100%; font: inherit; color: var(--ink); background: var(--well); border: 1px solid var(--field); border-radius: 8px; padding: 10px 13px; }
  input[type=checkbox] { accent-color: var(--pick); width: 17px; height: 17px; flex: none; position: relative; top: 2px; }
  input[type=color] { width: 60px; height: 42px; padding: 3px; border: 1px solid var(--field); border-radius: 8px; background: var(--well); }
  input::file-selector-button { font: inherit; font-weight: 600; color: var(--ink); background: var(--card); border: 1px solid var(--field); border-radius: 6px; padding: 4px 11px; margin-right: 12px; }
  textarea.code { font: .95rem/1.55 ui-monospace, "Cascadia Code", Consolas, monospace; tab-size: 2; }
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0 20px; }
  .choice { display: flex; gap: 11px; align-items: baseline; padding: 6px 0; font-weight: normal; margin: 0; }
  .themes { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 16px 14px; }
  .theme { font-weight: normal; margin: 0; cursor: pointer; position: relative; } .theme input { position: absolute; opacity: 0; }
  .theme svg { display: block; width: 100%; border-radius: 10px; margin-bottom: 9px; box-shadow: 0 0 0 1px var(--field); } .theme b { font-weight: 600; } .theme .soft { display: block; font-size: .92rem; line-height: 1.35; }
  .theme:hover svg { box-shadow: 0 0 0 2px var(--soft); } .theme input:checked + svg { box-shadow: 0 0 0 3px var(--pick); } .theme input:focus-visible + svg { outline: 3px solid var(--pick); outline-offset: 5px; }
  button, .button { font: inherit; font-weight: 600; cursor: pointer; display: inline-block; text-decoration: none; padding: 9px 17px; border-radius: 8px; border: 1px solid var(--field); background: var(--card); color: var(--ink); } button:hover, .button:hover { border-color: var(--soft); }
  .primary { background: var(--accent); border-color: var(--accent); color: var(--on); } .danger { color: var(--bad); }
  button:disabled { opacity: .3; cursor: default; } .small { padding: 5px 12px; } .icon { padding: 7px 9px; line-height: 0; } .icon svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  :focus-visible { outline: 3px solid var(--pick); outline-offset: 2px; } .side :focus-visible { outline-color: #fff; }
  .note { border-radius: 10px; background: color-mix(in srgb, var(--good) 14%, var(--card)); padding: 13px 18px; margin-bottom: 22px; } .note.bad { background: color-mix(in srgb, var(--bad) 15%, var(--card)); }
  #save.idle { display: none; }
  .save { position: sticky; bottom: 0; background: var(--bg); padding: 16px 0; margin-top: 24px; z-index: 1; border-top: 1px solid var(--line); }
  details { margin-top: 32px; } summary { cursor: pointer; margin-bottom: 10px; font-weight: 600; } details.remove summary { color: var(--bad); }
  .scroll { overflow-x: auto; } table { width: 100%; border-collapse: collapse; } th { font-weight: 500; color: var(--soft); } th, td { text-align: left; padding: 10px 14px 10px 0; border-bottom: 1px solid var(--line); vertical-align: middle; } td code { overflow-wrap: anywhere; } td .small { padding: 3px 10px; }
  .swatch { display: inline-block; width: 16px; height: 16px; border: 1px solid var(--field); border-radius: 4px; vertical-align: -3px; margin-right: 8px; } .swatch:not([style]) { display: none; }
  .text { white-space: pre-line; overflow-wrap: anywhere; } .narrow { max-width: 460px; margin: 0 auto; padding: 12vh 20px; } .narrow .card { padding: 34px; } .narrow h1 { font-size: 1.6rem; } .mark { display: block; width: 52px; height: 52px; object-fit: contain; margin-bottom: 22px; } code { font: .93em ui-monospace, "Cascadia Code", Consolas, monospace; }
</style>`;

const page = (title, body, icon = "/favicon.ico") => html`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><link rel="icon" href="${icon}"><title>${title}: Uplight</title>${CSS}</head><body>${body}</body></html>`;

const TABS = [
  ["sites", "/manage", "Sites", "M2.500 2.500h4v4h-4zM9.500 2.500h4v4h-4zM2.500 9.500h4v4h-4zM9.500 9.500h4v4h-4z"],
  ["incidents", "/manage/incidents", "Incidents", "M8 2.300 1.800 13h12.400zM8 6.500v3M8 11.200v0"],
  ["maintenance", "/manage/maintenance", "Maintenance", "M13.500 4.700l-2.200 2.200-2.200-2.200 2.200-2.200a3.800 3.800 0 0 0-4.700 4.700l-4.100 4.100a1.550 1.550 0 0 0 2.200 2.200l4.100-4.100a3.800 3.800 0 0 0 4.700-4.700z"],
  ["alerts", "/manage/alerts", "Alerts", "M8 2a4 4 0 0 0-4 4c0 3.500-1.500 5-1.500 5h11S12 9.500 12 6a4 4 0 0 0-4-4zM6.500 13.500a1.600 1.600 0 0 0 3 0"],
  ["requests", "/manage/requests", "Requests", "M2 9.500h3.500l1 1.800h3l1-1.800H14M2 9.500v3.200c0 .400.400.800.800.800h10.400c.400 0 .800-.400.800-.800V9.500L12 3H4z"],
  ["data", "/manage/data", "Data", "M13 4c0 1.100-2.200 2-5 2S3 5.100 3 4s2.200-2 5-2 5 .900 5 2zM3 4v8c0 1.100 2.200 2 5 2s5-.900 5-2V4M3 8c0 1.100 2.200 2 5 2s5-.900 5-2"],
  ["look", "/manage/look", "Look", "M8 2a6 6 0 0 0 0 12c1.200 0 1.500-.900 1.100-1.700-.500-1 .100-2 1.200-2H12a2 2 0 0 0 2-2C14 4.800 11.300 2 8 2zM5 8v0M6.500 5v0M10 5v0"],
];

const problemNote = (problem) => problem && html`<p class="note bad" role="alert">${problem}</p>`;

// Built into the page or served under /manage, so it always loads here, even if
// Cloudflare Access covers the rest of the site.
const iconFor = (settings) => (settings.logo ? `/manage/logo?v=${settings.logo}` : `data:image/svg+xml,${encodeURIComponent(uplightIcon("up"))}`);

// The round button shows how you signed in: Cloudflare's cloud, or the Uplight
// icon for the password. Cloudflare's logo is theirs. See BRAND.md.
const CLOUDFLARE = html`<img class="cf" src="/manage/cloudflare.png" alt="">`;
const UPLIGHT = html`<img src="data:image/svg+xml,${encodeURIComponent(uplightIcon("up"))}" alt="">`;

// Sign-in is set with secrets on the Worker. Showing it here without a way to
// change it means a mistake, or someone else who can sign in, can't lock you out.
const signInWindow = (ctx) => {
  const { audience } = ctx;
  const way = (icon, name, isOn, body) => html`<div class="way"><div class="way-head"><span class="face">${icon}</span><span class="name">${name}</span><span class="state ${isOn ? "up" : "pending"}">${isOn ? "On" : "Off"}</span></div>${body}</div>`;
  return html`<dialog class="window" id="sign-in" aria-labelledby="sign-in-title"><h2 id="sign-in-title">Sign-in settings</h2>
  <p class="soft">These are set in the Cloudflare dashboard, so nobody can lock you out from here.</p>
  <p class="name" style="margin:18px 0 6px">The address people open</p><div class="snippet"><code>${ctx.origin}/manage</code></div>
  ${way(CLOUDFLARE, "Cloudflare", audience, audience
    ? html`<p>Uplight only accepts people who come through this Access application. Its AUD tag:</p><div class="snippet"><code>${audience}</code></div>
      <p>To choose who gets in, or let them use Google, GitHub or a code sent by email, open <strong>Zero Trust</strong>, then <strong>Access controls</strong>, and edit the application.</p>`
    : html`<p>Protect the path <code>manage</code> with Cloudflare Access, then add the application's AUD tag to this Worker as a secret named <code>ACCESS_AUD</code>. People can then sign in with Google, GitHub or a code sent by email. <a href="${HOME}#set-up-sign-in" target="_blank" rel="noopener">See the steps</a></p>`)}
  ${way(UPLIGHT, "Password", !audience, audience
    ? html`<p>Always off while Cloudflare is on, so there's only one way in.</p>`
    : html`<p>To change it, edit the secret named <code>ADMIN_PASSWORD</code> in this Worker's settings. That signs everyone out.</p>`)}
  <form method="dialog" class="foot"><button>Close</button></form></dialog>`;
};

const activityWindow = ({ activity, now, settings }) => html`<dialog class="window" id="activity" aria-labelledby="activity-title"><h2 id="activity-title">Activity</h2>
  <div id="live-activity" data-live>${activity.length === 0 ? html`<p class="soft">Nothing yet. Changes you make here are listed for you to look back on.</p>` : html`<ol>${activity.map((a) => html`<li>${a.what}<br><span class="soft">${now - a.at < 60_000 ? "Just now" : formatTime(a.at, settings.timezone)}${a.who && `, ${a.who}`}</span></li>`)}</ol>`}</div>
  <form method="dialog" class="foot"><button>Close</button></form></dialog>`;

function shell(ctx, body) {
  const { settings, account, tab, title, message, toast = MESSAGES[message], problem, waiting } = ctx;
  const icon = iconFor(settings);
  return page(title, html`<div class="app has-view" data-tab="${tab}">
  <div class="side"><div class="who"><img src="${icon}" alt=""><span>${settings.title}</span></div>
    <nav aria-label="Manage">${TABS.map(([id, href, label, icon]) => html`<a href="${href}"${id === tab ? html` aria-current="page"` : ""}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${icon}"/></svg>${label}${id === "requests" && html`<span id="live-count" data-live>${waiting > 0 && html`<span class="count" aria-label="${waiting} unread">${waiting}</span>`}</span>`}</a>`)}</nav>
    <div class="side-end"><a class="update" id="update" href="/manage/update" hidden>Update available</a>
      <details class="me"><summary><span class="face">${account ? CLOUDFLARE : UPLIGHT}</span><span class="who-am-i">${account ?? "Account"}</span></summary>
        <div class="menu"><p class="soft">Signed in with ${account ? "Cloudflare" : "the password"}</p>${account && html`<p class="name">${account}</p>`}
          <a href="/" target="_blank">Open status page</a><button type="button" data-window="activity">Activity</button><button type="button" data-window="sign-in">Sign-in settings</button><a href="/manage/update">Check for updates</a>
          ${account ? html`<a href="/cdn-cgi/access/logout">Sign out</a>` : html`<form method="post" action="/manage/logout"><button>Sign out</button></form>`}
          <p class="soft version">Version ${version}</p></div></details></div></div>
  <div class="center"><main>${problemNote(problem)}${body}</main>
    <button type="button" class="handle" id="toggle-view" aria-expanded="false" aria-controls="live">Live view</button></div>
  <section class="view" id="live" aria-label="Live view"><div class="view-bar"><span><span class="name">Live view</span> <span class="soft" id="view-note" role="status"></span></span>
    <div class="actions"><div class="seg"><button type="button" data-width="1280" aria-pressed="true">Desktop</button><button type="button" data-width="390" aria-pressed="false">Phone</button></div><button type="button" class="small" id="close-view">Close</button></div></div>
    <div class="stage"><iframe id="view" title="Status page preview" sandbox="allow-same-origin"></iframe></div></section>
  </div>${activityWindow(ctx)}${signInWindow(ctx)}${toast && html`<p class="toast" role="status">${toast}</p>`}<script src="/manage/app.js"></script>`, icon);
}

const removeBox = (summary, warning, action) => html`<details class="remove"><summary>${summary}</summary>
  <p>${warning}</p><form method="post" action="${action}"><button class="danger">${summary}</button></form></details>`;

const audienceHelp = (aud) => html`<p>Cloudflare login is working. To finish, add a <strong>secret</strong> named <code>ACCESS_AUD</code> to this Worker with this value:</p><p><code class="text">${aud}</code></p>`;

export const setupPage = (tooShort, aud) => page("Set up sign-in", html`<main class="narrow"><div class="card">
  <img class="mark" src="/favicon.ico" alt=""><h1 style="margin-bottom:12px">Set up sign-in first</h1>
  ${aud ? audienceHelp(aud) : html`<p>${tooShort ? `The password is too short. It needs at least ${MIN_PASSWORD_LENGTH} characters.` : "This page stays off until you choose how to sign in."}</p>
  <p><strong>Cloudflare login:</strong> protect the path <code>/manage</code> with Cloudflare Access, then come back here. This page will show you the last step.</p>
  <p><strong>Password:</strong> in the Cloudflare dashboard, open this Worker's settings and add a <strong>secret</strong> named <code>ADMIN_PASSWORD</code> with at least ${MIN_PASSWORD_LENGTH} characters.</p>`}</div></main>`);

export const accessMissingPage = (aud) => page("Sign-in blocked", html`<main class="narrow"><div class="card">
  <img class="mark" src="/favicon.ico" alt=""><h1 style="margin-bottom:12px">Sign-in blocked</h1>
  ${aud ? html`<p>You're signed in to Cloudflare, but through a different Access application than the one in <code>ACCESS_AUD</code>. If you recreated the application, update that secret to:</p><p><code class="text">${aud}</code></p>`
    : html`<p>This page needs Cloudflare login, and Cloudflare Access isn't protecting this address. Open <code>/manage</code> on the address you set up in Access, or add this one there.</p>`}</div></main>`);

export const loginPage = (problem) => page("Sign in", html`<main class="narrow"><div class="card">
  <img class="mark" src="/favicon.ico" alt=""><h1 style="margin-bottom:18px">Sign in to Uplight</h1>${problemNote(problem)}
  <form method="post" action="/manage/login"><div class="field"><label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required autofocus></div>
    <button class="primary">Sign in</button></form></div></main>`);

const siteLogo = (site) => site.logo && html`<img class="site-logo" src="/manage/logo/${site.id}?v=${site.logo}" alt="">`;

// `src` is empty until there is something to show.
const logoDrop = (src, label) => html`<div class="drop" id="drop"><div class="tiles"${!src && html` hidden`}><span><img${src && html` src="${src}"`} alt="The logo on white"></span><span><img${src && html` src="${src}"`} alt="The logo on black"></span></div>
        <b id="logo-name" role="status">${label}</b>
        <input id="logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-label="Choose a logo"></div>`;

// Drag with a mouse or finger, or focus it and use the arrow keys.
const grip = (label) => html`<button type="button" class="icon grip" data-tip="Drag to move" aria-label="Move ${label}. Drag, or use the arrow keys."><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3v0M6 8v0M6 13v0M10 3v0M10 8v0M10 13v0"/></svg></button>`;

const folderHead = (folder) => html`<div class="folder-head">${grip(`the folder ${folder}`)}<h2>${folder}</h2>
    <details class="rename"><summary>Rename</summary><form class="actions" method="post" action="/manage/folders/rename"><input type="hidden" name="folder" value="${folder}">
      <input name="name" value="${folder}" maxlength="${MAX_FOLDER_NAME}" aria-label="Folder name"><button class="primary">Save</button><button type="button" data-close>Cancel</button></form></details>
    <form method="post" action="/manage/folders/delete"><input type="hidden" name="folder" value="${folder}"><button class="link" data-tip="Its sites stay">Delete folder</button></form></div>`;

const EVERY = { 1: "minute", 60: "hour", 360: "6 hours", 720: "12 hours", 1440: "day", 10080: "week" };
const everyText = (minutes) => `every ${EVERY[minutes] ?? `${minutes} minutes`}`;
// When cron should run something that often.
const cronFor = (minutes) => ({ 1: "* * * * *", 60: "0 * * * *", 360: "0 */6 * * *", 720: "0 */12 * * *", 1440: "0 3 * * *", 10080: "0 3 * * 0" })[minutes] ?? `*/${minutes} * * * *`;

const copyBox = (code) => html`<div class="snippet"><code>${code}</code><button type="button" class="small" data-copy>Copy</button></div>`;

export function sitesPage(ctx, statuses, charts, beats) {
  const { sites } = ctx.settings;
  const groups = allGroups(ctx.settings);
  const canMove = sites.length > 1 || groups.length > 1;
  return shell({ ...ctx, tab: "sites", title: "Sites" }, html`
  <div class="head"><h1>Sites</h1><details class="rename new-folder"><summary class="button">New folder</summary><form class="actions" method="post" action="/manage/folders/new">
    <input name="name" maxlength="${MAX_FOLDER_NAME}" placeholder="Folder name" aria-label="Folder name" required><button class="primary">Add folder</button><button type="button" data-close>Cancel</button></form></details>${sites.length < MAX_SITES ? html`<a class="button primary" href="/manage/sites/new">Add a site</a>` : html`<span class="soft">You've reached the limit of ${MAX_SITES} sites.</span>`}</div>
  <div id="live-sites" data-live>${sites.length === 0 && groups.length === 1 ? html`<div class="card"><p>No sites yet.</p><p class="soft">Add the first one and Uplight checks it every minute.</p></div>` : html`${groups.map(({ folder, sites: inside }) => html`<div class="group ${folder && "is-folder"}" data-folder="${folder}">${folder && folderHead(folder)}<div class="modules">${inside.map((site) => {
    const status = statuses[site.id];
    const chart = charts[site.id];
    return html`<section class="card site-card" data-id="${site.id}">
      <div><div class="row"><span class="name">${siteLogo(site)}${site.name}</span><span class="state ${status}">${STATUS[status]}</span></div><p class="soft url">${isHeartbeat(site) ? `Pings Uplight ${everyText(site.every)}` : site.url}</p></div>
      ${chart ? html`<svg class="spark" viewBox="0 0 600 100" preserveAspectRatio="none" role="img" aria-label="Response time, last hour. Average ${chart.average}.">${chart.gaps.map((g) => html`<rect x="${g.at}" y="0" width="${g.wide}" height="100"/>`)}<path d="${chart.line}"/></svg>
      <div class="row soft"><span>Last hour</span><span>Average ${chart.average}</span></div>` : html`<p class="no-chart soft">${isHeartbeat(site) ? (beats[site.id] ? `Last ping ${formatTime(beats[site.id], ctx.settings.timezone)}` : "Waiting for the first ping") : status === "down" ? "No answer in the last hour" : "The chart starts after two checks"}</p>`}
      <div class="actions"><a class="button" href="/manage/sites/${site.id}" aria-label="Edit ${site.name}">Edit</a>${canMove && grip(site.name)}</div></section>`;
  })}</div></div>`)}`}</div>`);
}

export function sitePage(ctx, site, { id, result, lostFile, last } = {}) {
  const isBeat = isHeartbeat(site);
  const ping = `curl -fsS -m 10 --retry 3 -o /dev/null ${ctx.origin}/beat/${site.key}`;
  const title = id ? "Edit site" : "Add a site";
  const expect = Array.isArray(site.expect) ? site.expect.join(", ") : site.expect;
  return shell({ ...ctx, tab: "sites", title }, html`<div class="narrow-list">
  <div class="head"><h1>${title}</h1><a href="/manage">Back to sites</a></div>
  ${result && html`<p class="note ${!result.ok && "bad"}" role="status">${result.ok ? `It works. The site answered in ${result.ms} ms.` : `The check failed: ${result.reason}.`} Nothing has been saved yet.</p>`}
  ${lostFile && html`<p class="note bad">Choose the logo again before you save. Browsers don't keep a chosen file between pages.</p>`}
  <form class="card" method="post" action="/manage/sites/${id ?? "new"}" enctype="multipart/form-data">
    <div class="field"><label for="name">Name</label><input id="name" name="name" value="${site.name}" maxlength="60" required></div>
    <div class="field"><label for="about">Description (optional)</label><input id="about" name="about" value="${site.about}" maxlength="120" placeholder="Orders and customer accounts">
      <p class="hint">A short line under the name on the status page.</p></div>
    <fieldset><legend>Logo (optional)</legend>${logoDrop(id && site.logo ? `/manage/logo/${id}?v=${site.logo}` : "", site.logo ? "Drop a new logo here, or click to choose" : "Drop this site's logo here, or click to choose")}
      <p class="hint">Shown next to the name. PNG, JPEG, WebP or SVG, up to 200 KB. Check that it can be seen on both white and black.</p>
      ${site.logo && checkbox("removeLogo", false, "Remove this logo")}</fieldset>
    <div class="field"><label for="link">Public link (optional)</label><input id="link" name="link" type="url" value="${site.link}">
      <p class="hint">Makes the name clickable on the status page.</p></div>
    <fieldset><legend>How to tell if it's up</legend>
      <label class="choice"><input type="radio" name="kind" id="kind-url" value="url"${!isBeat && html` checked`}><span>Uplight opens its address every minute<br><span class="soft">For websites and anything else on the internet</span></span></label>
      <label class="choice"><input type="radio" name="kind" id="kind-beat" value="beat"${isBeat && html` checked`}><span>It pings Uplight<br><span class="soft">For home servers, containers, backups and scheduled jobs. If the pings stop, it's down.</span></span></label></fieldset>
    <div class="for-beat"><div class="field"><label for="every">How often it pings</label><select id="every" name="every">${BEAT_EVERY.map((m) => html`<option value="${m}"${m === (site.every ?? 5) && html` selected`}>${everyText(m).replace(/^e/, "E")}</option>`)}</select>
      <p class="hint">${isBeat && site.key ? "It counts as down when a ping is over a minute late, two checks in a row." : "Save to get the address it has to ping."}</p></div>
      ${isBeat && id && html`<div class="field">${checkbox("newKey", false, "Make a new ping address. The old one stops working.")}</div>`}</div>
    <div class="for-url"><div class="field"><label for="url">Address to check</label><input id="url" name="url" inputmode="url" autocapitalize="off" spellcheck="false" value="${site.url}" placeholder="https://example.com/">
      <p class="hint">Visitors don't see this. Use the final address, because a redirect counts as up.</p></div>
    <div class="field"><label for="contains">Words that must be on the page (optional)</label><input id="contains" name="contains" value="${site.contains}" maxlength="200" placeholder="Sign in">
      <p class="hint">Catches a page that loads but is broken. Capital letters have to match, and only the first 256 KB is read. Words that scripts add later don't count, so use Test now.</p></div>
    <div class="field"><label for="slow">Warn when it takes longer than (optional)</label><input id="slow" name="slow" value="${site.slow ?? (site.slowMs ? site.slowMs / 1000 : "")}" inputmode="decimal" placeholder="2">
      <p class="hint">In seconds. Three slow answers in a row show it as slow, in amber. It still counts as up.</p></div>
    <div class="two"><div class="field"><label for="method">Request method</label><select id="method" name="method">${METHODS.map((m) => html`<option${m === (site.method ?? "GET") && html` selected`}>${m}</option>`)}</select></div>
    <div class="field"><label for="expect">Status codes that count as up (optional)</label><input id="expect" name="expect" value="${expect}" placeholder="200, 401"><p class="hint">Leave empty for anything from 200 to 399.</p></div></div></div>
    <div class="actions"><button class="primary" name="action" value="save">Save</button><button class="for-url" name="action" value="test">Test now</button></div>
  </form>
  ${id && isBeat && site.key && html`<h2>Set up the ping</h2><div class="card">
    <p class="name">${last ? `Last ping ${formatTime(last, ctx.settings.timezone)}` : "No ping yet"}</p>
    <p style="margin-top:14px">On Linux, run <code>crontab -e</code> on the machine and add this line:</p>${copyBox(`${cronFor(site.every)} ${ping}`)}
    <p style="margin-top:16px">For a backup or another job that already has a line there, add this to the end of that line instead. It then pings only when the job worked:</p>${copyBox(`&& ${ping}`)}
    <p class="hint" style="margin-top:14px">Anything that can open a web address works. Keep the address private, because anyone who has it can make this look up.</p></div>`}
  ${id && html`<h2>Badge</h2><div class="card"><p><img src="/badge/${id}.svg" alt="" height="22" style="vertical-align:middle"> <span class="soft">Shows the current status in a GitHub readme or on a website.</span></p>
    ${copyBox(`[![${site.name}](${ctx.origin}/badge/${id}.svg)](${ctx.origin}/)`)}
    <p class="hint" style="margin-top:12px">For the whole page, use <code>${ctx.origin}/badge.svg</code>.</p></div>`}
  ${id && removeBox("Remove this site", "It disappears from the status page. If you add a site with the same name later, it picks up the old history.", `/manage/sites/${id}/remove`)}</div>`);
}

const checkbox = (name, checked, label) => html`<label class="choice"><input type="checkbox" name="${name}" value="1"${checked && html` checked`}>${label}</label>`;

const isColor = (value) => /^(#|light-dark)/.test(value ?? "");

// `themes` is a list of { id, about, colors, values }. `colors` are light-mode
// values for the drawing, and `values` are what the variables table shows.
export function lookPage(ctx, values, themes) {
  const current = themes.find((t) => t.id === values.theme) ?? themes[0];
  return shell({ ...ctx, tab: "look", title: "Look" }, html`
  <div class="head"><h1>Look</h1><span class="soft">Visitors see your changes after you save.</span></div>
  <form id="look" method="post" action="/manage/look" enctype="multipart/form-data"><div class="modules">
    <section class="card wide"><h2>Theme</h2>
      <fieldset class="themes" aria-label="Theme" style="margin:0">${themes.map((t) => html`<label class="theme"><input type="radio" name="theme" value="${t.id}"${t === current && html` checked`}>${raw(thumbnail(t.id, t.colors))}<b>${t.id[0].toUpperCase() + t.id.slice(1)}</b><span class="soft">${t.about}</span></label>`)}</fieldset>
      <div style="margin-top:20px">${checkbox("visitorThemes", values.visitorThemes, "Let visitors pick another theme for themselves")}</div></section>
    <section class="card"><h2>Logo</h2>
      ${logoDrop(iconFor(values), `Drop ${values.logo ? "a new" : "your"} logo here, or click to choose`)}
      <p class="hint">PNG, JPEG, WebP or SVG, up to 200 KB. It's also the icon in the browser tab.</p>
      ${values.logo && checkbox("removeLogo", false, "Remove my logo and use the Uplight icon")}</section>
    <section class="card"><h2>Name</h2>
      <div class="field"><label for="title">Name</label><input id="title" name="title" value="${values.title}" maxlength="80" required></div>
      <div class="field"><label for="description">Description</label><input id="description" name="description" value="${values.description}" maxlength="300"></div>
      <div class="field"><label for="home">Your website (optional)</label><input id="home" name="home" type="url" value="${values.home}" placeholder="https://example.com/"><p class="hint">Your name and logo link here.</p></div></section>
    <section class="card"><h2>Color</h2>
      ${checkbox("useAccent", values.accent, "Use my own color for buttons")}
      <input type="color" name="accent" aria-label="Brand color" value="${values.accent || "#1f4e8c"}" style="margin-top:8px"></section>
    <section class="card"><h2>Footer</h2>
      <div class="field"><label for="footer">Text (optional)</label><input id="footer" name="footer" value="${values.footer}" maxlength="300"></div>
      ${checkbox("manageLink", values.manageLink, "Show a Manage link")}</section>
    <section class="card"><h2>Time zone</h2><select id="timezone" name="timezone" aria-label="Time zone">${[...new Set(["UTC", values.timezone, ...Intl.supportedValuesOf("timeZone")])].map((z) => html`<option${z === values.timezone && html` selected`}>${z}</option>`)}</select>
      <div class="zone" id="zone" hidden><span></span><button type="button" class="small">Use my time zone</button></div>
      <p class="hint">Sets when each day in the history starts and ends. Visitors in another time zone see times in their own.</p></section>
    <details class="card wide fold" id="css-fold"><summary>Custom CSS${values.css && html` <span class="soft">In use</span>`}</summary>
      <div class="css"><div><label for="css">CSS</label><textarea id="css" name="css" class="code" spellcheck="false" maxlength="20000" placeholder=":root {&#10;  --radius: 0;&#10;}">${values.css}</textarea>
        <p class="hint">Runs after the theme, so it overrides anything. For a color, light-dark(a, b) sets the light one, then the dark one.</p></div>
      <div><p class="name" style="margin-bottom:6px">Variables</p><div class="vars"><table><thead><tr><th>Variable</th><th>In this theme</th><th></th></tr></thead><tbody>
      ${VARIABLES.map(([name, about]) => {
        const value = current.values[name];
        return html`<tr data-name="${name}" data-values="${JSON.stringify(Object.fromEntries(themes.map((t) => [t.id, t.values[name]])))}"><td><code>${name}</code><br><span class="soft">${about}</span></td><td><span class="swatch"${isColor(value) && html` style="background:${value}"`}></span><code class="value">${value}</code></td><td><button type="button" class="small insert" aria-label="Insert ${name}">Insert</button></td></tr>`;
      })}</tbody></table></div>
      <p class="hint" style="margin-top:12px">Classes: <code>.brand</code> <code>.logo</code> <code>.headline</code> <code>.site</code> <code>.folder</code> <code>.name</code> <code>.site-logo</code> <code>.about</code> <code>.state</code> <code>.chart</code> <code>.days</code> <code>.pop</code> <code>.notice</code> <code>.incident</code> <code>.button</code> <code>.foot</code>. The <code>body</code> has one for the overall status: <code>up</code>, <code>partial</code>, <code>down</code>, <code>maintenance</code>, <code>delayed</code> or <code>pending</code>.</p></div></div></details>
    </div><div class="save actions" id="save"><button class="primary">Save changes</button></div>
  </form>`);
}

export function dataPage(ctx, { sites, counts, values, today, removed }) {
  const stat = (n, one, many) => html`<div><b>${n}</b><span class="soft">${n === 1 ? one : many}</span></div>`;
  const toast = removed > 0 && `Removed ${removed} ${removed === 1 ? "day" : "days"} of data.`;
  return shell({ ...ctx, ...(toast && { toast }), tab: "data", title: "Data" }, html`
  <div class="head"><h1>Data</h1><a class="button" href="/manage/data/export">Download everything</a></div>
  <div class="modules">
    <section class="card wide" id="live-stats" data-live><div class="stats">${stat(counts.days, "day of history", "days of history")}${stat(counts.incidents, "incident", "incidents")}${stat(counts.requests, "request", "requests")}</div></section>
    ${sites.map((site) => html`<section class="card" id="live-data-${site.id}" data-live><div class="site-card" style="max-width:none"><div class="row"><span class="name">${site.name}</span><span class="soft">${site.uptime}</span></div></div>
      <div class="strip" data-site="${site.id}" role="img" aria-label="${site.uptime} uptime over ${site.period}. ${site.removedNote}">${site.days.map((d) => html`<i class="${d.status}" data-day="${d.text}" data-tip="${[d.label, ...(d.info ? d.info.split("; ") : [])].join("\n")}"${d.cut && html` style="--ok:${d.ok}%"`}></i>`)}</div>
      <p class="hint">${site.removedNote || "Click a day to pick it below. Shift-click another for a range."}</p></section>`)}
    <section class="card wide" id="remove"><h2>Remove data</h2>
      <p class="soft">Days you remove stay on the status page as empty outlines marked "data removed", so visitors can tell something was there. They no longer count toward uptime.</p>
      <form method="post" action="/manage/data"><div class="two">
        <div class="field"><label for="site">Site</label><select id="site" name="site" required><option value="">Choose a site</option>${sites.map((s) => html`<option value="${s.id}"${s.id === values.site && html` selected`}>${s.name}</option>`)}<option value="*"${values.site === "*" && html` selected`}>All sites</option></select></div>
        <div class="field"><label for="from">First day</label><input id="from" name="from" type="date" value="${values.from}" max="${today}" required></div>
        <div class="field"><label for="to">Last day</label><input id="to" name="to" type="date" value="${values.to}" max="${today}" required></div></div>
        ${checkbox("incidents", values.incidents, "Also remove incidents that started on those days")}
        ${checkbox("sure", false, "I understand this can't be undone")}
        <p class="hint">Days are in ${ctx.settings.timezone}. To keep a copy first, download everything.</p>
        <p style="margin:18px 0 0"><button class="danger">Remove data</button></p></form></section>
  </div>`);
}

const incidentName = (settings, i) => (i.site_id ? siteName(settings, i.site_id) : i.title);
const affected = (settings, i) => JSON.parse(i.site_ids).map((id) => siteName(settings, id)).join(", ");
const siteName = (settings, id) => settings.sites.find((s) => s.id === id)?.name ?? `${id} (removed)`;

export function incidentsPage(ctx, incidents, now) {
  const { settings } = ctx;
  return shell({ ...ctx, tab: "incidents", title: "Incidents" }, html`<div class="narrow-list">
  <div class="head"><h1>Incidents</h1>${settings.sites.length > 0 && html`<a class="button primary" href="/manage/incidents/new">Post an incident</a>`}</div>
  <p class="soft">Uplight opens and closes these by itself when a site goes down. Post your own for anything it can't see, such as failing logins.</p>
  <div id="live-incidents" data-live>${incidents.length === 0 ? html`<div class="card">No incidents yet.</div>` : html`<div class="card list">${incidents.map((i) => html`<div class="item"><div><span class="name">${incidentName(settings, i)}</span> <span class="${!i.ended_at && (i.impact || "down")}">${!i.ended_at && "Ongoing, "}${duration((i.ended_at ?? now) - i.started_at)}</span><br><span class="soft">${i.site_id ? i.reason : `Posted for ${affected(settings, i)}`}. ${formatTime(i.started_at, settings.timezone)}</span></div>
    <a class="button small" href="/manage/incidents/${i.id}" aria-label="Open incident: ${incidentName(settings, i)}">Open</a></div>`)}</div>`}</div></div>`);
}

const postFields = (settings, v) => html`<div class="field"><label for="title">What's wrong</label><input id="title" name="title" value="${v.title}" maxlength="120" required placeholder="Logins are failing"></div>
    <fieldset><legend>How bad is it</legend>
      <label class="choice"><input type="radio" name="impact" value="down"${v.impact === "down" && html` checked`}>Down</label>
      <label class="choice"><input type="radio" name="impact" value="slow"${v.impact === "slow" && html` checked`}>Slow, or only partly working</label></fieldset>
    <fieldset><legend>Affected sites</legend>${settings.sites.map((s) => html`<label class="choice"><input type="checkbox" name="sites" value="${s.id}"${v.sites.includes(s.id) && html` checked`}>${s.name}</label>`)}</fieldset>`;

export function postPage(ctx, values) {
  const { settings } = ctx;
  return shell({ ...ctx, tab: "incidents", title: "Post an incident" }, html`<div class="narrow-list">
  <div class="head"><h1>Post an incident</h1><a href="/manage/incidents">Back to incidents</a></div>
  <form class="card" method="post" action="/manage/incidents/new">${postFields(settings, values)}
    <div class="field"><label for="message">Message for visitors (optional)</label><textarea id="message" name="message" rows="3" maxlength="1000" placeholder="We're looking into it and will post again soon.">${values.message}</textarea></div>
    <div class="field"><label for="started">Started</label><input id="started" name="started" type="datetime-local" value="${values.started}" required><p class="hint">In ${settings.timezone}.</p></div>
    <button class="primary">Post incident</button>
    <p class="hint" style="margin-top:14px">It stays open until you resolve it. The uptime figures don't change, because those only come from checks.</p></form></div>`);
}

export function incidentPage(ctx, incident, updates, draft = {}) {
  const { settings } = ctx;
  const tz = settings.timezone;
  const base = `/manage/incidents/${incident.id}`;
  const isPosted = !incident.site_id;
  const canResolve = isPosted && !incident.ended_at;
  return shell({ ...ctx, tab: "incidents", title: "Incident" }, html`<div class="narrow-list">
  <div class="head"><h1>${incidentName(settings, incident)}</h1><a href="/manage/incidents">Back to incidents</a></div>
  <form class="card" method="post" action="${base}/updates">
    <div class="field"><label for="message">Post an update</label><textarea id="message" name="message" rows="3" maxlength="1000" required placeholder="We're investigating and will post again soon.">${draft.message}</textarea></div>
    <div class="actions"><button class="primary" name="action" value="post">Post update</button>${canResolve && html`<button name="action" value="resolve" formnovalidate>Mark as resolved</button>`}</div>
    ${canResolve && html`<p class="hint" style="margin-top:12px">To resolve it, a message is optional.</p>`}</form>
  ${updates.length > 0 && html`<h2>Updates</h2><div class="card list">${updates.map((u) => html`<div class="item"><div><p class="text" style="margin:0">${u.message}</p><span class="soft">${formatTime(u.posted_at, tz)}</span></div>
    <form method="post" action="${base}/updates/${u.id}/remove"><button class="small danger">Remove</button></form></div>`)}</div>`}
  <h2>Details</h2>
  <form class="card" method="post" action="${base}">
    ${isPosted ? postFields(settings, { title: draft.title ?? incident.title, impact: draft.impact ?? incident.impact, sites: draft.sites ?? JSON.parse(incident.site_ids) }) : html`<div class="field"><label for="reason">Reason</label><input id="reason" name="reason" value="${draft.reason ?? incident.reason}" maxlength="200" required></div>`}
    <div class="two"><div class="field"><label for="started">Started</label><input id="started" name="started" type="datetime-local" value="${draft.started ?? toInput(incident.started_at, tz)}" required></div>
    ${incident.ended_at ? html`<div class="field"><label for="ended">Ended</label><input id="ended" name="ended" type="datetime-local" value="${draft.ended ?? toInput(incident.ended_at, tz)}" required></div>` : html`<div class="field"><span class="name">Ended</span><p class="soft">Still ongoing. ${isPosted ? "It closes when you mark it as resolved." : "It closes when the site recovers."}</p></div>`}</div>
    <p class="hint" style="margin-bottom:16px">Times are in ${tz}. Editing or removing an incident doesn't change the uptime figures.</p>
    <button>Save details</button></form>
  ${removeBox("Remove this incident", isPosted ? "It disappears from the status page along with its updates." : "It disappears from the status page along with its updates. The day still counts as downtime. To clear that too, use the Data tab.", `${base}/remove`)}</div>`);
}

export function maintenancePage(ctx, items, now) {
  const { settings } = ctx;
  const tz = ctx.settings.timezone;
  return shell({ ...ctx, tab: "maintenance", title: "Maintenance" }, html`<div class="narrow-list">
  <div class="head"><h1>Maintenance</h1><a class="button primary" href="/manage/maintenance/new">Schedule maintenance</a></div>
  <p class="soft">Visitors see the notice right away. During the window, the sites you pick aren't checked, so planned downtime doesn't count against them.</p>
  <div id="live-maintenance" data-live>${items.length === 0 ? html`<div class="card">Nothing scheduled.</div>` : html`<div class="card list">${items.map((m) => {
    const state = m.ends_at <= now ? "Finished" : m.starts_at <= now ? "In progress" : "Scheduled";
    return html`<div class="item"><div><span class="name">${m.title}</span> ${state}<br><span class="soft">${formatTime(m.starts_at, tz)} to ${formatTime(m.ends_at, tz)}</span></div>
      <div class="actions">${state === "In progress" && html`<form method="post" action="/manage/maintenance/${m.id}/end"><button class="small">End now</button></form>`}<a class="button small" href="/manage/maintenance/${m.id}" aria-label="Edit ${m.title}">Edit</a></div></div>`;
  })}</div>`}</div>
  ${settings.sites.length > 0 && html`<h2>Show it on your own websites</h2>
  <div class="card"><p>Add this line to a website's HTML. A yellow banner then appears at the top of it for maintenance that includes that site, and never for anything else. You choose how early when you schedule it, up to a month ahead.</p>
    <div class="field"><label for="banner-site">Website</label><select id="banner-site">${settings.sites.map((s) => html`<option value="${s.id}">${s.name}</option>`)}</select></div>
    <div class="snippet"><code id="banner-code">${`<script src="${ctx.origin}/banner.js" data-sites="${settings.sites[0].id}" defer></script>`}</code><button type="button" class="small" data-copy>Copy</button></div>
    <p class="hint" style="margin-top:12px">Building something of your own? Read <a href="/status.json" target="_blank">/status.json</a> from any website or app.</p></div>`}</div>`);
}

export function maintenanceForm(ctx, values, id) {
  const { settings } = ctx;
  const title = id ? "Edit maintenance" : "Schedule maintenance";
  return shell({ ...ctx, tab: "maintenance", title }, html`<div class="narrow-list">
  <div class="head"><h1>${title}</h1><a href="/manage/maintenance">Back to maintenance</a></div>
  <form class="card" method="post" action="/manage/maintenance/${id ?? "new"}">
    <div class="field"><label for="title">Title</label><input id="title" name="title" value="${values.title}" maxlength="120" required placeholder="Database upgrade"></div>
    <div class="field"><label for="details">Details (optional)</label><textarea id="details" name="details" rows="3" maxlength="1000">${values.details}</textarea></div>
    <div class="two"><div class="field"><label for="starts">Starts</label><input id="starts" name="starts" type="datetime-local" value="${values.starts}" required></div>
    <div class="field"><label for="ends">Ends</label><input id="ends" name="ends" type="datetime-local" value="${values.ends}" required></div></div>
    <p class="hint" style="margin-bottom:16px">Times are in ${settings.timezone}. You can change that under Look.</p>
    <fieldset><legend>Affected sites</legend>${settings.sites.map((s) => html`<label class="choice"><input type="checkbox" name="sites" value="${s.id}"${values.sites.includes(s.id) && html` checked`}>${s.name}</label>`)}
      <p class="hint">Pick none to show the notice on the status page without pausing any checks.</p></fieldset>
    <div class="field"><label for="lead">Show the banner on those websites</label><select id="lead" name="lead">${LEAD_DAYS.map((days) => html`<option value="${days}"${days === values.lead && html` selected`}>${{ 0: "When it starts", 1: "From 1 day before", 7: "From 1 week before", 14: "From 2 weeks before", 30: "From 1 month before" }[days] ?? `From ${days} days before`}</option>`)}</select>
      <p class="hint">Only on the affected sites above, and only if they have the banner code from the Maintenance tab.</p></div>
    <button class="primary">Save</button></form>
  ${id && removeBox("Remove this maintenance", "The notice disappears from the status page.", `/manage/maintenance/${id}/remove`)}</div>`);
}

const TOLD = ["Not sent", "Sent when it went down", "Sent", "Not sent", "Sent when it went down"]; // By `told`. See alerts.js.

export function alertsPage(ctx, values, incidents, on) {
  const { settings } = ctx;
  // Someone who set up email for requests most likely wants the same here.
  const offer = !values.emailTo && !values.webhook && settings.requests.emailTo;
  return shell({ ...ctx, tab: "alerts", title: "Alerts" }, html`<div class="narrow-list">
  <div class="head"><h1>Alerts</h1><span class="state ${on ? "up" : "pending"}">${on ? "On" : "Off"}</span></div>
  <p class="soft">Get a message when a site goes down. That's after two failed checks in a row, so within about two minutes. If several go down together, you get one message.</p>
  <form method="post" action="/manage/alerts">
    <h2>Discord or another webhook</h2>
    <div class="card"><label for="webhook">Webhook address</label><input id="webhook" name="webhook" type="url" value="${values.webhook}" placeholder="https://discord.com/api/webhooks/...">
      <p class="hint">In Discord, open the channel's settings, then Integrations, then Webhooks. Make one and copy its address. Slack, Zapier, Make and n8n work too. Keep the address private, because anyone who has it can post there.</p></div>
    <h2>Email</h2>
    <div class="card"><div class="two"><div class="field"><label for="emailTo">To</label><input id="emailTo" name="emailTo" type="email" value="${offer ? settings.requests.emailTo : values.emailTo}" placeholder="you@example.com"></div>
      <div class="field"><label for="emailFrom">From</label><input id="emailFrom" name="emailFrom" type="email" value="${offer ? settings.requests.emailFrom : values.emailFrom}" placeholder="status@yourdomain.com"></div></div>
      <p class="hint">${offer ? "Filled in from your request settings. Save to use it here too. " : ""}Needs Cloudflare email on your own domain. <a href="https://github.com/Chupp-Development-Works/uplight-open-status#send-requests-by-email" target="_blank" rel="noopener">Step-by-step setup</a></p></div>
    <div class="card" style="margin-top:18px">${checkbox("recovery", values.recovery, "Also tell me when a site is back up")}</div>
    <div class="save actions"><button class="primary" name="action" value="save">Save</button><button name="action" value="test">Save and send a test</button></div></form>
  <h2>Recent incidents</h2>
  <div id="live-alerts" data-live>${incidents.length === 0 ? html`<div class="card">No incidents yet.</div>` : html`<div class="card list">${incidents.map((i) => html`<div class="item"><div><span class="name">${siteName(settings, i.site_id)}</span><br><span class="soft">${formatTime(i.started_at, settings.timezone)}</span></div>
    <span class="${i.alert_problem ? "down" : "soft"}">${i.alert_problem ? `${i.told % 3 ? "Partly sent" : "Not sent"}: ${i.alert_problem}` : TOLD[i.told]}</span></div>`)}</div>`}</div></div>`);
}

const AREA_NAMES = { inbox: "Inbox", archive: "Archive", done: "Done" };
const AREA_EMPTY = { inbox: "Nothing new. Requests from visitors arrive here.", archive: "Nothing archived. Move requests you want to hold on to here.", done: "Nothing here. Requests you've dealt with go in this area." };

// Like a mail app: the time for today, the date for anything older.
const shortTime = (ms, now, tz) => formatTime(ms, tz).split(", ")[dayOf(ms, tz) === dayOf(now, tz) ? 1 : 0].replace(/ \S+$/, (end) => (dayOf(ms, tz) === dayOf(now, tz) ? "" : end));

export function requestsPage(ctx, { area, search, about, unread, before }, { items, older, counts, abouts }) {
  const { requests, timezone } = ctx.settings;
  const goesTo = [requests.emailTo && `email to ${requests.emailTo}`, requests.webhook && "your webhook"].filter(Boolean).join(" and ");
  const keep = requests.keepDays[area];
  const arrives = !requests.open ? "The request form is off." : goesTo ? `New requests arrive here and are sent by ${goesTo}.` : "New requests arrive here. They aren't being sent anywhere else yet.";
  const note = `${area === "inbox" ? `${arrives} ` : ""}${keep ? `Requests are deleted ${keep} days after they get here.` : "Requests stay until you delete them."}`;
  const filtered = Boolean(search || about || unread);
  const link = (changes) => {
    const all = { in: area === "inbox" ? "" : area, q: search, about, unread: unread ? "1" : "", ...changes };
    const query = new URLSearchParams(Object.entries(all).filter(([, value]) => value)).toString();
    return `/manage/requests${query && `?${query}`}`;
  };
  return shell({ ...ctx, tab: "requests", title: "Requests" }, html`<div class="mail">
  <div class="head"><h1>Requests</h1><a class="button" href="/manage/requests/settings">Settings</a></div>
  <form class="filters" id="filters" method="get" action="/manage/requests" role="search">
    ${area !== "inbox" && html`<input type="hidden" name="in" value="${area}">`}
    <input type="search" name="q" value="${search}" maxlength="100" placeholder="Search messages, emails and codes" aria-label="Search requests">
    <select name="about" aria-label="Show requests about"><option value="">About anything</option>${abouts.map((name) => html`<option value="${name}"${name === about && html` selected`}>${name}</option>`)}</select>
    <label class="choice"><input type="checkbox" name="unread" value="1"${unread && html` checked`}>Unread only</label>
    <noscript><button>Search</button></noscript></form>
  <div id="live-requests" data-live><nav class="areas" aria-label="Areas" style="flex-direction:row">${Object.entries(AREA_NAMES).map(([id, name]) => html`<a href="${link({ in: id === "inbox" ? "" : id })}"${id === area && html` aria-current="page"`}>${name} ${counts[id] || ""}</a>`)}</nav>
  ${items.length === 0 ? html`<div class="card">${filtered ? html`Nothing in ${AREA_NAMES[area]} matches. <a href="${link({ q: "", about: "", unread: "" })}">Clear the filters</a>` : AREA_EMPTY[area]}</div>` : html`<ul class="card inbox">${items.map((r) => html`<li${!r.seen && html` class="unread"`}><a href="/manage/requests/${r.code}">
      <span class="from">${!r.seen && html`<span class="hide">Unread. </span>`}${r.email || "No email given"}</span>
      <span class="line"><b>${r.about}</b> <span class="soft">${r.start.replace(/\s+/g, " ")}</span></span>
      ${r.problem && html`<span class="down">Not forwarded</span>`}
      <span class="when">${shortTime(r.created_at, ctx.now, timezone)}</span></a></li>`)}</ul>`}
  ${(older || before > 0) && html`<p class="actions" style="margin-top:16px">${before > 0 && html`<a class="button" href="${link({})}">Newest</a>`}${older && html`<a class="button" href="${link({ before: older })}">Older</a>`}</p>`}
  <p class="soft" style="margin-top:16px">${note}</p></div></div>`);
}

export function requestPage(ctx, r, area) {
  const { requests, timezone, title } = ctx.settings;
  const keep = requests.keepDays[area];
  const reply = `mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent(`Re: your request to ${title} (${r.code})`)}`;
  return shell({ ...ctx, tab: "requests", title: `Request ${r.code}` }, html`<div class="narrow-list">
  <div class="head"><h1>${r.about}</h1><a href="/manage/requests${area !== "inbox" && `?in=${area}`}">Back to ${AREA_NAMES[area]}</a></div>
  <section class="card"><div class="item letter"><div><span class="name">${r.email ? html`<a href="mailto:${r.email}">${r.email}</a>` : "No email given"}</span><br><span class="soft">Request <code>${r.code}</code></span></div><span class="soft">${formatTime(r.created_at, timezone)}</span></div>
    <p class="text message">${r.message}</p>
    ${r.problem && html`<p class="note bad" style="margin:24px 0 0">Not forwarded: ${r.problem}</p>`}</section>
  <form class="actions" method="post" action="/manage/requests/${r.code}" style="margin-top:18px"><input type="hidden" name="from" value="${area}">
    ${r.email && html`<a class="button primary" href="${reply}">Reply</a>`}${Object.entries({ done: "Move to Done", archive: "Archive", inbox: "Move to Inbox" }).filter(([id]) => id !== area).map(([id, label]) => html`<button name="action" value="${id}">${label}</button>`)}<button name="action" value="unread">Mark as unread</button><button class="danger push" name="action" value="remove">Delete</button></form>
  ${keep > 0 && html`<p class="soft" style="margin-top:18px">Deletes ${formatTime(Math.max(r.moved_at, r.created_at) + keep * DAY_MS, timezone).split(",")[0]}</p>`}</div>`);
}

export function requestSettingsPage(ctx, values) {
  return shell({ ...ctx, tab: "requests", title: "Request settings" }, html`<div class="narrow-list">
  <div class="head"><h1>Request settings</h1><a href="/manage/requests">Back to requests</a></div>
  <form method="post" action="/manage/requests/settings">
    <div class="card">${checkbox("open", values.open, "Show the \"Submit a request\" button on the status page")}
      <p class="hint">A hidden field, a timer and a limit per visitor keep most spam out.</p></div>
    <h2>Delete automatically</h2>
    <div class="card"><div class="two">${Object.entries(AREA_NAMES).map(([area, name]) => html`<div class="field"><label for="keep-${area}">${name}</label><select id="keep-${area}" name="keep-${area}">${KEEP_DAYS.map((days) => html`<option value="${days}"${days === values.keepDays[area] && html` selected`}>${days ? `After ${days} days` : "Never"}</option>`)}</select></div>`)}</div>
      <p class="hint">Counted from the day a request arrives in that area.</p></div>
    <h2>Send by email</h2>
    <div class="card"><p class="soft">Free with your own Cloudflare account. <strong>To</strong> is where you read your mail, and has to be a verified destination address in Cloudflare. <strong>From</strong> can be any address on a domain with Cloudflare email turned on, such as status@yourdomain.com. It doesn't need a mailbox. <a href="https://github.com/Chupp-Development-Works/uplight-open-status#send-requests-by-email" target="_blank" rel="noopener">Step-by-step setup</a></p>
      <div class="two"><div class="field"><label for="emailTo">To</label><input id="emailTo" name="emailTo" type="email" value="${values.emailTo}" placeholder="you@example.com"></div>
      <div class="field"><label for="emailFrom">From</label><input id="emailFrom" name="emailFrom" type="email" value="${values.emailFrom}" placeholder="status@yourdomain.com"></div></div>
      <p class="hint">Leave both empty to turn email off. Replies go to the visitor if they gave an address. Emails use Uplight's design, in light and dark.</p></div>
    <h2>Send to an automation</h2>
    <div class="card"><label for="webhook">Webhook address</label><input id="webhook" name="webhook" type="url" value="${values.webhook}" placeholder="https://">
      <p class="hint">Works with Discord, Slack, Zapier, Make, n8n or another Cloudflare Worker. Each request is sent as JSON.</p></div>
    <div class="save actions"><button class="primary" name="action" value="save">Save</button><button name="action" value="test">Save and send a test</button></div>
  </form></div>`);
}

export function updatePage(ctx, latest, isOld) {
  return shell({ ...ctx, title: "Updates" }, html`<div class="narrow-list">
  <div class="head"><h1>${isOld ? "Update available" : latest ? "You're up to date" : "Updates"}</h1></div>
  <div class="card"><p>You have version <strong>${version}</strong>.${latest ? html` The newest is <strong>${latest}</strong>.` : " Uplight couldn't reach GitHub to check for a newer one. Try again in a few minutes."}</p>
    <p style="margin-top:8px"><a href="${HOME}/commits/main" target="_blank" rel="noopener">See what changed</a></p></div>
  ${isOld && html`<h2>How to update</h2>
  <div class="card"><p>Your sites, history and settings are kept. To be safe, <a href="/manage/data">download a copy</a> first.</p>
    <p class="name" style="margin-top:20px">If your copy is a fork</p>
    <ol><li>Open your copy on GitHub.</li><li>Select <strong>Sync fork</strong>, then <strong>Update branch</strong>.</li><li>Cloudflare deploys it in a minute or two. This notice then goes away.</li></ol>
    <p class="name" style="margin-top:20px">If you used the Deploy to Cloudflare button</p>
    <p>Your copy isn't a fork, so it has no Sync fork button. It takes a few commands instead. <a href="${HOME}#update-uplight" target="_blank" rel="noopener">See the steps</a></p></div>`}</div>`);
}

export const notFoundPage = (ctx) => shell({ ...ctx, title: "Not found" }, html`<h1>Not found</h1><p style="margin-top:12px">That page doesn't exist, or the item was removed. <a href="/manage">Go to sites</a></p>`);
