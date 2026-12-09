# ciphercamp.com

The public landing page for CipherCamp: hands-on IT labs where learners fix real systems that were broken on purpose.

It is a plain static site: HTML, CSS and vanilla JavaScript. There is no framework, no build step and no npm packages at runtime. GitHub Pages serves it from the `main` branch, root folder.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The whole landing page, with its content in section order |
| `styles.css` | All styles. Colour tokens are at the top, with light and dark themes |
| `main.js` | Waitlist form config (top), the mini-lab engine `createLab()`, then all interactive parts |
| `404.html` | "Page not found" page, which GitHub Pages serves automatically |
| `assets/favicon.svg` | Browser tab icon |
| `assets/logo.svg` | Logo with the wordmark, for press and partners |
| `assets/og-image.png` | 1200×630 preview image for link shares (WhatsApp, LinkedIn, X) |
| `assets/fonts/` | Inter and Space Grotesk (Google Fonts, latin subset, SIL Open Font License), served from this site |
| `CNAME` | Custom domain for GitHub Pages. It must contain exactly `ciphercamp.com` |
| `robots.txt`, `sitemap.xml` | For search engines |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are, with no Jekyll processing |

## Edit the site

1. Open `index.html` in any editor. Each section is a `<section>` with an `id` (`labs`, `how`, `paths`, `about`, `waitlist`).
2. Change the text and save.
3. Preview it locally (see below), then commit and push. GitHub Pages redeploys in about a minute.

Common edits:

- **Add the second co-founder.** In `index.html`, find `CO-FOUNDER CARD`, fill in the initials, name and one line, and remove the `<!--` and `-->` around it.
- **Colours.** Change the variables at the top of `styles.css` (`--cobalt`, `--amber`, …). The dark theme sets its own values in two places, so keep both in sync.
- **Loop step examples.** The text shown when someone clicks Learn, Guided lab, Fix-it tickets or On-call shift is in the `steps` list in `main.js`. The four little screens (quiz, checklist, ticket queue, pager) are in the `#loop-panel` part of `index.html`.
- **Role picker.** The roles, their modules, example tickets and skills are in the `ROLES` array in `main.js`. Each role has a shareable link: `ciphercamp.com/#role-devops`, `#role-security`, `#role-cloud`, `#role-linux`, `#role-network`, `#role-helpdesk`. To add a role, add an entry to `ROLES` and a matching `<button role="tab" id="role-…">` in `index.html`.
- **Office network.** The devices and the lab each one shows are in `DEVICES` in `main.js`. The map itself is the `<svg id="office">` in `index.html`.
- **Comparison table.** The "them" column text for each toggle is in `DATA` in `main.js`. The CipherCamp column is in `index.html`.
- **Tools marquee.** It's a plain `<ul>` in the `#tools` section. The script duplicates it for the scrolling loop.

## The hero mini-lab

The hero terminal is a simulation that runs entirely in the browser. Nothing is sent anywhere, and output is only ever written with `textContent`. The ticket is "Our website is down after the reboot": nginx won't start because line 12 of `/etc/nginx/sites-enabled/ciphercamp` says `servr_name`.

- The engine is `createLab()` at the top of `main.js`. It's plain logic with no page code, so it can be tested on its own in Node.
- It knows these commands: `help`, `systemctl status|start|restart|reload|stop nginx` (or `service nginx …`), `journalctl -u nginx`, `nginx -t`, `cat`, `sed -i 's/old/new/' FILE`, `nano`/`vi` (opens a one-line editor for line 12), `curl localhost`, `check`, `ls`, `cd`, `pwd`, `history`, `clear` and `reset`. `sudo` is accepted and ignored.
- `check` passes only when the config is valid, line 12 sets `server_name` for ciphercamp.com, and nginx has been restarted or reloaded since the fix. Otherwise it says what's still wrong.
- Reset (button or `reset`) always returns to the start, so the demo can't get stuck.
- If you change the engine, run your own command sequences through it before publishing: the happy path, a wrong order, typos and `check` too early.

All the animations (rotating word, office network, loop screens, marquee) start only when they scroll into view. They stay still for visitors who have "reduce motion" turned on. The network and the marquee have Pause buttons, and the marquee also pauses on hover.
- **Update `sitemap.xml`.** Change `<lastmod>` when you make a big content change.

## Connect the waitlist to a Google Form

The form posts directly to Google Forms, so no server is needed.

1. Create a Google Form with three questions:
   - **Email**: short answer
   - **I am**: multiple choice with *exactly* these options: `A student`, `Working in IT`, `Switching careers`, `From a college or placement cell`
   - **The path I want after the foundation**: multiple choice with *exactly* `DevOps`, `Cybersecurity`, `AI`, `Cloud`, `Not sure yet`
   
   Turn off "Collect email addresses" and "Limit to 1 response". Those settings require a Google sign-in, which breaks posting from the site.
2. In the form editor, open ⋮ → **Get pre-filled link**, type a placeholder answer in each field, and click **Get link**. It looks like this:
   `https://docs.google.com/forms/d/e/1FAIpQL.../viewform?usp=pp_url&entry.111=a@b.co&entry.222=A+student&entry.333=DevOps`
3. Fill in the `FORM` object at the top of `main.js`:
   ```js
   const FORM = {
     action: "https://docs.google.com/forms/d/e/1FAIpQL.../formResponse", // viewform → formResponse
     email: "entry.111",
     role: "entry.222",
     path: "entry.333"
   };
   ```
4. Test it: submit the form on the live site and check the **Responses** tab in Google Forms.

While `action` is empty, the form shows "Signups open in a few days…" and sends nothing.

Google Forms doesn't allow reading its response from another site (the request uses `no-cors`). So the success message means "sent", not "confirmed". Check the Responses tab after any change.

A hidden "honeypot" field catches basic spam bots. If it has a value, the form pretends to succeed and sends nothing.

## Preview locally

```sh
python -m http.server 8000      # on macOS or Linux: python3 -m http.server 8000
```

Open http://localhost:8000. To see the 404 page, open http://localhost:8000/404.html. The local server doesn't route missing pages to it, but GitHub Pages does.

Optional checks (they need Node.js):

```sh
npx html-validate index.html 404.html
npx lighthouse http://localhost:8000 --view
```

Python's test server doesn't compress files, so a local mobile Lighthouse score comes out a few points lower than the live site. GitHub Pages gzips everything.

## Fonts

Inter (body) and Space Grotesk (headings) are the Google Fonts files themselves. They are stored in `assets/fonts/` so the page makes no third-party requests, which also helps speed: mobile Lighthouse scored 100 this way and 92–94 when loading from fonts.googleapis.com. Each font is one variable file that covers all the weights used. Metric-matched fallbacks in `styles.css` stop the text from jumping while the fonts load.

## Deploy (GitHub Pages)

Do this once, in the repo `ciphercamp/website`:

1. **Settings → Pages → Build and deployment → Source: Deploy from a branch.**
2. Set the branch to `main` and the folder to `/ (root)`, then **Save**.
3. Under **Custom domain**, enter `ciphercamp.com` and **Save**. The `CNAME` file keeps this setting across deploys.
4. Once the DNS check passes, tick **Enforce HTTPS**. The certificate can take up to an hour to appear.

After that, every push to `main` deploys automatically.

DNS for the domain is managed separately. Don't change the domain's nameservers or its mail records (MX, SPF, DKIM, DMARC) for the website. GitHub Pages only needs the apex `A`/`AAAA` records (and optionally a `www` CNAME) pointing to GitHub, as described in GitHub's "Managing a custom domain for your GitHub Pages site".

## Privacy

There is no analytics, tracking or cookies, and the page makes no third-party requests. Even the fonts are served from this site. The theme toggle saves the visitor's light or dark choice in `localStorage` on their own device.
