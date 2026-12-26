# Uplight

An open source status page for your websites and services. Uplight checks each site every minute, keeps 90 days of uptime history, records incidents, and publishes the results on a page you can fully restyle.

It runs as a single Cloudflare Worker with a D1 database, and it fits in Cloudflare's free plan. Because it doesn't run on your own server, the page stays up when your server goes down.

![Uplight with the standard theme](docs/standard.png)

## Contents

- [What it does](#what-it-does)
- [Install](#install)
- [Set up sign-in](#set-up-sign-in)
- [Manage your page](#manage-your-page)
- [Set it up from a file instead](#set-it-up-from-a-file-instead)
- [Themes](#themes)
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
- Includes a private panel at `/manage` for sites, incidents, maintenance and themes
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

## Set up sign-in

The panel at `/manage` stays off until you choose how to sign in. Pick one. If you set up both, only Cloudflare login works.

### Cloudflare login (recommended)

This uses [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/), so there's no password to guess and nobody reaches the panel without signing in to Cloudflare first.

1. In the Cloudflare dashboard, open **Zero Trust**. If you haven't used it before, finish its setup.
2. Go to **Access controls**, then **Applications**, and create a new **Self-hosted** application.
3. For the address, enter your status page's hostname, with `manage` as the path. Don't leave the path empty, or visitors will have to sign in to see the public page.
4. Add an **Allow** policy that includes **Cloudflare Account Member**, or your own email address.
5. Save, then open `/manage` and sign in. If no password is set, the page shows the application's audience tag. You can also find the tag in the application's settings.
6. Add that tag to the Worker as a **Secret** named `ACCESS_AUD`. In a terminal: `npx wrangler secret put ACCESS_AUD`

Reload `/manage` and you're in. Everyone the policy allows can change everything, so keep it narrow.

Don't use the **Protect this Worker behind Access** switch with **All traffic** for this. It covers the whole Worker, including the public page.

### Password

Add a **Secret** named `ADMIN_PASSWORD` in the Worker's settings, with at least 12 characters. Use a long, random one from a password manager. In a terminal:

```sh
npx wrangler secret put ADMIN_PASSWORD
```

Never put the password in `wrangler.jsonc` or anywhere else in the repository.

- After five wrong passwords, an address has to wait 15 minutes.
- You stay signed in for seven days. Changing the password signs everyone out.

## Manage your page

Open `/manage` on your status page's address and sign in.

![The sites tab at /manage](docs/manage.png)

| Tab | What you can do |
| --- | --- |
| Sites | Add, edit, reorder and remove sites. **Test now** checks an address before you save it. |
| Incidents | Post updates for visitors, correct the details, or remove a false alarm. |
| Maintenance | Announce planned work. The sites you pick aren't checked during that time, so it doesn't count as downtime. |
| Look | Change the title, description, theme and time zone, with a preview of each theme. |

Changes reach the public page within a minute. You don't need to deploy again.

## Set it up from a file instead

`uplight.config.js` holds the starting settings. Uplight uses it until the first time you save sites or look settings at `/manage`. After that, the panel is in charge and edits to the file have no effect.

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
| `method` | No | `GET`, `HEAD` or `POST`. The default is `GET`. |
| `expect` | No | Status codes that count as up. The default is anything from 200 to 399. |

Redirects aren't followed, so a redirect counts as up. To check the page behind a redirect, use its final address.

## Themes

Pick a theme on the **Look** tab.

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

Copy a file in `themes/`, change it, add it to `themes/index.js`, and deploy. It then appears on the **Look** tab. Themes are plain HTML and CSS with three kinds of tag:

```html
{{title}}                      a value, always escaped
{{#sites}} ... {{/sites}}      repeat for each item, or show if a value is set
{{^incidents}} ... {{/incidents}}   show if empty
```

**Page:** `title`, `description`, `headline`, `updated`, `historyDays`, `status` (`up`, `partial`, `down`, `maintenance`, `pending` or `delayed`), and `isUp`, `isPartial`, `isDown`, `isMaintenance`, `isPending`, `isDelayed`

**Each of `sites`:** `id`, `name`, `link`, `statusText`, `uptime`, `response`, `days`, `status` (`up`, `down`, `maintenance` or `pending`), and `isUp`, `isDown`, `isMaintenance`, `isPending`

**Each of a site's `days`:** `date`, `label`, `status` (`up`, `partial`, `down` or `none`). A day is `down` at 5% downtime or more.

**Each of `incidents`:** `site`, `reason`, `started`, `ended`, `duration`, `ongoing`, and `updates`, each with `time` and `message`

**Each of `maintenance`:** `title`, `details`, `starts`, `ends`, `affects`, `active`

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
| `/manage` says to set up sign-in first | Follow [Set up sign-in](#set-up-sign-in). |
| `/manage` says "Sign-in blocked" | `ACCESS_AUD` is set, but Access isn't protecting the address you opened, or the tag is from another application. Compare both with the application in Zero Trust. |
| Visitors have to sign in to see the status page | The Access application covers the whole address. Set its path to `manage`. |
| Edits to `uplight.config.js` do nothing | Something was saved at `/manage`, which now holds the settings. Make the change there. |
| A working site shows as down | Its firewall may block automated requests. Allow the user agent `Uplight`, or list the status code it returns in `expect`. |

## Work on it locally

```sh
cp .dev.vars.example .dev.vars   # then add a password for /manage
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
- **Days run midnight to midnight UTC** in the history bars, whatever time zone you choose.
- **No alerts yet.** Uplight shows outages but doesn't message you about them.

## License

MIT
