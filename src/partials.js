// Shared by every theme. A theme includes one with {{>name}}.
export const PARTIALS = {
  brand: `{{#home}}<a class="brand" href="{{home}}">{{/home}}{{^home}}<span class="brand">{{/home}}{{#logo}}<img class="logo" src="{{logo}}" alt="">{{/logo}}<span>{{title}}</span>{{#home}}</a>{{/home}}{{^home}}</span>{{/home}}`,

  siteName: `{{#link}}<a href="{{link}}">{{name}}</a>{{/link}}{{^link}}{{name}}{{/link}}`,

  days: `<div class="days" role="img" aria-label="{{uptime}} uptime over {{period}}">{{#days}}<i class="{{status}}" title="{{label}}"></i>{{/days}}</div>`,

  updates: `{{#updates}}<div class="update"><p class="text">{{message}}</p><p class="soft">{{time}}</p></div>{{/updates}}`,

  maintenance: `{{#maintenance}}<section class="notice">
    <p class="name">{{title}}</p>
    <p class="soft">{{#active}}In progress until {{ends}}{{/active}}{{^active}}Scheduled for {{starts}} to {{ends}}{{/active}}{{#affects}}. Affects {{affects}}{{/affects}}</p>
    {{#details}}<p class="text">{{details}}</p>{{/details}}
  </section>{{/maintenance}}`,

  incidents: `{{^incidents}}<p class="soft">None in the last {{historyDays}} days.</p>{{/incidents}}
  {{#incidents}}<article class="incident">
    <div class="row"><span class="name">{{site}}</span><span class="{{#ongoing}}state down{{/ongoing}}">{{#ongoing}}Ongoing, {{/ongoing}}{{duration}}</span></div>
    <p class="soft">{{reason}}. {{started}}{{#ended}} to {{ended}}{{/ended}}</p>
    {{>updates}}
  </article>{{/incidents}}`,

  footer: `<footer class="foot"><div class="foot-in">
    <p>{{footer}}</p>
    <div class="foot-links">{{#poweredBy}}<a href="https://github.com/TheDrDano/uplight-open-status">Powered by Uplight</a>{{/poweredBy}}{{#manageLink}}<a href="/manage">Manage</a>{{/manageLink}}{{#requestsOpen}}<a class="button" href="/request">Submit a request</a>{{/requestsOpen}}</div>
  </div></footer>`,
};

// Loaded before the theme's own styles, so a theme can override any of it.
export const BASE_CSS = `
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;background:var(--bg);color:var(--ink);font:16px/1.5 var(--font);--status:var(--soft)}
body.up{--status:var(--up)}body.down{--status:var(--down)}body.partial,body.delayed{--status:var(--partial)}
h1,h2,p{margin:0}h1,h2,.headline{font-family:var(--heading-font)}
a{color:inherit;text-decoration-color:var(--accent);text-underline-offset:3px}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.wrap{width:100%;max-width:var(--width);margin-inline:auto;padding-inline:24px}
.soft{color:var(--soft);font-size:.92em}
.brand{display:inline-flex;align-items:center;gap:12px;font-weight:600;text-decoration:none;overflow-wrap:break-word}
.logo{display:block;flex:none;height:40px;width:auto;max-width:180px;object-fit:contain}
.row{display:flex;justify-content:space-between;align-items:baseline;gap:16px}
.name{font-weight:600;overflow-wrap:anywhere}
.state{white-space:nowrap}.state.up{color:var(--up)}.state.down{color:var(--down);font-weight:600}.state.pending,.state.maintenance{color:var(--soft)}
.days{display:flex;gap:2px;height:var(--bar-height)}.days i{flex:1;border-radius:1px;background:var(--none)}
.days .up{background:var(--up)}.days .partial{background:var(--partial)}.days .down{background:var(--down)}
@media(max-width:600px){.days{gap:1px}}
.text{white-space:pre-line;overflow-wrap:anywhere}.update{margin-top:10px}
.notice{border:1px solid var(--line);border-radius:var(--radius);background:var(--card);padding:16px 20px;margin-bottom:16px}
.incident{padding:16px 0;border-bottom:1px solid var(--line)}
.button{display:inline-block;padding:9px 16px;border:0;border-radius:var(--radius);background:var(--accent);color:var(--on-accent);font:600 1rem/1.4 var(--font);text-decoration:none;cursor:pointer}
.foot{margin-top:auto;border-top:1px solid var(--line);font-size:.92rem;color:var(--soft)}
.foot-in{width:100%;max-width:var(--width);margin-inline:auto;padding:18px 24px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 24px}
.foot-links{display:flex;flex-wrap:wrap;align-items:center;gap:10px 22px;margin-left:auto}
`;
