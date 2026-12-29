<img src="docs/icon.svg" width="72" height="72" alt="Uplight icon">

# Uplight

An open source status page for your websites and services. Uplight checks each site every minute, keeps 90 days of uptime history, records incidents, and publishes it all on a page you can make your own.

It runs as a single Cloudflare Worker with a D1 database and fits in Cloudflare's free plan. Because it doesn't run on your own server, the page stays up when your server goes down.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Chupp-Development-Works/uplight-open-status)

![Demo: the status page, switching themes, dragging a site into a folder, and posting an incident that visitors see](docs/demo.gif)

## Contents

- [What it does](#what-it-does)
- [Install](#install): [which way to choose](#which-way-to-choose), [first steps](#first-steps)
- [Set up sign-in](#set-up-sign-in)
- [Manage your page](#manage-your-page): [sites](#sites), [home servers and backups](#home-servers-containers-and-backups), [incidents](#incidents), [folders](#folders), [removing data](#removing-data)
- [What visitors see](#what-visitors-see)
- [Themes](#themes)
- [Branding and custom CSS](#branding-and-custom-css)
- [Alerts](#alerts)
- [Request form](#request-form): [email](#send-requests-by-email), [automations](#send-requests-to-an-automation)
- [Maintenance banner on your own websites](#maintenance-banner-on-your-own-websites)
- [Badges](#badges)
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
- Watches home servers, containers and backups too, without opening a port: they ping Uplight, and silence means down
- Can look for words on the page, to catch one that loads but is broken
- Shows a site in amber when it's slower than the limit you set
- Opens an incident when a site goes down and closes it when the site recovers. You can also post your own.
- Shows current status, a response time chart for the last hour, 90 days of history and uptime
- Groups services into folders, each with its own combined status and history
- Gives you a private manager at `/manage`, with drag and drop, and a live view of the page as you edit
- Includes seven themes, your own branding, a logo for each site, and custom CSS
- Lets visitors pick their own theme, and light or dark
- Shows a maintenance banner on your other websites, only on the ones affected
- Sends you an alert on Discord, by email or through a webhook when a site goes down, and another when it's back
- Makes live status badges for a GitHub readme or a website
- Takes requests from visitors, with spam protection, and forwards them by email or webhook
- Tells you when there's a newer version

## Install

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up). You don't need access to this repository, because you run your own copy.

### Which way to choose

| | Best for | How you update later |
| --- | --- | --- |
| [From a fork](#from-a-fork) | Most people | Press **Sync fork** on GitHub |
| [One click](#one-click) | Trying it out quickly | Run a few commands |
| [From a terminal](#from-a-terminal) | Working on the code | Run a few commands |

### One click

1. Select the **Deploy to Cloudflare** button at the top of this page.
2. Connect your GitHub or GitLab account. Cloudflare puts your own copy of Uplight there.
3. Enter a password of at least 12 characters for `ADMIN_PASSWORD`. Keep the other defaults.
4. Start the deploy and wait for the build to finish.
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

1. **Add your sites.** On the **Sites** tab, select **Add a site**. Enter a name and an address, and use **Test now** to check that it answers. The first results can take a few minutes to appear. If you have several, [put them in folders](#folders).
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

Open `/manage` on your status page's address and sign in.

![The Sites tab, with a site being dragged into a folder](docs/manage.png)

**Live view** slides out from the side and shows the real page, in desktop or phone size.

| Tab | What you can do |
| --- | --- |
| Sites | Add, edit and remove sites, and drag them into folders or a new order. |
| Incidents | Post your own incident, add updates for visitors, correct the details, or remove a false alarm. |
| Maintenance | Announce planned work. The sites you pick aren't checked during that time, so it doesn't count as downtime. |
| Alerts | Choose where you're told about outages, and see what was sent. |
| Requests | An inbox for what visitors send, with search and filters. Choose where it's forwarded. |
| Data | See what's stored, download all of it, or remove some of it. |
| Look | Change the theme, branding, time zone and CSS. The live view updates as you type, before you save. |

The manager keeps itself current. It checks for news every 5 seconds while its tab is in view, and never touches a form you're filling in.

Select your account at the bottom of the side panel for the rest:

- **Open status page** shows what visitors see.
- **Activity** lists the last 50 changes made in the manager, with who made them if you use Cloudflare login.
- **Sign-in settings** shows how people sign in, and where to change it.
- **Check for updates** compares your version with the newest one.
- **Sign out.**

Changes reach visitors within a minute. You don't need to deploy again.

### Sites

Select **Add a site**, or **Edit** on one you have.

| Field | What it does |
| --- | --- |
| Name | What visitors see. |
| Description | A short line under the name. Optional. |
| Logo | Shown next to the name, and with its incidents. Optional. |
| Public link | Turns the name into a link. Optional. |
| How to tell if it's up | Uplight opens its address, or [it pings Uplight](#home-servers-containers-and-backups). |
| Address to check | The address Uplight tests every minute. Visitors don't see it. |
| Words that must be on the page | The site counts as down if they're missing, even if the page loads. Optional. |
| Warn when it takes longer than | A number of seconds, such as `2`. Three slow answers in a row show the site as **Slow**, in amber. It still counts as up, and no alert is sent. Optional. |

**Test now** checks the address without saving anything.

For the words, capital letters have to match, and only the first 256 KB of the page is read. Pick words that are in the page's HTML. Text that scripts add after the page loads can't be seen.

To change the order, drag a site by its dots, or grab it anywhere with a mouse. On a phone, use the dots. On a keyboard, focus the dots and use the arrow keys. Escape cancels a drag. The new order saves when you let go.

### Home servers, containers and backups

Uplight can't reach a machine on your home network. Instead, the machine pings Uplight, and Uplight shows it as down when the pings stop. You don't open any ports.

1. On the **Sites** tab, select **Add a site** and enter a name, such as "Proxmox".
2. Choose **It pings Uplight**, pick how often, and save.
3. Copy the line you're given. On the machine, run `crontab -e` and paste it at the end:

   ```
   * * * * * curl -fsS -m 10 --retry 3 -o /dev/null https://status.example.com/beat/YOUR-KEY
   ```

It shows as "Checking" until the first ping arrives. After that, it goes down when a ping is over a minute late, two checks in a row. For one that pings every minute, that's about three minutes after the last ping.

- **Proxmox and containers.** Add the line on the host, and a separate site and line in each container or VM you want to follow.
- **Backups and scheduled jobs.** Add the ping to the end of the job's own line, so it's only sent when the job worked. Set how often to match the job:

  ```
  0 3 * * * /root/backup.sh && curl -fsS -m 10 --retry 3 -o /dev/null https://status.example.com/beat/YOUR-KEY
  ```

- **Anything else.** Whatever can open a web address can ping: a Windows scheduled task, a router or a script.

Each one has its own address. Keep it private, because anyone who has it can make that machine look up. You can make a new address where you edit the site.

### Incidents

Uplight opens an incident when a site goes down and closes it when the site is back. For problems it can't see, post your own:

1. On the **Incidents** tab, select **Post an incident**.
2. Say what's wrong, such as "Logins are failing". Choose **Down** or **Slow**, and the sites it affects.
3. Post updates as you learn more. When it's over, select **Mark as resolved**.

The sites you picked show as down or slow until you resolve it, so don't forget. Uplight won't close it for you. It doesn't change the uptime figures, which only come from checks, and it doesn't send you an alert.

### Folders

1. On the **Sites** tab, select **New folder** and give it a name.
2. Drag sites into it. The folder lights up when a site is over it.

To take a site out, drag it to the top, above the folders. Drag a folder by its dots to move it with everything inside. **Delete folder** keeps its sites.

On the status page, each folder shows:

- One status for everything inside it, such as "1 of 3 down"
- One line of daily bars that adds up all of its services. Pointing at a day names the ones that had trouble.

Visitors can close a folder and still see its status and bars. It stays closed for them. Sites outside a folder come first, and empty folders are hidden.

### Removing data

On the **Data** tab you can remove days of history for one site or all of them, along with their incidents. Those days stay on the status page as empty outlines marked "data removed" and stop counting toward uptime. A status page is only useful if people can trust it, so there's no setting to hide that mark.

## What visitors see

![A status page with its services in folders](docs/status.png)

- The page updates itself every 30 seconds, without reloading.
- Pointing at a day, or tapping it on a phone, shows the date, the uptime and what went wrong. Selecting it opens a page for that day, such as `/day/2026-12-26`. Selecting a service there shows only that one, at `/day/2026-12-26/website`. You can link to either.
- **Settings**, at the bottom, lets them pick another theme, and light or dark. You can turn this off on the **Look** tab.
- Links that leave the status page, such as a service's own website, have a small arrow beside them.
- Times appear in the visitor's own time zone. Pointing at one shows it in yours.
- The browser tab's icon turns amber or red when something is slow or down. If you've added a logo, it gets a red dot instead.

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
| `--partial` | Slow, partly down, or a day with some downtime |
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

## Badges

A badge is a small live image, such as "API: up", for a GitHub readme or a website. Open a site on the **Sites** tab, select **Edit**, and copy the code under **Badge**. In Markdown it looks like this:

```md
[![API](https://status.example.com/badge/api.svg)](https://status.example.com/)
```

For the whole page, use `/badge.svg`. Badges are green when up, amber when slow or partly down, red when down, and gray during maintenance or when Uplight can't tell.

A badge can be a few minutes behind on GitHub, which keeps its own copy of images.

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
| `url` | Yes | Address to check. It isn't shown on the page. Add anything that pings Uplight at `/manage` instead. |
| `link` | No | Public link for the name. |
| `about` | No | A short line under the name. |
| `folder` | No | Groups this site with others that have the same folder name. |
| `method` | No | `GET`, `HEAD` or `POST`. The default is `GET`. |
| `contains` | No | Words that must be on the page. |
| `slowMs` | No | Milliseconds after which it counts as slow, from 100 to 8000. |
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

**Page:** `title`, `description`, `headline`, `updated`, `historyDays`, `size` (`one`, `few` or `many` sites), `status` (`up`, `slow`, `partial`, `down`, `maintenance`, `pending` or `delayed`), and `isUp`, `isSlow`, `isPartial`, `isDown`, `isMaintenance`, `isPending`, `isDelayed`

**Each of `sites`:** `id`, `name`, `link`, `about`, `siteLogo` (its address, if there is one), `statusText`, `uptime`, `summary` (such as `99.9% uptime over 90 days`), `period` (such as `90 days`), `response`, `days`, `status` (`up`, `slow`, `down`, `maintenance` or `pending`), and `isUp`, `isSlow`, `isDown`, `isMaintenance`, `isPending`

**Each of `folders`:** `folder` (its name, empty for sites outside a folder), `sites`, `folderStatus`, `folderText`, `uptime`, `period` and `days`

**Each of a site's or folder's `days`:** `date`, `label`, `ok` (percent up, for drawing the bar), `status` (`up`, `partial`, `down`, `removed` or `none`). A day is `down` at 5% downtime or more.

**Each of `incidents`:** `site` (or the title, for one you posted), `reason`, `impact` (`down` or `slow`), `took` (such as `Down for 5m so far`), `when`, `started`, `ended`, `duration`, `ongoing`, and `updates`, each with `time` and `message`

**Each of `maintenance`:** `title`, `details`, `starts`, `ends`, `affects`, `active`

Themes can run scripts, so read one before you install it.

## Use your own domain

The domain must be on your Cloudflare account. Open the Worker in the dashboard, go to its domain settings, and add a custom domain such as `status.example.com`.

If you use Cloudflare login, protect `/manage` on the new address too.

## Update Uplight

Copies don't update themselves. Select your account in the manager to see the version you have. When there's a newer one, a yellow **Update** button appears in the side panel, with the steps. To check at any time, select **Check for updates** there. Uplight reads the version number from this repository on GitHub. It sends nothing about you or your sites.

Your settings and history are in the database, so an update doesn't touch them. New tables and columns are added for you. To keep a copy first, use **Download everything** on the **Data** tab.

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
| Visitors have to sign in, or only the home page opens for them | The Access application covers more than the manager. Set its path to `manage`, and remove its other addresses. |
| Nothing deploys after moving or renaming the repository | In the Worker's settings, under **Build**, disconnect the old repository and connect the new one. |
| There's no **Sync fork** button | Your copy came from the one-click button. Follow the [other steps](#update-uplight). |
| A machine that pings stays on "Checking", or shows as down | Run the `curl` command by hand. It should finish without an error. Then check the page in a private window: if it asks you to sign in, the Access application is blocking the pings too. Set its path to `manage`. |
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
- **Public addresses only.** It can't reach sites on a private network. Have them [ping Uplight](#home-servers-containers-and-backups) instead.
- **Pings and badges use requests.** Something that pings every minute uses 1,440 of the free plan's 100,000 requests a day. A badge uses one each time it's loaded.
- **An open manager tab uses requests.** It asks for news every 5 seconds while it's in view, about 17,000 requests over a full day out of the free plan's 100,000. Background tabs use none.
- **Alerts go to you, not to visitors.** There are no subscriptions yet.

## License

Uplight is open source under the [GNU Affero General Public License, version 3](LICENSE).

- **You can** use it, change it and share it for free.
- **If you change it and other people use your version,** even only over the internet, you have to offer them the source code of that version under the same license.
- **If those terms don't work for your company,** [ask about a separate license](https://github.com/Chupp-Development-Works/uplight-open-status/issues).

This is a summary. The license itself is what counts.

The Uplight name and icon aren't included. See [BRAND.md](BRAND.md). The fonts are Hanken Grotesk and Newsreader, under the [SIL Open Font License](src/fonts/OFL.txt).
