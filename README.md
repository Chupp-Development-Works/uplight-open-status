<img src="docs/icon.svg" width="72" height="72" alt="Uplight icon">

# Uplight

An open source status page for your websites and services. Uplight checks each site every minute, keeps 90 days of uptime history, records incidents, and publishes it all on a page you can make your own.

It runs as a single Cloudflare Worker with a D1 database and fits in Cloudflare's free plan. Because it doesn't run on your own server, the page stays up when your server goes down.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/TheDrDano/uplight-open-status)

![The Look tab, with the live view beside it](docs/manage.png)

## Contents

- [What it does](#what-it-does)
- [Install](#install)
- [Set up sign-in](#set-up-sign-in)
- [Manage your page](#manage-your-page)
- [What visitors see](#what-visitors-see)
- [Themes](#themes)
- [Branding and custom CSS](#branding-and-custom-css)
- [Request form](#request-form)
- [Maintenance banner on your own websites](#maintenance-banner-on-your-own-websites)
- [Set it up from a file instead](#set-it-up-from-a-file-instead)
- [Make a theme](#make-a-theme)
- [Use your own domain](#use-your-own-domain)
- [Troubleshooting](#troubleshooting)
- [Work on it locally](#work-on-it-locally)
- [Limits](#limits)
- [License](#license)

## What it does

- Checks up to 40 sites every minute, and marks one down after two failed checks in a row
- Opens an incident when a site goes down and closes it when the site recovers
- Shows current status, a response time chart for the last hour, 90 days of history and uptime
- Gives you a private manager at `/manage` with a live view of the page as you edit
- Includes seven themes, your own branding, and custom CSS
- Takes requests from visitors, with spam protection, and forwards them by email or webhook

## Install

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up).

### One click

1. Select the **Deploy to Cloudflare** button at the top of this page.
2. Connect your GitHub or GitLab account. Cloudflare puts your own copy of Uplight there.
3. Enter a password of at least 12 characters for `ADMIN_PASSWORD`. Keep the other defaults.
4. Select the deploy button and wait for the build to finish.
5. Open the `workers.dev` address you're given, add `/manage`, and sign in with that password.
6. Add your sites.

The first check can take a few minutes to show up.

### From a fork

1. Fork this repository.
2. In the Cloudflare dashboard, open **Workers & Pages** and select **Create application**.
3. Choose **GitHub**, then your fork. Create a Worker, not a Pages project. Pages can't run scheduled checks.
4. Leave the build command empty and keep the deploy command as `npx wrangler deploy`.
5. Deploy, then [set up sign-in](#set-up-sign-in).

Every push to your main branch then deploys automatically.

### From a terminal

You need Node.js 22 or newer.

```sh
git clone https://github.com/TheDrDano/uplight-open-status
cd uplight-open-status
npm install
npx wrangler login
npm run deploy
npx wrangler secret put ADMIN_PASSWORD
```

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

Open `/manage` on your status page's address and sign in. **Live view** slides out from the side and shows the real page, in desktop or phone size.

| Tab | What you can do |
| --- | --- |
| Sites | Add, edit, reorder and remove sites. **Test now** checks an address before you save it. |
| Incidents | Post updates for visitors, correct the details, or remove a false alarm. |
| Maintenance | Announce planned work. The sites you pick aren't checked during that time, so it doesn't count as downtime. |
| Requests | Read what visitors send, and choose where it's forwarded. |
| Data | See what's stored, download all of it, or remove some of it. |
| Look | Change the theme, branding, time zone and CSS. The live view updates as you type, before you save. |

The bell shows the last 50 changes made in the manager, with who made them if you use Cloudflare login.

Changes reach visitors within a minute. You don't need to deploy again.

### Removing data

On the **Data** tab you can remove days of history for one site or all of them, along with their incidents. Those days stay on the status page as empty outlines marked "data removed" and stop counting toward uptime. A status page is only useful if people can trust it, so there's no setting to hide that mark.

## What visitors see

- The page updates itself every 30 seconds, without reloading.
- Pointing at a day, or tapping it on a phone, shows the date, the uptime and what went wrong. Selecting it opens a page for that day, which you can link to.
- Times appear in the visitor's own time zone. Pointing at one shows it in yours.
- The browser tab's icon turns amber or red during an outage. If you've added a logo, it gets a red dot instead.

## Themes

Pick one on the **Look** tab. All of them fill the screen, work on phones, give each site more room when you have only a few, and share the same variables and branding. All but `panels` and `board`, which are always dark, follow the visitor's light or dark setting.

| Theme | Best for |
| --- | --- |
| `standard` | Most pages. A clear summary, then a list with daily history. |
| `split` | Making a statement. The status fills one side of the screen. |
| `banner` | Customer-facing pages. The status comes first, in a full-width band. |
| `compact` | Long lists. One line per site. |
| `panels` | Dashboards. Dark, with a panel per site. |
| `board` | A TV or wall display. Tiles fill the screen, and incidents are left out. |
| `journal` | Pages where incident updates matter most. |

| | |
| --- | --- |
| ![Standard](docs/themes/standard.png) | ![Split](docs/themes/split.png) |
| ![Banner](docs/themes/banner.png) | ![Compact](docs/themes/compact.png) |
| ![Panels](docs/themes/panels.png) | ![Board](docs/themes/board.png) |
| ![Journal](docs/themes/journal.png) | |

## Branding and custom CSS

On the **Look** tab you can set your name, logo, brand color, website link and footer text, and hide the "Powered by Uplight" and Manage links.

Your logo is also the icon in the browser tab and in the manager. Without one, the Uplight icon is used, and its beam turns green, amber or red to match your status.

Custom CSS runs after the theme. These variables work in every theme, and the Look tab lists the current theme's value for each:

| Variable | What it sets |
| --- | --- |
| `--bg` | Page background |
| `--card` | Background of cards, tables and tiles |
| `--ink` | Main text |
| `--soft` | Secondary text |
| `--line` | Borders and dividers |
| `--accent` | Buttons and link underlines (the brand color sets this) |
| `--on-accent` | Text on buttons |
| `--up` | Up |
| `--partial` | Partly down, or a day with some downtime |
| `--down` | Down |
| `--none` | Days with no data |
| `--on-status` | Text on a status-colored background |
| `--font` | Text font |
| `--heading-font` | Heading font |
| `--radius` | Corner rounding |
| `--width` | Maximum content width |
| `--bar-height` | Height of the daily history bars |

For a color, `light-dark(a, b)` sets one value for light mode and one for dark:

```css
:root {
  --bg: light-dark(#fffdf7, #14110a);
  --radius: 0;
  --bar-height: 48px;
}
.headline { text-transform: uppercase; }
```

## Request form

The **Submit a request** button opens a form where visitors can report a problem. Every request is saved on the **Requests** tab. To send them somewhere as well, open **Settings** there. You can also turn the form off.

**By email.** This uses Cloudflare's email service, which is free for sending to your own verified addresses.

1. In the Cloudflare dashboard, set up email for a domain you own.
2. Add your address as a destination address, and confirm it from the email you receive.
3. In **Settings**, enter that address under **To**, and an address on your domain under **From**.
4. Select **Save and send a test**.

**By webhook.** Paste an address from Discord, Slack, Zapier, Make, n8n or your own Worker. Each request arrives as JSON:

```json
{
  "text": "A readable summary, for Slack",
  "content": "The same summary, for Discord",
  "request": { "id": 1, "about": "API", "email": "visitor@example.com", "message": "...", "sentAt": "2026-12-26T08:39:00.000Z" }
}
```

Requests arrive in the **Inbox**, and you can move them to **Archive** or **Done**. Each area can delete its requests after 30, 60 or 90 days, or never. At first, Done deletes after 30 days and the others never do. Change this under **Settings**.

Spam is limited by a hidden field that only bots fill in, a minimum time to complete the form, five requests per visitor every 15 minutes, and 200 a day in total.

## Maintenance banner on your own websites

Add one line to a website's HTML, and a yellow banner appears at the top of it for maintenance that includes that site:

```html
<script src="https://status.example.com/banner.js" data-sites="website" defer></script>
```

- `data-sites` is the site's id, or several separated by commas. The banner never shows for maintenance on other sites. The **Maintenance** tab writes the line for you.
- You choose how early the banner appears when you schedule the maintenance: when it starts, or 1 day to 1 month before. It goes away when the maintenance ends.
- Times are in the visitor's time zone. Visitors can close the banner, and it comes back when the maintenance starts or its times change.
- To change its colors, set `--uplight-banner` and `--uplight-banner-text` in the website's CSS.
- If the website has a Content Security Policy, allow your status page's address in `script-src` and `connect-src`.

For anything else, `/status.json` has the current status and maintenance, and any website or app can read it.

Each visitor to those websites makes a request to your Worker, which counts toward the free plan's 100,000 a day.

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

## Make a theme

Copy a file in `themes/`, change it, add it to `themes/index.js`, and deploy. It then appears on the **Look** tab. Themes are plain HTML and CSS with a few kinds of tag:

```html
{{title}}                      a value, always escaped
{{#sites}} ... {{/sites}}      repeat for each item, or show if a value is set
{{^incidents}} ... {{/incidents}}   show if empty
{{>footer}}                    a shared piece
```

Shared pieces: `brand`, `maintenance`, `incidents` and `footer` for the page, and `siteName`, `state`, `chart` and `days` inside `sites`. `checked` shows when the last check ran, in the visitor's time zone. Use `footer` to keep the request button and links.

Put every variable from [the list above](#branding-and-custom-css) in a `<style id="variables">` block, so that branding and custom CSS work in your theme too. `npm test` checks this for you.

**Page:** `title`, `description`, `headline`, `updated`, `historyDays`, `size` (`one`, `few` or `many` sites), `status` (`up`, `partial`, `down`, `maintenance`, `pending` or `delayed`), and `isUp`, `isPartial`, `isDown`, `isMaintenance`, `isPending`, `isDelayed`

**Each of `sites`:** `id`, `name`, `link`, `statusText`, `uptime`, `summary` (such as `99.9% uptime over 90 days`), `period` (such as `90 days`), `response`, `days`, `status` (`up`, `down`, `maintenance` or `pending`), and `isUp`, `isDown`, `isMaintenance`, `isPending`

**Each of a site's `days`:** `date`, `label`, `ok` (percent up, for drawing the bar), `status` (`up`, `partial`, `down`, `removed` or `none`). A day is `down` at 5% downtime or more.

**Each of `incidents`:** `site`, `reason`, `when`, `started`, `ended`, `duration`, `ongoing`, and `updates`, each with `time` and `message`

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
| The deploy fails with a message starting `uplight.config.js:` | The rest of the message says which setting to fix. |
| `/manage` says to set up sign-in first | Follow [Set up sign-in](#set-up-sign-in). |
| `/manage` says "Sign-in blocked" | `ACCESS_AUD` is set, but Access isn't protecting the address you opened, or the tag is from another application. Compare both with the application in Zero Trust. |
| A request says "Not forwarded" | The reason is shown beside it. For email, check that the To address is verified and the From domain is set up in Cloudflare. |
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
- **No alerts yet.** Uplight shows outages but doesn't message you about them.

## License

Uplight is open source under the [GNU Affero General Public License, version 3](LICENSE).

- **You can** use it, change it and share it for free.
- **If you change it and other people use your version,** even only over the internet, you have to offer them the source code of that version under the same license.
- **If those terms don't work for your company,** [ask about a separate license](https://github.com/TheDrDano/uplight-open-status/issues).

This is a summary. The license itself is what counts.

The Uplight name and icon aren't included. See [BRAND.md](BRAND.md). The fonts are Hanken Grotesk and Newsreader, under the [SIL Open Font License](src/fonts/OFL.txt).
