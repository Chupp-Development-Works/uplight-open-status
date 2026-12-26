// Shared by every theme. A theme includes one with {{>name}}.
export const PARTIALS = {
  brand: `{{#home}}<a class="brand" href="{{home}}">{{/home}}{{^home}}<span class="brand">{{/home}}{{#logo}}<img class="logo" src="{{logo}}" alt="">{{/logo}}<span>{{title}}</span>{{#home}}</a>{{/home}}{{^home}}</span>{{/home}}`,

  siteName: `{{#link}}<a href="{{link}}">{{name}}</a>{{/link}}{{^link}}{{name}}{{/link}}`,

  state: `<span class="state {{status}}">{{statusText}}</span>`,

  days: `<div class="history"><div class="days" role="img" aria-label="{{uptime}} uptime over {{period}}">{{#days}}<i class="{{status}}" style="--ok:{{ok}}%" title="{{label}}"></i>{{/days}}</div><div class="axis"><span>{{historyDays}} days ago</span><span>Today</span></div></div>`,

  chart: `{{#chart}}<figure class="chart"><svg viewBox="0 0 600 100" preserveAspectRatio="none" role="img" aria-label="Response time over the last hour. Average {{average}}, slowest {{slowest}}.">{{#gaps}}<rect class="gap" x="{{at}}" y="0" width="{{wide}}" height="100"/>{{/gaps}}<path class="area" d="{{area}}"/><path class="line" d="{{line}}"/></svg><figcaption class="axis"><span>Response time, last hour</span><span>Average {{average}}</span></figcaption></figure>{{/chart}}`,

  updates: `{{#updates}}<div class="update"><p class="text">{{message}}</p><p class="soft">{{time}}</p></div>{{/updates}}`,

  maintenance: `{{#maintenance}}<section class="notice">
    <p class="name">{{title}}</p>
    <p class="soft">{{#active}}In progress until {{ends}}{{/active}}{{^active}}{{when}}{{/active}}{{#affects}}. Affects {{affects}}{{/affects}}</p>
    {{#details}}<p class="text">{{details}}</p>{{/details}}
  </section>{{/maintenance}}`,

  incidents: `{{^incidents}}<p class="soft">Nothing to report in the last {{historyDays}} days.</p>{{/incidents}}
  {{#incidents}}<article class="incident {{#ongoing}}ongoing{{/ongoing}}">
    <div class="row"><h3>{{site}}</h3><span class="took">{{#ongoing}}Down for {{duration}} so far{{/ongoing}}{{^ongoing}}Resolved after {{duration}}{{/ongoing}}</span></div>
    <p>{{reason}}</p>
    <p class="soft">{{when}}</p>
    {{>updates}}
  </article>{{/incidents}}`,

  footer: `<footer class="foot"><div class="foot-in">
    <p>{{footer}}</p>
    <div class="foot-links">{{#poweredBy}}<a href="https://github.com/TheDrDano/uplight-open-status">Powered by Uplight</a>{{/poweredBy}}{{#manageLink}}<a href="/manage">Manage</a>{{/manageLink}}{{#requestsOpen}}<a class="button" href="/request">Submit a request</a>{{/requestsOpen}}</div>
  </div></footer>`,
};

export const FONT_CSS = `
@font-face{font-family:"Uplight Sans";src:url(/fonts/sans.woff2) format("woff2");font-weight:100 900;font-display:swap}
@font-face{font-family:"Uplight Serif";src:url(/fonts/serif.woff2) format("woff2");font-weight:500;font-display:swap}`;

// Loaded before the theme's own styles, so a theme can override any of it.
export const BASE_CSS = `${FONT_CSS}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;background:var(--bg);color:var(--ink);font:1rem/1.5 var(--font);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;--status:var(--soft)}
body.up{--status:var(--up)}body.down{--status:var(--down)}body.partial,body.delayed{--status:var(--partial)}
h1,h2,h3,p,figure{margin:0}h1,h2,.headline{font-family:var(--heading-font);font-weight:600;letter-spacing:-.015em}h1{font-size:1.15rem}h2{font-size:1.4rem}h3{font-size:1.05rem;font-weight:600}
a{color:inherit;text-decoration-color:color-mix(in srgb,currentColor 40%,transparent);text-underline-offset:.22em}a:hover{text-decoration-color:currentColor}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
.wrap{width:100%;max-width:var(--width);margin-inline:auto;padding-inline:clamp(20px,4vw,40px)}
.soft{color:var(--soft)}
.brand{display:inline-flex;align-items:center;gap:12px;font-weight:600;text-decoration:none;overflow-wrap:break-word}
.logo{display:block;flex:none;height:40px;width:auto;max-width:180px;object-fit:contain}
.row{display:flex;justify-content:space-between;align-items:baseline;gap:16px}
.name{font-weight:600;overflow-wrap:anywhere}
.state{white-space:nowrap;font-weight:600;display:inline-flex;align-items:center;gap:.5em}.state::before{content:"";width:.6em;height:.6em;border-radius:50%;background:currentColor}
.state.up{color:var(--up)}.state.down{color:var(--down)}.state.pending,.state.maintenance{color:var(--soft)}
.days{display:flex;align-items:flex-end;gap:3px;height:var(--bar-height)}
.days i{flex:1;height:100%;min-width:1px;border-radius:2px;background:linear-gradient(to top,var(--up) var(--ok),var(--down) 0)}
.days .none{height:3px;background:var(--none)}
@media(max-width:600px){.days{gap:1px}}
.axis{display:flex;justify-content:space-between;gap:16px;color:var(--soft);font-size:.875rem;margin-top:8px}
.chart svg{display:block;width:100%;height:72px;border-bottom:1px solid var(--line)}
.chart .line{fill:none;stroke:var(--up);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.chart .area{fill:var(--up);opacity:.13}.chart .gap{fill:var(--down);opacity:.38}
.text{white-space:pre-line;overflow-wrap:anywhere}.update{margin-top:14px;padding-left:16px;border-left:2px solid var(--line)}
.notice{border:1px solid var(--line);border-radius:var(--radius);background:var(--card);padding:18px 22px;margin-bottom:20px}
.incident{padding:20px 0;border-top:1px solid var(--line)}.took{color:var(--soft)}.ongoing .took{color:var(--down);font-weight:600}
.button{display:inline-block;padding:10px 18px;border:0;border-radius:var(--radius);background:var(--accent);color:var(--on-accent);font:600 1rem/1.4 var(--font);text-decoration:none;cursor:pointer}.button:hover{background:color-mix(in srgb,var(--accent) 86%,var(--bg))}
.foot{margin-top:auto;font-size:.95rem;color:var(--soft)}
.foot-in{width:100%;max-width:var(--width);margin-inline:auto;padding:24px clamp(20px,4vw,40px) 28px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px 28px}
.foot-links{display:flex;flex-wrap:wrap;align-items:center;gap:12px 26px;margin-left:auto}
`;
