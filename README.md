<img src="docs/icon.svg" width="72" height="72" alt="Uplight icon">

# Uplight

An open source status page for your websites and services. Uplight checks each site every minute, keeps 90 days of uptime history, records incidents, and publishes it all on a page you can make your own.

It runs as a single Cloudflare Worker with a D1 database and fits in Cloudflare's free plan. Because it doesn't run on your own server, the page stays up when your server goes down.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Chupp-Development-Works/uplight-open-status)

![The Look tab, with the live view beside it](docs/manage.png)

## Contents

- [What it does](#what-it-does)
- [Install](#install)
- [First steps](#first-steps)
- [Set up sign-in](#set-up-sign-in)
- [Manage your page](#manage-your-page)
- [What visitors see](#what-visitors-see)
- [Themes](#themes)
- [Branding and custom CSS](#branding-and-custom-css)
- [Alerts](#alerts)
- [Request form and email](#request-form)
- [Maintenance banner on your own websites](#maintenance-banner-on-your-own-websites)
- [Set it up from a file instead](#set-it-up-from-a-file-instead)
- [Make a theme](#make-a-theme)
- [Use your own domain](#use-your-own-domain)
- [Update Uplight](#update-uplight)
- [Troubleshooting](#troubleshooting)
- [Work on it locally](#work-on-it-locally)
- [Limits](#limits)
- [License](#license)

## What it does

- Checks up to 40 sites every minute, and marks one down after two failed checks in a row
- Opens an incident when a site goes down and closes it when the site recovers
- Shows current status, a response time chart for the last hour, 90 days of history and uptime
- Gives you a private manager at `/manage` with a live view of the page as you edit
- Includes seven themes, your own branding, a logo for each site, and custom CSS
- Shows a maintenance banner on your other websites, only on the ones affected
- Sends you an alert on Discord, by email or through a webhook when a site goes down, and another when it's back
- Takes requests from visitors, with spam protection, and forwards them by email or webhook

## Install

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up).

### One click

1. Select the **Deploy to Cloudflare** button at the top of this page.
2. Connect your GitHub or GitLab account. Cloudflare puts your own copy of Uplight there.
3. Enter a password of at least 12 characters for `ADMIN_PASSWORD`. Keep the other defaults.
4. Select the deploy button and wait for the build to finish.
5. Open the `workers.dev` address you're given, add `/manage`, and sign in with that password.

Then follow the [first steps](#first-steps).

### From a fork

1. Fork this repository.
2. In the Cloudflare dashboard, open **Workers & Pages** and select **Create application**.
3. Choose **GitHub**, then your fork. Create a Worker, not a Pages project. Pages can't run scheduled checks.
4. Leave the build command empty and keep the deploy command as `npx wrangler deploy`.
5. Deploy, [set up sign-in](#set-up-sign-in), then follow the [first steps](#first-steps).

Every push to your main branch then deploys automatically.

### From a terminal

You need Node.js 22 or newer.

```sh
git clone https://github.com/Chupp-Development-Works/uplight-open-status
cd uplight-open-status
npm install
npx wrangler login
npm run deploy
npx wrangler secret put ADMIN_PASSWORD
```

### First steps

Everything here is done at `/manage`, with no code.

1. **Add your sites.** On the **Sites** tab, select **Add a site**. Enter a name and an address, and use **Test now** to check that it answers. The first results can take a few minutes to appear.
2. **Make it yours.** On the **Look** tab, set your name, logo and time zone, and pick a theme.
3. **Use your own address.** [Add a domain](#use-your-own-domain), such as `status.example.com`.
4. **Get alerts.** On the **Alerts** tab, [add a Discord webhook or your email](#alerts).
5. **Hear from visitors.** [Send requests to your inbox](#send-requests-by-email), or turn the form off.
6. **Announce planned work.** Schedule it on the **Maintenance** tab, and [show a banner](#maintenance-banner-on-your-own-websites) on the websites it affects.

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

The application should list only that one address. If it also lists the Worker itself or your hostname without a path, remove those entries.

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
| Alerts | Choose where you're told about outages, and see what was sent. |
| Requests | An inbox for what visitors send, with search and filters. Choose where it's forwarded. |
| Data | See what's stored, download all of it, or remove some of it. |
| Look | Change the theme, branding, time zone and CSS. The live view updates as you type, before you save. |

The manager keeps itself current. It checks for news every 5 seconds while its tab is in view, and never touches a form you're filling in.

The bell shows the last 50 changes made in the manager, with who made them if you use Cloudflare login.

Changes reach visitors within a minute. You don't need to deploy again.

### Folders

To group sites, give them the same **Folder** name when you edit them. Each folder shows one status for everything inside it, such as "1 of 3 down". Visitors can close a folder, and it stays closed for them.

On the **Sites** tab, drag sites and folders into the order you want. Drag a site into another folder to move it there, or to the top to take it out. On a phone, drag by the dots. On a keyboard, focus the dots and use the arrow keys. You can also rename a folder, or take all its sites out. Sites without a folder come first.

### Removing data

On the **Data** tab you can remove days of history for one site or all of them, along with their incidents. Those days stay on the status page as empty outlines marked "data removed" and stop counting toward uptime. A status page is only useful if people can trust it, so there's no setting to hide that mark.

## What visitors see

- The page updates itself every 30 seconds, without reloading.
- Pointing at a day, or tapping it on a phone, shows the date, the uptime and what went wrong. Selecting it opens a page for that day, such as `/day/2026-12-26`. Selecting a service there shows only that one, at `/day/2026-12-26/website`. You can link to either.
- Links that leave the status page, such as a service's own website, have a small arrow beside them.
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

On the **Look** tab you can set your name, logo, brand color, website link and footer text, and hide the Manage link. The "Powered by Uplight" link always shows. It's also how visitors find the source code.

Your logo is also the icon in the browser tab and in the manager. Without one, the Uplight icon is used, and its beam turns green, amber or red to match your status.

Each site can have its own logo and a short description too. Add them where you edit the site, on the **Sites** tab. They show next to its name in every theme, and the logo also appears with its incidents.

Visitors can pick another theme, or light or dark, under **Settings** in the footer. It only changes what they see, and their browser remembers it in a cookie. Your brand color and custom CSS apply to whichever theme they pick. To turn this off, untick **Let visitors pick another theme for themselves** on the **Look** tab.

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

## Alerts

Uplight can message you when a site goes down, and again when it's back. Set it up on the **Alerts** tab, with a webhook, email or both, then select **Save and send a test**.

**Discord.** In your server, open the channel's settings, then **Integrations**, then **Webhooks**. Create a webhook, copy its address, and paste it into Uplight.

**Email.** This needs Cloudflare email on your own domain. Follow [Send requests by email](#send-requests-by-email), then enter the same two addresses on the **Alerts** tab.

**Slack, Zapier, Make, n8n or your own Worker.** Paste the webhook address. Alerts arrive as JSON:

```json
{
  "text": "A readable summary, for Slack",
  "content": "The headline, for Discord",
  "alert": { "headline": "API is down", "down": true, "sites": [{ "name": "API", "status": "down", "detail": "Server error (HTTP 500). Down since Dec 26, 03:12 CST." }] }
}
```

- An alert goes out after two failed checks in a row, so a single blip doesn't wake you. That's within about two minutes of the outage starting.
- If several sites go down together, you get one message about all of them.
- Sites in maintenance aren't checked, so they don't send alerts.
- If an alert can't be sent, Uplight tries again every minute until the outage ends, and for an hour after. The **Alerts** tab shows what was sent and any problem.

## Request form

The **Submit a request** button opens a form where visitors can report a problem. Every request is saved on the **Requests** tab. To get them somewhere else as well, set up email or a webhook. You can turn the form off under **Settings** there.

### Send requests by email

Uplight sends through your own Cloudflare account, to your own inbox. Nothing passes through anyone else's server, and there's no email password or API key to add. Sending to addresses you've verified is free on every Cloudflare plan.

You need a domain on your Cloudflare account. A `workers.dev` address can't send email.

> [!WARNING]
> **Does this domain already receive email,** for example through Google Workspace, Microsoft 365 or your web host? Don't turn on Email Routing for it. Email Routing takes over the domain's incoming mail, and your current mailboxes would stop receiving. Use another domain, look into [a subdomain](https://developers.cloudflare.com/email-service/configuration/subdomains/), or [use a webhook](#send-requests-to-an-automation).

1. In the Cloudflare dashboard, go to **Compute**, **Email Service**, then **Email Routing**. Select **Onboard Domain** and choose your domain. Cloudflare adds the DNS records for you.
2. Still under Email Routing, add the address where you read your mail as a **destination address**. Cloudflare emails you a link. Open it to verify the address.
3. In Uplight, go to `/manage`, open **Requests**, then **Settings**, and fill in both fields:

   | Field | What to enter | Example |
   | --- | --- | --- |
   | **To** | The address you just verified | `you@gmail.com` |
   | **From** | Any address on the domain from step 1. It doesn't need a mailbox. | `status@example.com` |

4. Select **Save and send a test**, then check your inbox and your spam folder.

The email comes from Uplight, with its own design in light and dark, and the name of your status page in the subject. If a visitor leaves their email, replying to the message goes straight to them. Requests are always saved in the manager first, so one that fails to send isn't lost. It's marked "Not forwarded", with the reason.

### Send requests to an automation

Paste a webhook address from Discord, Slack, Zapier, Make, n8n or your own Worker under **Settings**. You can use this together with email or instead of it. Each request arrives as JSON:

```json
{
  "text": "A readable summary, for Slack",
  "content": "The same summary, for Discord",
  "request": { "id": "7K4M2QXD", "about": "API", "email": "visitor@example.com", "message": "...", "sentAt": "2026-12-26T08:39:00.000Z" }
}
```

Treat the webhook address like a password. Anyone who has it can post to it.

### Where requests go

The **Requests** tab works like a mail inbox. Unread requests are bold, and the number beside the tab counts them. Search by words, email address or request code, or show only one service or only unread ones. Select a request to read all of it, reply, or move it.

Every request has its own code, such as `7K4M2QXD`. The visitor sees it after sending, and it's in the email you get, so you can both refer to the same one.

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
| `about` | No | A short line under the name. |
| `folder` | No | Groups this site with others that have the same folder name. |
| `method` | No | `GET`, `HEAD` or `POST`. The default is `GET`. |
| `expect` | No | Status codes that count as up. The default is anything from 200 to 399. |

Logos are added at `/manage`, not in this file.

Redirects aren't followed, so a redirect counts as up. To check the page behind a redirect, use its final address.

## Make a theme

Copy a file in `themes/`, change it, add it to `themes/index.js`, and deploy. It then appears on the **Look** tab. Themes are plain HTML and CSS with a few kinds of tag:

```html
{{title}}                      a value, always escaped
{{#sites}} ... {{/sites}}      repeat for each item, or show if a value is set
{{^incidents}} ... {{/incidents}}   show if empty
{{>footer}}                    a shared piece
```

To show folders, put `{{#folders}}{{>folderStart}}` before `{{#sites}}`, and `{{>folderEnd}}{{/folders}}` after `{{/sites}}`. A theme without them shows one plain list.

Shared pieces: `brand`, `maintenance`, `incidents` and `footer` for the page, and `siteName` (with the site's logo and description), `state`, `chart` and `days` inside `sites`. `checked` shows when the last check ran, in the visitor's time zone. Use `footer` to keep the request button and links.

Put every variable from [the list above](#branding-and-custom-css) in a `<style id="variables">` block, so that branding and custom CSS work in your theme too. `npm test` checks this for you.

**Page:** `title`, `description`, `headline`, `updated`, `historyDays`, `size` (`one`, `few` or `many` sites), `status` (`up`, `partial`, `down`, `maintenance`, `pending` or `delayed`), and `isUp`, `isPartial`, `isDown`, `isMaintenance`, `isPending`, `isDelayed`

**Each of `sites`:** `id`, `name`, `link`, `about`, `siteLogo` (its address, if there is one), `statusText`, `uptime`, `summary` (such as `99.9% uptime over 90 days`), `period` (such as `90 days`), `response`, `days`, `status` (`up`, `down`, `maintenance` or `pending`), and `isUp`, `isDown`, `isMaintenance`, `isPending`

**Each of a site's `days`:** `date`, `label`, `ok` (percent up, for drawing the bar), `status` (`up`, `partial`, `down`, `removed` or `none`). A day is `down` at 5% downtime or more.

**Each of `incidents`:** `site`, `reason`, `when`, `started`, `ended`, `duration`, `ongoing`, and `updates`, each with `time` and `message`

**Each of `maintenance`:** `title`, `details`, `starts`, `ends`, `affects`, `active`

Themes can run scripts, so read one before you install it.

## Use your own domain

The domain must be on your Cloudflare account. Open the Worker in the dashboard, go to its domain settings, and add a custom domain such as `status.example.com`.

If you use Cloudflare login, protect `/manage` on the new address too.

## Update Uplight

Copies don't update themselves. When there's a newer version, the manager shows an **Update** notice in its menu, with the steps. To check, it reads the version number from this repository on GitHub. It sends nothing about you or your sites.

Your settings and history are in the database, so an update doesn't touch them. New tables and columns are added for you.

- **From a fork:** open your copy on GitHub, select **Sync fork**, then **Update branch**. Cloudflare then deploys it.
- **From the one-click button or a terminal:** your copy isn't a fork, so it has no **Sync fork** button. In a copy of your repository, run the commands below. The first is only needed once.

```sh
git remote add uplight https://github.com/Chupp-Development-Works/uplight-open-status
git fetch uplight
git merge uplight/main --allow-unrelated-histories
git push
```

If you installed from a terminal without Cloudflare's builds, finish with `npm run deploy`. If Git reports a conflict in `wrangler.jsonc`, keep your own Worker name and database id.

To hear about changes by email, select **Watch** at the top of this page on GitHub.

To keep a copy of your data first, use **Download everything** on the **Data** tab.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| The page never leaves "Waiting for the first check" | Give a new deploy a few minutes. Then open the Worker in the dashboard, confirm it has a cron trigger, and check its logs. |
| "Checks are delayed" | No check has finished in the last five minutes. Check the Worker's logs. |
| The build fails with a permissions error for D1 | Give the build's API token D1 edit access, or deploy once from a terminal. |
| The deploy fails with a message starting `uplight.config.js:` | The rest of the message says which setting to fix. |
| `/manage` says to set up sign-in first | Follow [Set up sign-in](#set-up-sign-in). |
| `/manage` says "Sign-in blocked" | `ACCESS_AUD` is set, but Access isn't protecting the address you opened, or the tag is from another application. Compare both with the application in Zero Trust. |
| A request says "Not forwarded" | The reason is shown beside it. For email, check that the To address is verified, and that the From address is on a domain with Cloudflare email turned on. See [Send requests by email](#send-requests-by-email). |
| The test email says it was sent but never arrives | Check your spam folder, then the activity log under Email Routing in the Cloudflare dashboard. |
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
- **An open manager tab uses requests.** It asks for news every 5 seconds while it's in view, about 17,000 requests over a full day out of the free plan's 100,000. Background tabs use none.
- **Alerts go to you, not to visitors.** There are no subscriptions yet.

## License

Uplight is open source under the [GNU Affero General Public License, version 3](LICENSE).

- **You can** use it, change it and share it for free.
- **If you change it and other people use your version,** even only over the internet, you have to offer them the source code of that version under the same license.
- **If those terms don't work for your company,** [ask about a separate license](https://github.com/Chupp-Development-Works/uplight-open-status/issues).

This is a summary. The license itself is what counts.

The Uplight name and icon aren't included. See [BRAND.md](BRAND.md). The fonts are Hanken Grotesk and Newsreader, under the [SIL Open Font License](src/fonts/OFL.txt).
