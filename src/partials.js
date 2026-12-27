// Shared by every theme. A theme includes one with {{>name}}.
export const PARTIALS = {
  brand: `{{#home}}<a class="brand" href="{{home}}">{{/home}}{{^home}}<span class="brand">{{/home}}{{#logo}}<img class="logo" src="{{logo}}" alt="">{{/logo}}<span>{{title}}</span>{{#home}}</a>{{/home}}{{^home}}</span>{{/home}}`,

  siteLogo: `{{#siteLogo}}<img class="site-logo" src="{{siteLogo}}" alt="">{{/siteLogo}}`,

  siteName: `{{>siteLogo}}{{#link}}<a class="out" href="{{link}}">{{name}}</a>{{/link}}{{^link}}{{name}}{{/link}}{{#about}}<span class="about">{{about}}</span>{{/about}}`,

  // Go around {{#sites}} inside {{#folders}}. Sites without a folder get neither.
  folderStart: `{{#folder}}<details class="folder" open data-folder="{{folder}}"><summary><span class="folder-name">{{folder}}</span><span class="soft folder-uptime">{{uptime}}</span><span class="state {{folderStatus}}">{{folderText}}</span>{{>days}}</summary>{{/folder}}`,
  folderEnd: `{{#folder}}</details>{{/folder}}`,

  state: `<span class="state {{status}}">{{statusText}}</span>`,

  days: `<div class="history"><div class="days" role="group" aria-label="{{uptime}} uptime over {{period}}">{{#days}}{{#href}}<a class="{{status}}"{{#cut}} style="--ok:{{ok}}%"{{/cut}} href="{{href}}"{{^last}} tabindex="-1"{{/last}}{{#here}} aria-current="date"{{/here}} title="{{label}}"{{#info}} data-info="{{info}}"{{/info}}></a>{{/href}}{{^href}}<i title="{{label}}"></i>{{/href}}{{/days}}</div><div class="axis"><span>{{historyDays}} days ago</span>{{#removedNote}}<span>{{removedNote}}</span>{{/removedNote}}<span>Today</span></div></div>`,

  chart: `{{#chart}}<figure class="chart"><svg viewBox="0 0 600 100" preserveAspectRatio="none" role="img" aria-label="Response time over the last hour. Average {{average}}, slowest {{slowest}}.">{{#gaps}}<rect class="gap" x="{{at}}" y="0" width="{{wide}}" height="100"/>{{/gaps}}<path class="area" d="{{area}}"/><path class="line" d="{{line}}"/></svg><figcaption class="axis"><span>Response time, last hour</span><span>Average {{average}}</span></figcaption></figure>{{/chart}}`,

  when: `{{#ongoing}}Since {{/ongoing}}<time data-at="{{startedAt}}" data-to="{{endedAt}}">{{when}}</time>`,

  checked: `<time data-at="{{updatedAt}}">{{updated}}</time>`,

  updates: `{{#updates}}<div class="update"><p class="text">{{message}}</p><p class="soft"><time data-at="{{at}}">{{time}}</time></p></div>{{/updates}}`,

  maintenance: `{{#maintenance}}<section class="notice">
    <p class="name">{{title}}</p>
    <p class="soft">{{#active}}In progress until <time data-at="{{endsAt}}">{{ends}}</time>{{/active}}{{^active}}<time data-at="{{startsAt}}" data-to="{{endsAt}}">{{when}}</time>{{/active}}{{#affects}}. Affects {{affects}}{{/affects}}</p>
    {{#details}}<p class="text">{{details}}</p>{{/details}}
  </section>{{/maintenance}}`,

  incidents: `{{^incidents}}<p class="soft">Nothing to report in the last {{historyDays}} days.</p>{{/incidents}}
  {{#incidents}}<article class="incident {{impact}} {{#ongoing}}ongoing{{/ongoing}}">
    <div class="row"><h3>{{>siteLogo}}<a href="{{href}}">{{site}}</a></h3><span class="took">{{took}}</span></div>
    <p>{{reason}}</p>
    <p class="soft">{{>when}}</p>
    {{>updates}}
  </article>{{/incidents}}`,

  footer: `<footer class="foot"><div class="foot-in">
    <p>{{footer}}</p>
    <div class="foot-links"><a class="out" href="https://github.com/Chupp-Development-Works/uplight-open-status">Powered by Uplight</a>{{#canSwitch}}<button type="button" class="open-settings"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4.500h5M11 4.500h3M2 11.500h3M9 11.500h5"/><circle cx="9" cy="4.500" r="2"/><circle cx="7" cy="11.500" r="2"/></svg>Settings</button>{{/canSwitch}}{{#manageLink}}<a href="/manage">Manage</a>{{/manageLink}}{{#requestsOpen}}<a class="button" href="/request">Submit a request</a>{{/requestsOpen}}</div>
  </div></footer>`,
};

export const FONT_CSS = `
@font-face{font-family:"Uplight Sans";src:url(/fonts/sans.woff2) format("woff2");font-weight:100 900;font-display:swap}
@font-face{font-family:"Uplight Serif";src:url(/fonts/serif.woff2) format("woff2");font-weight:500;font-display:swap}`;

// Marks links that leave the status page. Drawn as a mask, so it takes the text color.
const OUT = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.500 3H3.500A1.500 1.500 0 0 0 2 4.500v8A1.500 1.500 0 0 0 3.500 14h8a1.500 1.500 0 0 0 1.500-1.500v-3M9.500 2H14v4.500M14 2 7.500 8.500"/></svg>')}")`;

// Loaded before the theme's own styles, so a theme can override any of it.
export const BASE_CSS = `${FONT_CSS}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;background:var(--bg);color:var(--ink);font:1rem/1.5 var(--font);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;--status:var(--soft)}
body.up{--status:var(--up)}body.down{--status:var(--down)}body.partial,body.slow,body.delayed{--status:var(--partial)}
h1,h2,h3,p,figure{margin:0}h1,h2,.headline{font-family:var(--heading-font);font-weight:600;letter-spacing:-.015em}h1{font-size:1.15rem}h2{font-size:1.4rem}h3{font-size:1.05rem;font-weight:600}
a{color:inherit;text-decoration-color:color-mix(in srgb,currentColor 40%,transparent);text-underline-offset:.22em}a:hover{text-decoration-color:currentColor}
.out::after{content:"";display:inline-block;width:.72em;height:.72em;margin-left:.35em;background:currentColor;-webkit-mask:${OUT} center/contain no-repeat;mask:${OUT} center/contain no-repeat;opacity:.65}.out:hover::after{opacity:1}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
.wrap{width:100%;max-width:var(--width);margin-inline:auto;padding-inline:clamp(20px,4vw,40px)}
.soft{color:var(--soft)}
.brand{display:inline-flex;align-items:center;gap:12px;font-weight:600;text-decoration:none;overflow-wrap:break-word}
.logo{display:block;flex:none;height:40px;width:auto;max-width:180px;object-fit:contain}
.row{display:flex;justify-content:space-between;align-items:baseline;gap:16px}
.name{font-weight:600;overflow-wrap:anywhere}
.site-logo{height:1.5em;width:auto;max-width:5em;object-fit:contain;vertical-align:-.4em;margin-right:.5em}
.about{display:block;margin-top:4px;font-size:1rem;font-weight:400;line-height:1.45;letter-spacing:0;color:var(--soft)}
.state{white-space:nowrap;font-weight:600;display:inline-flex;align-items:center;gap:.5em}.state::before{content:"";width:.6em;height:.6em;border-radius:50%;background:currentColor}
.state.up{color:var(--up)}.state.down{color:var(--down)}.state.slow{color:var(--partial)}.state.pending,.state.maintenance{color:var(--soft)}
.days{display:flex;align-items:flex-end;gap:min(3px,.3%);height:var(--bar-height)}
.days>*{flex:1 1 0;height:100%;min-width:0;border-radius:2px;background:linear-gradient(to top,var(--up) var(--ok,100%),var(--down) 0)}
.days>.down:not([style]){background:var(--down)}
.days>i,.days>.none{height:3px;background:var(--none)}
.days>.removed{background:none;box-shadow:inset 0 0 0 1px var(--soft)}
.days>[aria-current]{outline:2px solid var(--ink);outline-offset:2px}
.days>a:hover,.days>a:focus-visible,.days>a.on{outline:2px solid var(--ink);outline-offset:2px}
.pop{position:absolute;z-index:9;max-width:290px;padding:14px 18px;border-radius:min(var(--radius),12px);box-shadow:0 10px 34px #0004;background:var(--ink);color:var(--bg);font-size:.95rem;line-height:1.4;pointer-events:none}
.pop p+p{margin-top:4px}.pop .day{font-weight:600;font-size:1.05rem}.pop .is{display:flex;align-items:center;gap:8px}.pop .is::before{content:"";flex:none;width:10px;height:10px;border-radius:3px;background:var(--mark)}.pop .is.removed::before{background:none;box-shadow:inset 0 0 0 1.5px currentColor}.pop::after{content:"";position:absolute;left:var(--tail);bottom:-5px;width:12px;height:12px;margin-left:-6px;background:inherit;rotate:45deg}.pop.below::after{bottom:auto;top:-5px}time[data-note]{cursor:help;text-decoration:underline dotted;text-underline-offset:.22em}.pop a{pointer-events:auto;display:inline-block;margin-top:8px;font-weight:600}
h3 a{text-decoration-color:transparent}
html{scrollbar-color:var(--none) transparent}
.axis{display:flex;justify-content:space-between;gap:16px;color:var(--soft);font-size:.875rem;margin-top:8px}
.chart svg{display:block;width:100%;height:72px;border-bottom:1px solid var(--line)}
.chart .line{fill:none;stroke:var(--up);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.chart .area{fill:var(--up);opacity:.13}.chart .gap{fill:var(--down);opacity:.38}
.text{white-space:pre-line;overflow-wrap:anywhere}.update{margin-top:14px;padding-left:16px;border-left:2px solid var(--line)}
.notice{border-radius:var(--radius);background:var(--notice);color:var(--on-notice);padding:18px 22px;margin-bottom:20px}.notice .name{font-size:1.15rem}.notice .soft{color:inherit}.notice .text{margin-top:6px}
.incident{padding:20px 0;border-top:1px solid var(--line)}.took{color:var(--soft)}.ongoing .took{color:var(--down);font-weight:600}.slow.ongoing .took{color:var(--partial)}
.button{display:inline-block;padding:10px 18px;border:0;border-radius:var(--radius);background:var(--accent);color:var(--on-accent);font:600 1rem/1.4 var(--font);text-decoration:none;cursor:pointer}.button:hover{background:color-mix(in srgb,var(--accent) 86%,var(--bg))}
.foot{margin-top:auto;font-size:.95rem;color:var(--soft)}
.foot-in{width:100%;max-width:var(--width);margin-inline:auto;padding:24px clamp(20px,4vw,40px) 28px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px 28px}
.folder{margin-bottom:14px}.folder>summary{display:flex;flex-wrap:wrap;align-items:baseline;gap:12px;padding:16px 2px;cursor:pointer;list-style:none}.folder>summary::-webkit-details-marker{display:none}
.folder>summary::before{content:"";flex:none;align-self:center;width:.5em;height:.5em;border:solid var(--soft);border-width:0 2px 2px 0;rotate:-45deg}.folder[open]>summary::before{rotate:45deg}.folder-name{font:600 1.3rem/1.3 var(--heading-font);overflow-wrap:anywhere;flex:1 1 0;min-width:0}.folder>summary>.history{flex:1 0 100%;min-width:0;cursor:auto}
.folder:not([open]){border-bottom:1px solid var(--line)}
.open-settings{display:inline-flex;align-items:center;gap:8px;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;text-decoration:underline;text-decoration-color:color-mix(in srgb,currentColor 40%,transparent);text-underline-offset:.22em}.open-settings:hover{text-decoration-color:currentColor}.open-settings svg{width:1.05em;height:1.05em;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round}
.settings{width:min(680px,calc(100vw - 28px));max-height:min(86vh,760px);overflow:auto;padding:26px clamp(20px,4vw,34px) 28px;border:1px solid var(--line);border-radius:min(var(--radius),16px);background:var(--bg);color:var(--ink)}.settings::backdrop{background:#0009}.settings .row{align-items:center}.settings h2{margin:0}
.settings fieldset{margin:22px 0 0;padding:0;border:0;min-width:0}.settings legend{font-weight:600;margin-bottom:10px;padding:0}.settings p{margin-top:12px}.settings fieldset+p{margin-top:22px}.settings label{cursor:pointer;position:relative}.settings input{position:absolute;opacity:0}
.modes{display:flex;border:1px solid var(--soft);border-radius:min(var(--radius),10px);overflow:hidden}.modes label{flex:1;text-align:center}.modes label+label{border-left:1px solid var(--soft)}.modes span{display:block;padding:9px 6px}.modes input:checked+span{background:var(--ink);color:var(--bg);font-weight:600}.modes input:focus-visible+span{outline:3px solid var(--accent);outline-offset:-5px}fieldset:disabled .modes{opacity:.45}
.looks{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:16px 14px}.looks svg{display:block;width:100%;border-radius:8px;margin-bottom:7px;box-shadow:0 0 0 1px var(--soft)}.looks input:checked~svg{box-shadow:0 0 0 2px var(--bg),0 0 0 5px var(--ink)}.looks input:checked~span{font-weight:600}.looks input:focus-visible~svg{outline:3px solid var(--accent);outline-offset:6px}.looks .soft{font-weight:400}
.foot-links{display:flex;flex-wrap:wrap;align-items:center;gap:12px 26px;margin-left:auto}
`;
