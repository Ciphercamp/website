# ciphercamp.com

The public landing page for CipherCamp: IT operations training for India. Learners work a ticket queue, bring a broken office network back and survive on-call shifts, on real servers, networks and Windows domains that were broken on purpose.

It is a plain static site: HTML, CSS and vanilla JavaScript. There is no framework, no build step and no npm packages at runtime. GitHub Pages serves it from the `main` branch, root folder.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The whole landing page, with its content in section order |
| `styles.css` | All styles. Colour tokens are at the top, with light and dark themes |
| `main.js` | Waitlist form config (top), the mini-lab engine `createLab()`, then all interactive parts |
| `404.html` | "Page not found" page, which GitHub Pages serves automatically |
| `assets/favicon.svg` | Browser tab icon: the orange tent on a graphite square |
| `assets/logo.svg` | Logo with the lowercase wordmark (outlined, no font needed), for press and partners |
| `assets/og-image.png` | 1200×630 preview image for link shares (WhatsApp, LinkedIn, X) |
| `assets/fonts/` | Inter and Archivo (Google Fonts, latin subset, SIL Open Font License), served from this site |
| `CNAME` | Custom domain for GitHub Pages. It must contain exactly `ciphercamp.com` |
| `robots.txt`, `sitemap.xml` | For search engines |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are, with no Jekyll processing |

## Edit the site

1. Open `index.html` in any editor. Each section is a `<section>` with an `id`: `top` (hero with the office map), `take-a-ticket` (the practice ticket), `tickets`, `how`, `paths`, `roles`, `tools`, `compare`, `about`, `waitlist`.
2. Change the text and save.
3. Preview it locally (see below), then commit and push. GitHub Pages redeploys in about a minute.

Common edits:

- **Team cards.** The co-founder cards are in the `#about` section of `index.html` (`class="person"`). Copy one to add a person.
- **Colours and themes.** Light and dark themes. The default follows the system setting; the toggle saves a choice in `localStorage`. An inline script in `<head>` sets `data-theme` before first paint, so the wrong theme never flashes. **Light:** white ground, neutral grey `#F7F7F7` alternate sections, waitlist and footer, ink `#111111`, secondary `#52525B`, muted `#71717A`, hairlines `#E4E4E7`, white cards with a hairline border. The only dark element is the terminal (`#1C1C1E`). **Dark ("night shift"):** ground `#121214`, cards `#1C1C1E`, with graphite `#1C1C1E` bands for the hero, waitlist, footer and 404. **Both:** signal orange `#FF5A1F` is the brand and action colour and also means down/broken. Text on orange is always `#1A0A03`. Orange as small text on white is `--orange-text` (`#C2410C`), and big display words use `--orange-big` (`#E8490F` on white). Green means fixed: `#15803D` on white, `#22C55E` on dark. Terminal error lines are coral `#FF6B57`. Use no other hues. The tokens are at the top of `styles.css`. The dark theme sets its values in two places (the media query for no-JS visitors and `[data-theme="dark"]`), and so do the graphite bands; keep each pair in sync.
- **Logo.** An orange tent outline whose doorway is a status light: green in the main logo, orange (broken) on the 404 page. The nav and 404 use inline SVG; `assets/logo.svg` is the same mark with an ink wordmark for white backgrounds, and `assets/favicon.svg` is the orange tent on a graphite rounded square.
- **Loop step examples.** The text shown when someone clicks Learn, Guided lab, Fix-it tickets or On-call shift is in the `steps` list in `main.js`. The four little screens (quiz, checklist, ticket queue, pager) are in the `#loop-panel` part of `index.html`.
- **Role picker.** The roles, their modules, example tickets and skills are in the `ROLES` array in `main.js`. Each role has a shareable link: `ciphercamp.com/#role-devops`, `#role-security`, `#role-cloud`, `#role-linux`, `#role-network`, `#role-helpdesk`. To add a role, add an entry to `ROLES` and a matching `<button role="tab" id="role-…">` in `index.html`.
- **Office network (hero).** The devices, their ticket IDs (`TKT-…`) and the ticket each one shows are in `DEVICES` in `main.js`. The map itself is the `<svg id="office">` in the hero of `index.html`. The web server starts down as TKT-2317; closing that ticket in "Take a ticket" fixes it on the map. The map starts animating 1.5 s after the page loads. Ticket IDs always use the helpdesk format `TKT-1234`.
- **Comparison table.** The "them" column text for each toggle is in `DATA` in `main.js`. The CipherCamp column is in `index.html`.
- **Tools marquee.** It's a plain `<ul>` in the `#tools` section. The script duplicates it for the scrolling loop.

## The practice ticket ("Take a ticket")

The section after the hero shows a helpdesk ticket view: the queue on the left (TKT-2317 open, two more greyed out) and the ticket with the terminal as its work pane. The terminal is a simulation that runs entirely in the browser. Nothing is sent anywhere, and output is only ever written with `textContent`. Ticket TKT-2317 is "Our website is down after the reboot": nginx won't start because line 12 of `/etc/nginx/sites-enabled/ciphercamp` says `servr_name`.

- The engine is `createLab()` at the top of `main.js`. It's plain logic with no page code, so it can be tested on its own in Node.
- It knows these commands: `help`, `systemctl status|start|restart|reload|stop nginx` (or `service nginx …`), `journalctl -u nginx`, `nginx -t`, `cat`, `sed -i 's/old/new/' FILE`, `nano`/`vi` (opens a one-line editor for line 12), `curl localhost`, `check`, `ls`, `cd`, `pwd`, `history`, `clear` and `reset`. `sudo` is accepted and ignored.
- `check` passes only when the config is valid, line 12 sets `server_name` for ciphercamp.com, and nginx has been restarted or reloaded since the fix. Otherwise it says what's still wrong.
- Reset (button or `reset`) always returns to the start, so the demo can't get stuck.
- If you change the engine, run your own command sequences through it before publishing: the happy path, a wrong order, typos and `check` too early.

All the animations (the out-of-order sign's rotating word, office network, loop screens, marquee) start only when they scroll into view. They stay still for visitors who have "reduce motion" turned on. The network and the marquee have Pause buttons, and the marquee also pauses on hover.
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

Inter (body) and Archivo (headings) are the Google Fonts files. They are stored in `assets/fonts/` so the page makes no third-party requests, which also helps speed. Inter is one variable file that covers all the weights used. Archivo was cut down with fontTools to one width (90, slightly condensed) and weights 700–800, which brings it from 90 KB to 24 KB. Metric-matched fallbacks in `styles.css` stop the text from jumping while the fonts load. Don't preload the Archivo file: in testing, the preload moved the first big layout after the first paint and cost about 3 points on mobile Lighthouse.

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
