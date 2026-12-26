# Uplight

An open source status page for your websites and services. Uplight checks each site every minute, keeps 90 days of uptime history, records incidents, and publishes the results on a page you can fully restyle.

It runs as a single Cloudflare Worker with a D1 database, and it fits in Cloudflare's free plan. Because it doesn't run on your own server, the page stays up when your server goes down.

![Uplight with the standard theme](docs/standard.png)

## Contents

- [What it does](#what-it-does)
- [Install](#install)
- [Add your sites](#add-your-sites)
- [Choose a theme](#choose-a-theme)
- [Make a theme](#make-a-theme)
- [Use your own domain](#use-your-own-domain)
- [Troubleshooting](#troubleshooting)
- [Work on it locally](#work-on-it-locally)
- [Limits](#limits)

## What it does

- Checks up to 40 sites every minute
- Marks a site down after two failed checks in a row, so a single dropped request isn't reported as an outage
- Opens an incident when a site goes down and closes it when the site recovers
- Shows current status, response time, daily history and uptime percentage
- Includes four themes, each a single HTML file

## Install

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up). Pick one of these methods.

### From the Cloudflare dashboard

1. Fork this repository.
2. In the Cloudflare dashboard, open **Workers & Pages** and select **Create application**.
3. Choose **GitHub**, then your fork. Create a Worker, not a Pages project. Pages can't run scheduled checks.
4. Set the Worker name to `uplight`. It must match `name` in `wrangler.jsonc`.
5. Leave the build command empty and keep the deploy command as `npx wrangler deploy`.
6. Select **Save and Deploy**.

Every push to your main branch then deploys automatically.

### From a terminal

You need Node.js 22 or newer.

```sh
git clone https://github.com/TheDrDano/uplight-open-status
cd uplight-open-status
npm install
npx wrangler login
npm run deploy
```

### With the deploy button

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/TheDrDano/uplight-open-status)

### After installing

Open the `workers.dev` address that Cloudflare gives you. The page says "Waiting for the first check" until the first check runs, which can take a few minutes. The database is created by the first deploy, and its tables are created on first use.

## Add your sites

Open `uplight.config.js`, replace the example sites with your own, and deploy again.

```js
sites: [
  { id: "website", name: "Website", url: "https://example.com/", link: "https://example.com/" },
  { id: "api", name: "API", url: "https://api.example.com/health", expect: [200] },
],
```

| Setting | Required | What it does |
| --- | --- | --- |
| `id` | Yes | Key for the site's history. Use lowercase letters, numbers and dashes. Changing it starts the history over. |
| `name` | Yes | Name shown on the page. |
| `url` | Yes | Address to check. It isn't shown on the page. |
| `link` | No | Public link for the name. |
| `method` | No | Request method. The default is `GET`. |
| `expect` | No | Status codes that count as up. The default is anything from 200 to 399. |

Redirects aren't followed, so a redirect counts as up. To check the page behind a redirect, use its final address.

## Choose a theme

Change the import at the top of `uplight.config.js`, then deploy again:

```js
import theme from "./themes/compact.html";
```

| Theme | Best for |
| --- | --- |
| `standard` | Most sites. A list with daily history bars. Follows the visitor's light or dark setting. |
| `compact` | Long lists. One line per site. Follows the visitor's light or dark setting. |
| `panels` | Wall screens and dashboards. A dark grid with large uptime figures. |
| `banner` | Customer-facing pages. The overall status comes first, in a full-width band. |

| Standard | Compact |
| --- | --- |
| ![Standard theme](docs/standard.png) | ![Compact theme](docs/compact.png) |

| Panels | Banner |
| --- | --- |
| ![Panels theme](docs/panels.png) | ![Banner theme](docs/banner.png) |

## Make a theme

Copy a file in `themes/`, change it, and import it at the top of `uplight.config.js`. Themes are plain HTML and CSS with three kinds of tag:

```html
{{title}}                      a value, always escaped
{{#sites}} ... {{/sites}}      repeat for each item, or show if a value is set
{{^incidents}} ... {{/incidents}}   show if empty
```

**Page:** `title`, `description`, `headline`, `updated`, `historyDays`, `status` (`up`, `partial`, `down`, `pending` or `delayed`), and `isUp`, `isPartial`, `isDown`, `isPending`, `isDelayed`

**Each of `sites`:** `id`, `name`, `link`, `statusText`, `uptime`, `response`, `days`, `status` (`up`, `down` or `pending`), and `isUp`, `isDown`, `isPending`

**Each of a site's `days`:** `date`, `label`, `status` (`up`, `partial`, `down` or `none`). A day is `down` at 5% downtime or more.

**Each of `incidents`:** `site`, `reason`, `started`, `ended`, `duration`, `ongoing`

Themes can run scripts, so read one before you install it.

## Use your own domain

The domain must be on your Cloudflare account. Open the Worker in the dashboard, go to its domain settings, and add a custom domain such as `status.example.com`.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| The page never leaves "Waiting for the first check" | Give a new deploy a few minutes. Then open the Worker in the dashboard, confirm it has a cron trigger, and check its logs. |
| "Checks are delayed" | No check has finished in the last five minutes. Check the Worker's logs. |
| The build fails with a permissions error for D1 | Give the build's API token D1 edit access, or deploy once from a terminal. |
| The build fails because of the Worker name | Make the name in the dashboard match `name` in `wrangler.jsonc`. |
| The deploy fails with a message starting `uplight.config.js:` | The rest of the message says which setting to fix. |
| A working site shows as down | Its firewall may block automated requests. Allow the user agent `Uplight`, or list the status code it returns in `expect`. |

## Work on it locally

```sh
npm test
npm run dev
curl "http://localhost:8787/cdn-cgi/handler/scheduled?cron=*+*+*+*+*"   # run a check now
```

## Limits

- **40 sites.** The free plan allows 50 outside requests per run.
- **Don't host it next to what it watches.** That's why it runs on Cloudflare: a status page on your own server goes down with the server.
- **It can't report a Cloudflare outage,** because it would be down too.
- **Workers on the same domain.** Cloudflare blocks a Worker from fetching another Worker on the same zone unless that Worker uses a Custom Domain.
- **Public addresses only.** It can't reach sites on a private network.
- Times are in UTC. There are no alerts yet.

## License

MIT
