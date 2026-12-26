# Uplight

A small status page you can restyle completely. It checks your sites every minute and runs as one Cloudflare Worker, which fits in the free plan.

| Daylight | Night |
| --- | --- |
| ![Daylight theme](docs/daylight.png) | ![Night theme](docs/night.png) |

- Current status, 90 days of uptime and past incidents
- A site is marked down after two failed checks in a row, so one blip doesn't raise an alarm
- Themes are single HTML files
- No servers, no build step, and Wrangler is the only dependency

## Deploy

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/TheDrDano/uplight-open-status)

Or from a terminal, with Node 22 or newer and a free Cloudflare account:

```sh
git clone https://github.com/TheDrDano/uplight-open-status
cd uplight-open-status
npm install
npx wrangler login
npm run deploy
```

The first deploy creates the database, and the tables are created on first use. The first check can take a few minutes to show up. To use your own domain, add it to the Worker in the Cloudflare dashboard under its domain settings.

## Configure

Edit `uplight.config.js` and deploy again.

| Site setting | Required | What it does |
| --- | --- | --- |
| `id` | yes | Key for the site's history. Lowercase letters, numbers and dashes. Changing it starts the history over. |
| `name` | yes | Name shown on the page |
| `url` | yes | Address to check. It isn't shown on the page. |
| `link` | no | Public link for the name |
| `method` | no | `GET` by default |
| `expect` | no | Status codes that count as up, like `[200, 401]`. The default is anything from 200 to 399. |

Redirects are not followed, so a redirect counts as up. Use the final address if you want the page behind it checked.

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
