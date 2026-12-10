// Google Form settings. Fill these from the form's pre-filled link (see README.md):
//   action = https://docs.google.com/forms/d/e/<FORM_ID>/formResponse
//   email / role / path = that question's "entry.NNNNNNNNN" name
// While `action` is empty, the form shows a "signups open soon" note instead of sending.
const FORM = {
  action: "https://docs.google.com/forms/d/e/1FAIpQLScka8X4ORg8p7RArruHqjlv1XH4sEMAx8cv9z9BlXXwmfWjrA/formResponse",
  email: "entry.190465731",
  role: "entry.661800213",
  path: "entry.1251449630"
};

/* =====================================================================
   Mini-lab engine (pure logic, no DOM). Ticket TKT-2317:
   nginx won't start because line 12 of the site config says "servr_name".
   exec(cmd) returns { out: [line], clear?, editor?, solved? }
   A line is an array of [text, className] segments.
   ===================================================================== */
function createLab() {
  "use strict";
  const SITE = "/etc/nginx/sites-enabled/ciphercamp";
  const SITE_ALT = "/etc/nginx/sites-available/ciphercamp";
  const ORIGINAL = [
    "server {",
    "    listen 80 default_server;",
    "    listen [::]:80 default_server;",
    "",
    "    root /var/www/ciphercamp;",
    "    index index.html;",
    "",
    "    access_log /var/log/nginx/ciphercamp.access.log;",
    "    error_log  /var/log/nginx/ciphercamp.error.log;",
    "",
    "    # the site's domain names",
    "    servr_name ciphercamp.com www.ciphercamp.com;",
    "",
    "    location / {",
    "        try_files $uri $uri/ =404;",
    "    }",
    "}"
  ];
  const FIXED_12 = "    server_name ciphercamp.com www.ciphercamp.com;";
  const NGINX_CONF = ["user www-data;", "worker_processes auto;", "events { worker_connections 768; }", "http {", "    include /etc/nginx/mime.types;", "    include /etc/nginx/sites-enabled/*;", "}"];
  const INDEX_HTML = ["<!doctype html>", "<title>CipherCamp intranet</title>", "<h1>It works.</h1>"];
  const DIRS = {
    "/": ["etc", "home", "var"],
    "/etc": ["nginx"],
    "/etc/nginx": ["nginx.conf", "sites-available", "sites-enabled"],
    "/etc/nginx/sites-available": ["ciphercamp"],
    "/etc/nginx/sites-enabled": ["ciphercamp"],
    "/home": ["admin"],
    "/home/admin": [],
    "/var": ["www"],
    "/var/www": ["ciphercamp"],
    "/var/www/ciphercamp": ["index.html"]
  };
  const HOME = "/home/admin";
  const COMMANDS = ["help", "systemctl", "service", "journalctl", "nginx", "cat", "sed", "nano", "vi", "vim", "curl", "check", "ls", "cd", "pwd", "whoami", "history", "clear", "reset", "sudo"];
  const HINTS = [
    "Start by asking why nginx is down: systemctl status nginx, then nginx -t to test the config.",
    "nginx -t points at line 12 of " + SITE + ". Look at it with cat. One directive name is misspelled.",
    "Fix it with sed -i 's/servr_name/server_name/' " + SITE + " (or nano the file), then systemctl restart nginx, curl localhost and check."
  ];

  let s;
  const fresh = () => ({ lines: ORIGINAL.slice(), running: false, dirty: false, cwd: HOME, solved: false, history: [] });
  s = fresh();

  const L = (text, cls) => [[text, cls || ""]];
  const dim = (t) => L(t, "dim");
  const bad = (t) => L(t, "bad");
  const good = (t) => L(t, "ok");

  /* ----- paths ----- */
  const resolve = (p) => {
    if (!p) return s.cwd;
    if (p === "~" || p.startsWith("~/")) p = HOME + p.slice(1);
    const parts = (p.startsWith("/") ? p : s.cwd + "/" + p).split("/");
    const outp = [];
    for (const part of parts) {
      if (!part || part === ".") continue;
      if (part === "..") outp.pop(); else outp.push(part);
    }
    return "/" + outp.join("/");
  };
  const isSite = (abs) => abs === SITE || abs === SITE_ALT;
  const fileLines = (abs) => {
    if (isSite(abs)) return s.lines;
    if (abs === "/etc/nginx/nginx.conf") return NGINX_CONF;
    if (abs === "/var/www/ciphercamp/index.html") return INDEX_HTML;
    return null;
  };
  const isDir = (abs) => Object.prototype.hasOwnProperty.call(DIRS, abs);
  const shortCwd = () => (s.cwd === HOME ? "~" : s.cwd.startsWith(HOME + "/") ? "~" + s.cwd.slice(HOME.length) : s.cwd);

  /* ----- config validation ----- */
  // Returns null if valid, else { line, msg }.
  const validate = () => {
    for (let i = 0; i < ORIGINAL.length; i++) {
      if (i === 11) continue;
      if (s.lines[i] !== ORIGINAL[i]) return { line: i + 1, msg: 'unexpected "' + (s.lines[i] || "").trim().split(/\s+/)[0] + '"' };
    }
    if (s.lines.length !== ORIGINAL.length) return { line: Math.min(s.lines.length, ORIGINAL.length), msg: "unexpected end of file" };
    const t = s.lines[11].trim();
    if (t === "" || t.startsWith("#")) return null;
    const directive = t.split(/\s+/)[0].replace(/;+$/, "");
    if (directive !== "server_name") return { line: 12, msg: 'unknown directive "' + directive + '"' };
    if (!t.endsWith(";")) return { line: 12, msg: 'directive "server_name" is not terminated by ";"' };
    if (t.replace(/;+$/, "").trim() === "server_name") return { line: 12, msg: 'invalid number of arguments in "server_name" directive' };
    return null;
  };
  const servesSite = () => /^\s*server_name\s+(.+\s)?(www\.)?ciphercamp\.com(\s.*)?;\s*$/.test(s.lines[11] || "");

  const nginxT = () => {
    const err = validate();
    if (err) return [bad("nginx: [emerg] " + err.msg + " in " + SITE + ":" + err.line), bad("nginx: configuration file /etc/nginx/nginx.conf test failed")]
      .concat(err.line !== 12 ? [dim("(That line was fine before. Changed it by mistake? Type reset to start over.)")] : []);
    return [L("nginx: the configuration file /etc/nginx/nginx.conf syntax is ok"), good("nginx: configuration file /etc/nginx/nginx.conf test is successful")];
  };

  const status = () => {
    const head = [L("● nginx.service - A high performance web server and a reverse proxy server", s.running ? "ok" : "bad"), L("     Loaded: loaded (/lib/systemd/system/nginx.service; enabled)")];
    if (s.running) return head.concat([good("     Active: active (running)"), L("   Main PID: 1337 (nginx)")]);
    if (validate() || !s.stoppedByUser) {
      return head.concat([
        bad("     Active: failed (Result: exit-code)"),
        L("    Process: ExecStartPre=/usr/sbin/nginx -t -q -g daemon on; (code=exited, status=1/FAILURE)"),
        L("systemd[1]: nginx.service: Control process exited, code=exited, status=1/FAILURE"),
        bad("systemd[1]: Failed to start nginx.service."),
        dim("(For the reason, try journalctl -u nginx or nginx -t)")
      ]);
    }
    return head.concat([L("     Active: inactive (dead)")]);
  };

  const startNginx = (verb) => {
    if (verb === "stop") { s.running = false; s.stoppedByUser = true; return [dim("(no output: nginx stopped)")]; }
    if (verb === "reload" && !s.running) return [bad("nginx.service is not active, cannot reload.")];
    if (validate()) {
      const fail = [bad("Job for nginx.service failed because the control process exited with error code."), L('See "systemctl status nginx.service" and "journalctl -xeu nginx.service" for details.')];
      if (verb !== "reload") s.running = false;
      return fail;
    }
    if (verb === "start" && s.running) return [dim("(no output: nginx is already running)")];
    s.running = true; s.dirty = false; s.stoppedByUser = false;
    return [dim("(no output: that means it worked. Confirm with systemctl status nginx)")];
  };

  /* ----- tokenizer (handles quotes) ----- */
  const tokenize = (str) => {
    const out = []; let cur = ""; let q = null; let has = false;
    for (const ch of str) {
      if (q) { if (ch === q) q = null; else cur += ch; continue; }
      if (ch === "'" || ch === '"') { q = ch; has = true; continue; }
      if (/\s/.test(ch)) { if (cur || has) { out.push(cur); cur = ""; has = false; } continue; }
      cur += ch;
    }
    if (cur || has) out.push(cur);
    return { tokens: out, unclosed: !!q };
  };

  /* ----- sed s/// ----- */
  const sed = (args) => {
    let inPlace = false; const rest = [];
    for (const a of args) {
      if (a === "-i" || /^-i\.?\w*$/.test(a) || a === "--in-place") inPlace = true;
      else if (a === "-e") continue;
      else if (a === "-n" || a === "-E" || a === "-r") continue;
      else rest.push(a);
    }
    const expr = rest[0]; const file = rest[1];
    if (!expr) return [bad("Usage: sed -i 's/old/new/' FILE")];
    const m = /^s(.)(.*)$/.exec(expr);
    if (!m) return [bad("sed: -e expression #1, char 1: this demo only knows the s/old/new/ command")];
    const d = m[1]; const parts = m[2].split(d);
    if (parts.length < 3) return [bad("sed: -e expression #1, char " + expr.length + ": unterminated `s' command")];
    const from = parts[0].replace(/\\(.)/g, "$1"); const to = parts[1].replace(/\\(.)/g, "$1"); const mods = parts.slice(2).join(d);
    if (!from) return [bad("sed: -e expression #1: no previous regular expression")];
    if (!file) return [bad("sed: no input files")];
    const abs = resolve(file);
    const src = fileLines(abs);
    if (!src) return [bad("sed: can't read " + file + ": " + (isDir(abs) ? "Is a directory" : "No such file or directory"))];
    const result = src.map((ln) => (mods.includes("g") ? ln.split(from).join(to) : ln.replace(from, () => to)));
    if (!inPlace) return result.map((ln) => L(ln));
    if (!isSite(abs)) return [bad("sed: couldn't edit " + file + ": this demo only lets you change the site config")];
    const changed = result.some((ln, i) => ln !== s.lines[i]);
    s.lines = result;
    if (changed) s.dirty = true;
    return [dim(changed ? "(no output: sed changed the file in place. Test it with nginx -t)" : "(no output: nothing matched, so the file is unchanged)")];
  };

  /* ----- cat with line numbers and the typo highlighted ----- */
  const cat = (args) => {
    const files = args.filter((a) => !a.startsWith("-"));
    if (!files.length) return [bad("cat: missing file operand. Try: cat " + SITE)];
    const out = [];
    for (const f of files) {
      const abs = resolve(f);
      if (isDir(abs)) { out.push(bad("cat: " + f + ": Is a directory")); continue; }
      const src = fileLines(abs);
      if (!src) { out.push(bad("cat: " + f + ": No such file or directory")); continue; }
      const err = isSite(abs) ? validate() : null;
      src.forEach((ln, i) => {
        const num = String(i + 1).padStart(3, " ") + "  ";
        if (err && err.line === i + 1) {
          const lead = ln.match(/^\s*/)[0]; const word = ln.trim().split(/\s+/)[0] || ""; const tail = ln.slice(lead.length + word.length);
          out.push([[num, "dim"], [lead, ""], [word, "typo"], [tail, ""]]);
        } else out.push([[num, "dim"], [ln, ""]]);
      });
    }
    return out;
  };

  const curl = (args) => {
    const target = args.filter((a) => !a.startsWith("-"))[0];
    const headOnly = args.includes("-I") || args.includes("--head") || args.includes("-sI") || args.includes("-Is");
    if (!target) return [bad("curl: try 'curl localhost'")];
    const host = target.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/:80$/, "");
    if (!["localhost", "127.0.0.1", "web01", "ciphercamp.com", "www.ciphercamp.com"].includes(host)) return [bad("curl: (6) Could not resolve host: " + host)];
    if (/^https:/.test(target)) return [bad("curl: (7) Failed to connect to " + host + " port 443: Connection refused"), dim("(This server only listens on port 80. Try curl localhost)")];
    if (!s.running) return [bad("curl: (7) Failed to connect to " + host + " port 80: Connection refused")];
    const head = [good("HTTP/1.1 200 OK"), L("Server: nginx"), L("Content-Type: text/html")];
    return headOnly ? head : head.concat([L("")], INDEX_HTML.map((x) => L(x)));
  };

  const check = () => {
    if (validate()) return [bad("✗ Checker: nginx -t still fails, so the config has an error.")];
    if (!servesSite()) return [bad("✗ Checker: nginx -t passes, but line 12 no longer sets server_name for ciphercamp.com.")];
    if (!s.running) return [bad("✗ Checker: the config is fixed, but nginx isn't running. Start or restart it.")];
    if (s.dirty) return [bad("✗ Checker: nginx is still running the old config. Restart (or reload) it.")];
    s.solved = true;
    return [good("✓ Checker: http://web01 returns 200 OK · ticket resolved · +120 XP")];
  };

  const help = () => [
    L("Commands this demo knows:", "ok"),
    L("  systemctl status|start|restart|reload|stop nginx"),
    L("  journalctl -u nginx       nginx -t"),
    L("  cat FILE    ls [DIR]    cd DIR    pwd"),
    L("  sed -i 's/old/new/' FILE    nano FILE  (or vi)"),
    L("  curl localhost            check   (run the checker)"),
    L("  clear    history    reset"),
    dim("Tips: Tab completes, ↑/↓ recalls commands. Stuck? Press Hint.")
  ];

  const exec = (raw) => {
    const input = (raw || "").trim();
    if (!input) return { out: [] };
    s.history.push(input);
    const tk = tokenize(input);
    if (tk.unclosed) return { out: [bad("bash: unexpected end of input: a quote isn't closed")] };
    let t = tk.tokens;
    while (t[0] === "sudo") t = t.slice(1);
    if (t[0] === "sudo" || !t.length) return { out: [dim("usage: sudo COMMAND")] };
    const [cmd, ...args] = t;
    const c = cmd.toLowerCase();

    switch (c) {
      case "help": case "?": case "man": return { out: help() };
      case "clear": case "cls": return { out: [], clear: true };
      case "reset": return { out: [], reset: true };
      case "pwd": return { out: [L(s.cwd)] };
      case "whoami": return { out: [L("admin")] };
      case "hostname": return { out: [L("web01")] };
      case "history": return { out: s.history.map((h, i) => L(String(i + 1).padStart(4, " ") + "  " + h)) };
      case "ls": case "ll": case "dir": {
        const target = resolve(args.filter((a) => !a.startsWith("-"))[0]);
        if (isDir(target)) return { out: [L(DIRS[target].join("  ") || "")] };
        if (fileLines(target)) return { out: [L(args.filter((a) => !a.startsWith("-"))[0])] };
        return { out: [bad("ls: cannot access '" + args.join(" ") + "': No such file or directory")] };
      }
      case "cd": {
        const target = resolve(args[0] || "~");
        if (isDir(target)) { s.cwd = target; return { out: [] }; }
        return { out: [bad("bash: cd: " + args[0] + ": " + (fileLines(target) ? "Not a directory" : "No such file or directory"))] };
      }
      case "systemctl": case "service": {
        let verb, unit;
        if (c === "service") { unit = args[0]; verb = args[1]; } else { verb = args.find((a) => !a.startsWith("-")); unit = args.filter((a) => !a.startsWith("-"))[1]; }
        unit = (unit || "").replace(/\.service$/, "");
        if (!verb) return { out: [dim("usage: systemctl status|start|restart|reload|stop nginx")] };
        if (!unit) return { out: [bad("Too few arguments. Try: systemctl " + verb + " nginx")] };
        if (unit !== "nginx") return { out: [bad("Unit " + unit + ".service could not be found."), dim("(The service on this server is nginx)")] };
        if (verb === "status" || verb === "is-active") return { out: verb === "status" ? status() : [L(s.running ? "active" : "failed", s.running ? "ok" : "bad")] };
        if (["start", "restart", "reload", "stop", "force-reload"].includes(verb)) return { out: startNginx(verb === "force-reload" ? "restart" : verb) };
        if (verb === "enable") return { out: [dim("(nginx is already enabled at boot)")] };
        return { out: [dim("This demo knows: systemctl status|start|restart|reload|stop nginx")] };
      }
      case "journalctl": {
        if (!/nginx/.test(args.join(" "))) return { out: [dim("Try: journalctl -u nginx")] };
        const err = validate();
        const out = [L("-- Logs begin at boot --", "dim"), L("systemd[1]: Starting nginx.service - A high performance web server...")];
        if (err && !s.running) out.push(bad("nginx[612]: nginx: [emerg] " + err.msg + " in " + SITE + ":" + err.line), L("nginx[612]: nginx: configuration file /etc/nginx/nginx.conf test failed"), bad("systemd[1]: nginx.service: Failed with result 'exit-code'."));
        else if (s.running) out.push(good("systemd[1]: Started nginx.service - A high performance web server."));
        else out.push(bad("systemd[1]: nginx.service: Failed with result 'exit-code'."), L("systemd[1]: Stopped nginx.service."));
        return { out };
      }
      case "nginx": {
        if (args.includes("-t") || args.includes("-T")) return { out: nginxT() };
        if (args.includes("-v") || args.includes("-V")) return { out: [L("nginx version: nginx/1.24.0")] };
        if (args.includes("-s")) { const sig = args[args.indexOf("-s") + 1]; return { out: startNginx(sig === "stop" || sig === "quit" ? "stop" : "reload") }; }
        if (!args.length) return { out: s.running ? [bad("nginx: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)")] : startNginx("start") };
        return { out: [dim("Try: nginx -t")] };
      }
      case "cat": case "less": case "more": case "head": case "tail": case "bat": return { out: cat(args) };
      case "sed": return { out: sed(args) };
      case "nano": case "vi": case "vim": case "pico": case "edit": {
        const file = args.filter((a) => !a.startsWith("-") && !a.startsWith("+"))[0];
        if (!file) return { out: [bad(c + ": which file? Try: " + c + " " + SITE)] };
        const abs = resolve(file);
        if (!isSite(abs)) return { out: [bad(fileLines(abs) ? "This demo only lets you edit " + SITE : c + ": " + file + ": No such file")] };
        const note = c === "nano" ? [] : [dim("(The demo opens a simple line editor instead of full " + c + ")")];
        return { out: note.concat([dim("Editing " + SITE + ", line 12. Enter saves, Esc cancels."), [["11  ", "dim"], [s.lines[10], ""]]]), editor: { line: s.lines[11] } };
      }
      case "curl": case "wget": return { out: curl(args) };
      case "check": case "./check": return { out: check(), solved: s.solved };
      case "exit": case "logout": return { out: [dim("(You can't log out of the demo. Type reset to start over.)")] };
      default:
        return { out: [bad(cmd + ": command not found. Type help to see what this demo knows.")] };
    }
  };

  const save = (text) => {
    const before = s.lines[11];
    s.lines = s.lines.slice(); s.lines[11] = String(text).replace(/\t/g, "    ");
    if (s.lines[11] !== before) s.dirty = true;
    return [dim("[ Wrote " + s.lines.length + " lines ]" + (s.lines[11] !== before ? " Test it with nginx -t" : ""))];
  };

  // Tab completion: returns { value, options }
  const complete = (value) => {
    const endsSpace = /\s$/.test(value);
    const parts = value.trimStart().split(/\s+/);
    if (endsSpace) parts.push("");
    let idx = parts.length - 1; let base = 0;
    if (parts[0] === "sudo") base = 1;
    const word = parts[idx];
    const pos = idx - base;
    let cands;
    if (pos === 0) cands = COMMANDS;
    else if ((parts[base] === "systemctl") && pos === 1) cands = ["status", "start", "restart", "reload", "stop"];
    else if (parts[base] === "systemctl" && pos === 2) cands = ["nginx"];
    else if (parts[base] === "journalctl") cands = ["-u", "nginx"];
    else if (parts[base] === "nginx") cands = ["-t"];
    else if (parts[base] === "curl") cands = ["localhost"];
    else {
      // path completion
      const slash = word.lastIndexOf("/");
      const dirPart = slash >= 0 ? word.slice(0, slash + 1) : "";
      const absDir = resolve(dirPart || ".");
      const kids = isDir(absDir) ? DIRS[absDir] : [];
      cands = kids.map((k) => dirPart + k + (isDir(resolve(dirPart + k)) ? "/" : ""));
    }
    const matches = cands.filter((x) => x.startsWith(word));
    if (!matches.length) return { value, options: [] };
    let common = matches[0];
    for (const mm of matches) while (!mm.startsWith(common)) common = common.slice(0, -1);
    parts[idx] = common;
    const done = matches.length === 1 && !common.endsWith("/");
    return { value: parts.join(" ") + (done ? " " : ""), options: matches.length > 1 ? matches : [] };
  };

  return {
    exec, save, complete,
    reset: () => { s = fresh(); },
    prompt: () => "admin@web01:" + shortCwd() + "$",
    hints: HINTS,
    site: SITE,
    get solved() { return s.solved; },
    get state() { return { running: s.running, dirty: s.dirty, valid: !validate(), line12: s.lines[11], cwd: s.cwd }; }
  };
}

if (typeof document !== "undefined") (function () {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const canObserve = "IntersectionObserver" in window;
  // Run `on` while `el` is on screen and `off` when it leaves.
  const whileVisible = (el, on, off, margin) => {
    if (!el) return;
    if (!canObserve) { on(); return; }
    new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? on() : off())), { rootMargin: margin || "0px" }).observe(el);
  };
  const fmtTime = (sec) => (sec >= 60 ? Math.floor(sec / 60) + "m " + String(sec % 60).padStart(2, "0") + "s" : sec + "s");

  /* ---------- Theme toggle ---------- */
  // The inline script in <head> sets data-theme before first paint. With no saved choice the theme
  // follows the system setting; a click saves the choice, and it wins from then on.
  const themeBtn = $(".theme-toggle");
  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const currentTheme = () => root.getAttribute("data-theme") || (darkQuery.matches ? "dark" : "light");
  const savedTheme = () => { try { const t = localStorage.getItem("theme"); return t === "light" || t === "dark" ? t : null; } catch (e) { return null; } };
  const applyTheme = (t) => {
    root.setAttribute("data-theme", t);
    $$('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", t === "dark" ? "#121214" : "#FFFFFF"));
    if (!themeBtn) return;
    const next = t === "dark" ? "light" : "dark";
    themeBtn.setAttribute("aria-label", "Switch to " + next + " theme");
    themeBtn.title = "Switch to " + next + " theme";
  };
  applyTheme(currentTheme());
  if (themeBtn) themeBtn.addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", next); } catch (e) { /* storage unavailable: theme lasts this visit */ }
    applyTheme(next);
  });
  darkQuery.addEventListener("change", (e) => { if (!savedTheme()) applyTheme(e.matches ? "dark" : "light"); });

  /* ---------- Mobile menu ---------- */
  const nav = $("#nav");
  const menuBtn = $(".menu-btn");
  const setMenu = (open) => {
    nav.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Menu");
  };
  if (menuBtn) {
    menuBtn.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
    $$("#site-links a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); menuBtn.focus(); }
    });
  }

  /* ---------- Active section in the nav ---------- */
  const navLinks = $$('#site-links a[href^="#"]:not(.btn)');
  if (canObserve && navLinks.length) {
    const byId = new Map(navLinks.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const link = byId.get(en.target.id);
        if (!link) return;
        if (en.isIntersecting) { navLinks.forEach((l) => l.removeAttribute("aria-current")); link.setAttribute("aria-current", "true"); }
        else link.removeAttribute("aria-current");
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    byId.forEach((_, id) => { const sct = document.getElementById(id); if (sct) io.observe(sct); });
  }

  /* ---------- Scroll reveal ---------- */
  const reveals = $$(".reveal");
  if (canObserve && !reduced.matches) {
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const sibs = Array.from(en.target.parentElement.children).filter((c) => c.classList.contains("reveal"));
        en.target.style.transitionDelay = Math.min(sibs.indexOf(en.target), 4) * 70 + "ms";
        en.target.classList.add("seen");
        obs.unobserve(en.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  } else reveals.forEach((el) => el.classList.add("seen"));

  /* ---------- Pointer spotlight on cards ---------- */
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest && e.target.closest(".spot");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", (e.clientX - r.left) + "px");
      card.style.setProperty("--my", (e.clientY - r.top) + "px");
    }, { passive: true });
  }

  /* ---------- Hero: rotating word ---------- */
  const word = $("#rot-word");
  if (word && !reduced.matches) {
    const words = ["web server", "DNS zone", "Wi-Fi network", "domain controller", "TLS certificate"];
    let wi = 0; let rounds = 0; let tmr = null; let paused = false;
    const tick = () => {
      if (paused) return;
      word.classList.add("out");
      setTimeout(() => {
        wi = (wi + 1) % words.length;
        if (wi === 0) rounds++;
        word.textContent = words[wi];
        word.classList.remove("out");
        if (rounds >= 3) stop(); // settle on "web server" after three rounds
      }, 280);
    };
    const start = () => { if (!tmr && rounds < 3) tmr = setInterval(tick, 2200); };
    const stop = () => { clearInterval(tmr); tmr = null; };
    word.parentElement.addEventListener("mouseenter", () => (paused = true));
    word.parentElement.addEventListener("mouseleave", () => (paused = false));
    whileVisible(word, start, stop);
  }

  /* ---------- Hero: playable mini-lab ---------- */
  (function miniLab() {
    const box = $("#lab");
    if (!box) return;
    const lab = createLab();
    const out = $("#lab-out");
    const form = $("#lab-form");
    const input = $("#lab-in");
    const promptEl = $("#lab-prompt");
    const chips = $("#lab-chips");
    const editChips = $("#lab-edit-chips");
    const timerEl = $("#lab-timer");
    const hintBtn = $("#lab-hint");
    const hintBox = $("#lab-hintbox");
    const resetBtn = $("#lab-reset");
    const win = $("#lab-win");
    const winTime = $("#lab-win-time");
    const brag = $("#lab-brag");
    const bragMsg = $("#lab-brag-msg");
    const scene = $("#scene");
    const desk = scene.closest(".desk");
    const queueSt = $(".queue-list .now .q-st");
    let scrollQueued = false; let hist = []; let hi = 0; let editing = false; let started = 0; let tick = null; let hintN = 0; let elapsed = 0;

    const line = (segs, extra) => {
      const d = document.createElement("div");
      d.className = "l" + (extra ? " " + extra : "");
      segs.forEach(([text, cls]) => {
        const sp = document.createElement("span");
        if (cls) sp.className = cls;
        sp.textContent = text;
        d.appendChild(sp);
      });
      out.appendChild(d);
    };
    const print = (lines) => {
      lines.forEach((l) => line(l));
      while (out.childElementCount > 240) out.firstElementChild.remove();
      // Scroll in the next frame, so printing never forces a layout on its own.
      if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(() => { scrollQueued = false; out.scrollTop = out.scrollHeight; }); }
    };
    const intro = () => {
      out.textContent = "";
      print([
        [["TKT-2317: “Our website is down after the reboot.”", "ok"]],
        [["You're logged in to web01 as admin. Type a command, or tap one below.", "dim"]],
        [["The commands this server knows are listed under help.", "dim"]]
      ]);
    };
    const setPrompt = () => { promptEl.textContent = editing ? "line 12 ›" : lab.prompt(); };
    const showTime = () => {
      const m = Math.floor(elapsed / 60); const sec = elapsed % 60;
      timerEl.textContent = String(m).padStart(2, "0") + ":" + String(sec).padStart(2, "0");
    };
    const startTimer = () => {
      if (started) return;
      started = Date.now();
      tick = setInterval(() => { elapsed = Math.floor((Date.now() - started) / 1000); showTime(); }, 1000);
    };
    const stopTimer = () => { clearInterval(tick); tick = null; if (started) elapsed = Math.max(1, Math.floor((Date.now() - started) / 1000)); showTime(); };
    const setEditing = (on, text) => {
      editing = on;
      box.classList.toggle("editing", on);
      chips.hidden = on; editChips.hidden = !on;
      input.value = on ? text : "";
      input.setAttribute("aria-label", on ? "Edit line 12 of the nginx config" : "Terminal command");
      $("#lab-run").firstChild.textContent = on ? "Save " : "Run ";
      setPrompt();
    };
    const solved = () => {
      stopTimer();
      scene.classList.add("solved");
      if (desk) desk.classList.add("done");
      if (queueSt) queueSt.lastChild.textContent = "Resolved";
      document.dispatchEvent(new CustomEvent("ciphercamp:ticket", { detail: { closed: true, xp: 120 } }));
      winTime.textContent = "Closed in " + fmtTime(elapsed) + " · +120 XP";
      bragMsg.textContent = "";
      win.hidden = false;
    };

    const run = (cmd) => {
      if (lab.solved && !/^\s*(reset|clear|help|history)\b/.test(cmd)) { /* still allow exploring */ }
      startTimer();
      line([[lab.prompt() + " ", "p"], [cmd, ""]]);
      if (cmd.trim()) { hist.push(cmd); hi = hist.length; }
      const r = lab.exec(cmd);
      if (r.reset) { reset(); return; }
      if (r.clear) out.textContent = "";
      print(r.out);
      if (r.editor) setEditing(true, r.editor.line);
      if (r.solved && !scene.classList.contains("solved")) solved();
      setPrompt();
    };

    const reset = () => {
      lab.reset(); clearInterval(tick); tick = null; started = 0; elapsed = 0; hintN = 0; hist = []; hi = 0;
      showTime(); hintBox.hidden = true; hintBox.textContent = ""; hintBtn.textContent = "Hint";
      win.hidden = true; scene.classList.remove("solved");
      if (desk) desk.classList.remove("done");
      if (queueSt) queueSt.lastChild.textContent = "Open · now";
      document.dispatchEvent(new CustomEvent("ciphercamp:ticket", { detail: { closed: false } }));
      setEditing(false, ""); intro();
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (editing) {
        const text = input.value;
        setEditing(false, "");
        line([["12  ", "dim"], [text, ""]]);
        print(lab.save(text));
        return;
      }
      const cmd = input.value;
      input.value = "";
      run(cmd);
    });
    input.addEventListener("keydown", (e) => {
      if (editing) {
        if (e.key === "Escape") { e.preventDefault(); setEditing(false, ""); print([[["(Edit cancelled. The file is unchanged.)", "dim"]]]); }
        return;
      }
      if (e.key === "ArrowUp") { if (hi > 0) { hi--; input.value = hist[hi]; } e.preventDefault(); }
      else if (e.key === "ArrowDown") { if (hi < hist.length - 1) { hi++; input.value = hist[hi]; } else { hi = hist.length; input.value = ""; } e.preventDefault(); }
      else if (e.key === "Tab" && input.value.trim()) {
        e.preventDefault();
        const c = lab.complete(input.value);
        input.value = c.value;
        if (c.options.length) print([[[c.options.join("   "), "dim"]]]);
      } else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); out.textContent = ""; }
    });
    chips.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-cmd]");
      if (!b) return;
      const cmd = b.dataset.cmd.replace("{site}", lab.site);
      if (b.dataset.fill !== undefined) { input.value = cmd; input.focus(); return; }
      run(cmd);
    });
    editChips.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.act === "save") form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit", { cancelable: true }));
      else { setEditing(false, ""); print([[["(Edit cancelled. The file is unchanged.)", "dim"]]]); }
    });
    hintBtn.addEventListener("click", () => {
      hintN = Math.min(hintN + 1, lab.hints.length);
      hintBox.hidden = false;
      hintBox.textContent = "Hint " + hintN + " of " + lab.hints.length + ": " + lab.hints[hintN - 1];
      hintBtn.textContent = hintN < lab.hints.length ? "Next hint" : "Hint";
    });
    resetBtn.addEventListener("click", reset);
    out.addEventListener("click", () => { if (!window.getSelection || !String(window.getSelection())) input.focus({ preventScroll: true }); });
    brag.addEventListener("click", () => {
      const text = "I closed TKT-2317 (website down) in " + fmtTime(elapsed) + " on ciphercamp.com";
      const done = () => { bragMsg.textContent = "Copied: " + text; };
      const fallback = () => {
        const ta = document.createElement("textarea");
        ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); done(); } catch (err) { bragMsg.textContent = text; }
        ta.remove();
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    });

    box.classList.add("ready");
    intro(); setPrompt(); showTime();
  })();

  /* ---------- Sample tickets: diagnose / reveal ---------- */
  $$(".diagnose").forEach((btn) => {
    const ans = document.getElementById(btn.getAttribute("aria-controls"));
    const card = btn.closest(".lab");
    const pill = $(".pill", card);
    const label = btn.firstChild;
    ans.hidden = true;
    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(open));
      ans.hidden = !open;
      ans.classList.toggle("in", open);
      card.classList.toggle("revealed", open);
      if (pill) pill.textContent = open ? "Fixed" : "Broken";
      label.textContent = open ? "Hide the cause " : "Diagnose ";
    });
  });

  /* ---------- Hero: live office network ---------- */
  (function office() {
    const svg = $("#office");
    if (!svg) return;
    const DEVICES = {
      firewall: { tkt: "TKT-2301", name: "Firewall", module: "Networking", lab: "“The payroll app stopped loading”: a new rule blocks the port it needs.", tickets: ["Payroll app blocked by a new rule", "VPN users can't reach the file server"] },
      switch: { tkt: "TKT-2304", name: "Switch", module: "Networking", lab: "“Half the office lost the network”: a port is in the wrong VLAN after a cable move.", tickets: ["Second floor lost the network", "One port keeps flapping up and down"] },
      dns: { tkt: "TKT-2318", name: "DNS server", module: "Networking", lab: "“intranet.corp doesn't open”: a typo in the zone file and the wrong resolver.", tickets: ["intranet.corp doesn't resolve", "New printer name not found"] },
      web: { tkt: "TKT-2317", name: "Web server", module: "How websites work", lab: "“Our website is down after the reboot”: nginx won't start. Take this ticket in the next section.", tickets: ["Website down after the reboot", "Certificate expired on the site"] },
      files: { tkt: "TKT-2309", name: "File server", module: "Windows and AD", lab: "“Finance can't open their share”: the share permissions and the group don't match.", tickets: ["Finance share says access denied", "Disk on the file server is full"] },
      dc: { tkt: "TKT-2311", name: "Domain controller", module: "Windows and AD", lab: "“A user is locked out every morning”: an old phone keeps trying a stale password.", tickets: ["User locked out after password change", "New laptop can't join the domain"] },
      laptop1: { tkt: "TKT-2313", name: "Laptop (Sales)", module: "Networking", lab: "“Wi-Fi connected, no internet”: the laptop got a 169.254 address because DHCP ran out.", tickets: ["Laptop gets a 169.254 address", "Wi-Fi connected, no internet"] },
      laptop2: { tkt: "TKT-2314", name: "Laptop (HR)", module: "Windows and AD", lab: "“Group Policy isn't applying”: the laptop is in the wrong OU.", tickets: ["Mapped drive missing after login", "Group Policy isn't applying"] },
      laptop3: { tkt: "TKT-2319", name: "Laptop (Dev)", module: "Linux", lab: "“Can't SSH into the build server”: wrong permissions on ~/.ssh and a missing AllowUsers entry.", tickets: ["Can't SSH into the build server", "Script fails with permission denied"] }
    };
    const panelName = $("#dev-name"); const panelModule = $("#dev-module"); const panelLab = $("#dev-lab"); const panelTkt = $("#dev-tkt");
    const feed = $("#feed"); const pauseBtn = $("#net-pause");
    const nodes = $$(".dev", svg);
    let tmr = null; let running = false; let userPaused = false; let n = 2400;
    const devChips = $$(".dev-chips button");
    const select = (node) => {
      nodes.forEach((x) => x.setAttribute("aria-pressed", String(x === node)));
      devChips.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.dev === node.dataset.dev)));
      const d = DEVICES[node.dataset.dev];
      panelTkt.textContent = d.tkt; panelName.textContent = d.name; panelModule.textContent = "Module: " + d.module; panelLab.textContent = d.lab;
    };
    nodes.forEach((node) => {
      node.addEventListener("click", () => select(node));
      node.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(node); } });
    });
    devChips.forEach((b) => b.addEventListener("click", () => select(nodes.find((x) => x.dataset.dev === b.dataset.dev))));
    const addFeed = (text, cls) => {
      const li = document.createElement("li");
      li.className = cls; li.textContent = text;
      feed.prepend(li);
      while (feed.childElementCount > 4) feed.lastElementChild.remove();
      return li;
    };
    const cycle = () => {
      const free = nodes.filter((x) => !x.classList.contains("down"));
      const node = free[Math.floor(Math.random() * free.length)];
      const d = DEVICES[node.dataset.dev];
      const ticket = d.tickets[Math.floor(Math.random() * d.tickets.length)];
      const id = "TKT-" + (++n);
      const xp = 60 + 20 * Math.floor(Math.random() * 5);
      node.classList.add("down");
      const li = addFeed(id + " " + d.name + ": " + ticket, "open");
      setTimeout(() => {
        node.classList.remove("down"); node.classList.add("fixed");
        const xpEl = $(".xp", node); if (xpEl) xpEl.textContent = "+" + xp + " XP";
        li.className = "done"; li.textContent = id + " " + d.name + ": fixed · +" + xp + " XP";
        setTimeout(() => node.classList.remove("fixed"), 1400);
      }, 2600);
    };
    const play = () => { if (running || userPaused || reduced.matches) return; running = true; svg.classList.add("playing"); svg.unpauseAnimations && svg.unpauseAnimations(); cycle(); tmr = setInterval(cycle, 3600); };
    const stop = () => { running = false; svg.classList.remove("playing"); clearInterval(tmr); tmr = null; svg.pauseAnimations && svg.pauseAnimations(); };
    if (svg.pauseAnimations) svg.pauseAnimations();
    if (reduced.matches) { pauseBtn.hidden = true; } else {
      pauseBtn.addEventListener("click", () => {
        userPaused = !userPaused;
        pauseBtn.setAttribute("aria-pressed", String(userPaused));
        pauseBtn.lastChild.textContent = userPaused ? " Play" : " Pause";
        if (userPaused) stop(); else play();
      });
      // The map is the hero, so start it only after the page has loaded and settled.
      const begin = () => setTimeout(() => whileVisible(svg, play, stop), 1500);
      if (document.readyState === "complete") begin(); else window.addEventListener("load", begin, { once: true });
    }
    // The web server starts down: that's TKT-2317, worked in "Take a ticket". Closing it there fixes it here.
    const web = nodes.find((x) => x.dataset.dev === "web");
    addFeed("TKT-2400 DNS server: fixed · +80 XP", "done");
    let webLi = addFeed("TKT-2317 Web server: Website down after the reboot", "open");
    web.classList.add("down");
    document.addEventListener("ciphercamp:ticket", (e) => {
      if (e.detail.closed) {
        web.classList.remove("down"); web.classList.add("fixed");
        const xpEl = $(".xp", web); if (xpEl) xpEl.textContent = "+" + e.detail.xp + " XP";
        setTimeout(() => web.classList.remove("fixed"), 1400);
        if (!webLi.isConnected) webLi = addFeed("", "done");
        webLi.className = "done"; webLi.textContent = "TKT-2317 Web server: fixed by you · +" + e.detail.xp + " XP";
      } else if (!web.classList.contains("down")) {
        web.classList.add("down");
        webLi = addFeed("TKT-2317 Web server: Website down after the reboot", "open");
      }
    });
    select(web);
  })();

  /* ---------- Loop: clickable steps with mini-UIs ---------- */
  (function loopSteps() {
    const loop = $("#loop");
    if (!loop) return;
    const stepBtns = $$(".stop-btn");
    const loopText = $("#loop-text");
    const loopNext = $("#loop-next");
    const loopPanel = $("#loop-panel");
    const minis = $$(".mini", loopPanel);
    const steps = [
      "A short lesson on how SSH keys and file permissions work, then a quick check that you've got it.",
      "Set up key-based login for a new user on a real server, one step at a time. Hints are there if you get stuck.",
      "Tickets land in your queue with no steps given. Find what's wrong, fix it, and the checker tests your fix.",
      "Several faults at once and the clock is running. Clear them all to unlock the next module."
    ];
    let step = 0; let timers = []; let visible = false;
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const clear = () => { timers.forEach(clearTimeout); timers.forEach(clearInterval); timers = []; };

    // Each mini-UI has an animate() (plays once) and a final() (static end state).
    const quiz = minis[0]; const qBtns = $$("button", quiz); const qMsg = $(".q-msg", quiz);
    const answer = (b) => {
      qBtns.forEach((x) => { x.classList.remove("right", "wrong"); x.setAttribute("aria-pressed", "false"); });
      b.setAttribute("aria-pressed", "true");
      const right = b.dataset.right === "1";
      b.classList.add(right ? "right" : "wrong");
      if (!right) qBtns.find((x) => x.dataset.right === "1").classList.add("right");
      qMsg.textContent = right ? "Correct · +10 XP" : "Not quite: 700 means only the owner can read, write and enter it.";
    };
    qBtns.forEach((b) => b.addEventListener("click", () => { clear(); answer(b); }));
    const resetQuiz = () => { qBtns.forEach((x) => { x.classList.remove("right", "wrong"); x.setAttribute("aria-pressed", "false"); }); qMsg.textContent = "Tap an answer."; };

    const checks = $$("li", minis[1]); const bar = $(".bar i", minis[1]);
    const tickets = $$("li", minis[2]);
    const pager = $(".pager-time", minis[3]); const alerts = $(".pager-alerts", minis[3]);

    const MINI = [
      { animate: () => { resetQuiz(); later(() => qBtns[1].classList.add("hover"), 900); later(() => { qBtns[1].classList.remove("hover"); answer(qBtns[1]); }, 1700); }, final: () => answer(qBtns[1]) },
      {
        animate: () => { checks.forEach((c) => c.classList.remove("done")); bar.style.width = "0%"; checks.forEach((c, i) => later(() => { c.classList.add("done"); bar.style.width = ((i + 1) / checks.length) * 100 + "%"; }, 700 + i * 900)); },
        final: () => { checks.forEach((c) => c.classList.add("done")); bar.style.width = "100%"; }
      },
      {
        animate: () => {
          tickets.forEach((t) => { t.dataset.st = "open"; $(".st", t).textContent = "Open"; });
          tickets.forEach((t, i) => {
            later(() => { t.dataset.st = "work"; $(".st", t).textContent = "Fixing"; }, 600 + i * 1300);
            later(() => { t.dataset.st = "done"; $(".st", t).textContent = "Resolved"; }, 1400 + i * 1300);
          });
        },
        final: () => tickets.forEach((t) => { t.dataset.st = "done"; $(".st", t).textContent = "Resolved"; })
      },
      {
        animate: () => {
          let left = 30 * 60; pager.textContent = "30:00"; alerts.textContent = "3 alerts open";
          const iv = setInterval(() => {
            left--; pager.textContent = String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0");
            const open = left > 1790 ? 3 : left > 1782 ? 2 : left > 1774 ? 1 : 0;
            alerts.textContent = open ? open + (open === 1 ? " alert open" : " alerts open") : "All clear · shift passed";
          }, 1000);
          timers.push(iv);
        },
        final: () => { pager.textContent = "30:00"; alerts.textContent = "3 alerts open"; }
      }
    ];
    const playMini = () => { clear(); if (reduced.matches || !visible) MINI[step].final(); else MINI[step].animate(); };

    const setStep = (i, animate) => {
      step = (i + steps.length) % steps.length;
      stepBtns.forEach((b, k) => { if (k === step) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
      loop.style.setProperty("--fill", String(step / (steps.length - 1)));
      loopText.textContent = steps[step];
      loopNext.firstChild.textContent = step === steps.length - 1 ? "Start again " : "Next step ";
      minis.forEach((m, k) => (m.hidden = k !== step));
      if (animate && !reduced.matches) { loopPanel.classList.remove("panel-in"); void loopPanel.offsetWidth; loopPanel.classList.add("panel-in"); }
      playMini();
    };
    stepBtns.forEach((b) => b.addEventListener("click", () => setStep(Number(b.dataset.step), true)));
    loopNext.addEventListener("click", () => setStep(step + 1, true));
    setStep(0, false);
    whileVisible(loopPanel, () => { if (!visible) { visible = true; playMini(); } }, () => { visible = false; clear(); });
  })();

  /* ---------- Role picker (ARIA tabs + #role-xyz) ---------- */
  (function roles() {
    const list = $("#role-tabs");
    if (!list) return;
    const ROLES = [
      { id: "helpdesk", name: "IT support / helpdesk", path: "Not sure yet",
        summary: "Be the person who gets everyone working again: accounts, laptops, printers, Wi-Fi and shared drives.",
        modules: ["Linux", "Networking", "Windows and AD"],
        tickets: ["A user is locked out after too many password attempts", "The shared printer shows offline for one floor", "A laptop gets a 169.254 address and no internet"],
        skills: ["Active Directory users and groups", "Password resets and lockouts", "DHCP and Wi-Fi basics", "Mapped drives and permissions", "Writing clear ticket notes"] },
      { id: "linux", name: "Linux sysadmin", path: "Not sure yet",
        summary: "Keep servers healthy: services, users, disks, logs and the jobs that run at 3 a.m.",
        modules: ["Linux", "Networking", "How websites work"],
        tickets: ["Our website is down after the reboot", "The app server's disk is 100% full", "The nightly backup cron job stopped running"],
        skills: ["systemd and services", "Users, groups and permissions", "Logs and journalctl", "cron", "Packages and updates", "nginx"] },
      { id: "network", name: "Network engineer", path: "Not sure yet",
        summary: "Make sure every device can reach what it should, and nothing else.",
        modules: ["Networking", "Linux", "Windows and AD"],
        tickets: ["intranet.corp doesn't open", "The new branch office has no internet", "A firewall rule blocks the payroll app"],
        skills: ["IP addressing and subnets", "DNS and DHCP", "Routing", "Firewall rules", "Packet captures"] },
      { id: "devops", name: "DevOps engineer", path: "DevOps",
        summary: "Ship software safely: builds, deploys, containers and the monitoring that tells you when they break.",
        modules: ["Linux", "Networking", "How websites work", "DevOps path (after launch)"],
        tickets: ["The deploy pipeline fails at the test step", "A container restarts in a loop", "The site returns 502 after the latest release"],
        skills: ["Bash", "Git", "Docker", "CI/CD", "nginx", "Monitoring and logs"] },
      { id: "security", name: "Security analyst", path: "Cybersecurity",
        summary: "Spot what's wrong before it gets worse: alerts, logs, identities and hardening.",
        modules: ["Linux", "Networking", "Windows and AD", "Cybersecurity path (after launch)"],
        tickets: ["Hundreds of failed SSH logins from one address", "A user was added to Domain Admins overnight", "A server is talking to an unknown address"],
        skills: ["Reading logs", "Firewall rules", "Active Directory and identity", "Hardening SSH", "Alert triage and response basics"] },
      { id: "cloud", name: "Cloud engineer", path: "Cloud",
        summary: "Run the same systems on cloud platforms, built with code instead of clicks.",
        modules: ["Linux", "Networking", "How websites work", "Cloud path (after launch)"],
        tickets: ["The new server isn't reachable from the internet", "A storage bucket was made public by mistake", "The site's TLS certificate expired"],
        skills: ["Cloud networking", "IAM basics", "Infrastructure as code", "Linux servers", "DNS and TLS"] },
      { id: "ai", name: "AI engineer", path: "AI",
        summary: "Build with LLMs and keep them running in the real world: model servers, agents, RAG and the infrastructure under them.",
        modules: ["Linux", "Networking", "How websites work", "AI path (after launch)"],
        tickets: ["The model server crashes with GPU out of memory", "The RAG bot answers from the wrong documents after an embedding change", "A document in the knowledge base hijacks the agent (prompt injection)"],
        skills: ["Linux and Docker", "GPU drivers and CUDA basics", "Serving local models (Ollama, vLLM)", "Vector databases and RAG", "Evals and monitoring", "AI security basics"] }
    ];
    const tabs = $$('[role="tab"]', list);
    const panel = $("#role-panel");
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
    const render = (r, tab, animate) => {
      panel.textContent = "";
      panel.setAttribute("aria-labelledby", tab.id);
      panel.appendChild(el("h3", "", r.name));
      panel.appendChild(el("p", "role-sum", r.summary));
      const grid = el("div", "role-grid");
      const col = (title, items, cls) => {
        const box = el("div", "role-col");
        box.appendChild(el("p", "k", title));
        const ul = el(cls === "steps" ? "ol" : "ul", cls);
        items.forEach((it) => ul.appendChild(el("li", /after launch/.test(it) ? "later" : "", it)));
        box.appendChild(ul);
        return box;
      };
      grid.appendChild(col("Modules on the way", r.modules, "steps"));
      grid.appendChild(col("Example tickets", r.tickets, "tix"));
      grid.appendChild(col("Key skills", r.skills, "skills"));
      panel.appendChild(grid);
      const who = r.name.replace(" / helpdesk", "").replace("IT support", "support engineer");
      const cta = el("a", "btn btn-primary", "Join the waitlist as " + (/^[aeiou]/i.test(who) ? "an " : "a ") + who + " ");
      cta.href = "#waitlist";
      const arr = el("span", "arrow", "→"); arr.setAttribute("aria-hidden", "true"); cta.appendChild(arr);
      cta.addEventListener("click", () => { const p = $("#path"); if (p) p.value = r.path; });
      panel.appendChild(cta);
      if (animate && !reduced.matches) { panel.classList.remove("panel-in"); void panel.offsetWidth; panel.classList.add("panel-in"); }
    };
    const select = (i, focus, updateHash) => {
      tabs.forEach((t, k) => { t.setAttribute("aria-selected", String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      if (focus) tabs[i].focus();
      render(ROLES[i], tabs[i], updateHash);
      if (updateHash && history.replaceState) history.replaceState(null, "", "#role-" + ROLES[i].id);
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => select(i, false, true));
      t.addEventListener("keydown", (e) => {
        const k = e.key; let j = null;
        if (k === "ArrowDown" || k === "ArrowRight") j = (i + 1) % tabs.length;
        else if (k === "ArrowUp" || k === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
        else if (k === "Home") j = 0; else if (k === "End") j = tabs.length - 1;
        if (j !== null) { e.preventDefault(); select(j, true, true); }
      });
    });
    const fromHash = () => {
      const m = /^#role-([a-z]+)$/.exec(location.hash);
      const i = m ? ROLES.findIndex((r) => r.id === m[1]) : -1;
      return i;
    };
    window.addEventListener("hashchange", () => { const i = fromHash(); if (i >= 0) select(i, false, false); });
    const start = fromHash();
    select(start >= 0 ? start : 0, false, false);
    if (start >= 0) $("#roles").scrollIntoView();
  })();

  /* ---------- Tools marquee ---------- */
  (function marquee() {
    const mq = $("#marquee");
    if (!mq) return;
    const list = $("ul", mq);
    const pause = $("#mq-pause");
    if (reduced.matches) { pause.hidden = true; return; }
    const copy = list.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    mq.querySelector(".mq-track").appendChild(copy);
    mq.classList.add("moving");
    whileVisible(mq, () => mq.classList.add("run"), () => mq.classList.remove("run"));
    pause.addEventListener("click", () => {
      const p = mq.classList.toggle("user-paused");
      pause.setAttribute("aria-pressed", String(p));
      pause.lastChild.textContent = p ? " Play" : " Pause";
    });
  })();

  /* ---------- Comparison toggle ---------- */
  (function compare() {
    const tbl = $("#cmp");
    if (!tbl) return;
    const DATA = {
      video: { head: "Video courses", rows: [
        "Watch someone else type commands",
        "Multiple-choice quizzes, if any",
        "A completion certificate",
        "Usually not, unless you build your own lab",
        "Varies a lot"
      ] },
      dumps: { head: "Certification dumps", rows: [
        "Memorise questions and answers",
        "Recognising the right option",
        "A score that doesn't show what you can do",
        "No",
        "Varies a lot"
      ] }
    };
    const btns = $$(".seg button");
    const head = $("#cmp-them");
    const cells = $$("td.them", tbl);
    const cap = $("caption", tbl);
    const set = (key) => {
      const d = DATA[key];
      btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cmp === key)));
      head.textContent = d.head;
      cells.forEach((c, i) => { c.textContent = d.rows[i]; c.dataset.label = d.head; });
      cap.textContent = "CipherCamp compared with " + d.head.toLowerCase();
      if (!reduced.matches) { tbl.classList.remove("swap"); void tbl.offsetWidth; tbl.classList.add("swap"); }
    };
    btns.forEach((b) => b.addEventListener("click", () => set(b.dataset.cmp)));
  })();

  /* ---------- Waitlist ---------- */
  const form = $("#wl");
  if (!form) return;
  const msg = $("#msg");
  const go = $("#go");
  const email = $("#email");
  const role = $("#role");
  const path = $("#path");
  const honeypot = $("#website");
  const NOT_OPEN = "Signups open in a few days. Until then, write to hello@ciphercamp.com.";
  const say = (text, kind) => { msg.textContent = text; msg.className = kind || ""; };

  if (!FORM.action) say(NOT_OPEN, "info");

  $$(".pick").forEach((b) => b.addEventListener("click", () => {
    path.value = b.dataset.path;
    path.classList.remove("flash"); void path.offsetWidth; path.classList.add("flash");
    $("#waitlist").scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "start" });
    email.focus({ preventScroll: true });
    if (FORM.action) say("Path set to " + b.dataset.path + ". Add your email to join.", "info");
  }));

  email.addEventListener("input", () => {
    if (email.getAttribute("aria-invalid") === "true") { email.removeAttribute("aria-invalid"); say(FORM.action ? "" : NOT_OPEN, FORM.action ? "" : "info"); }
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const value = email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      email.setAttribute("aria-invalid", "true");
      say("Please enter a valid email address.", "bad");
      email.focus();
      return;
    }
    email.removeAttribute("aria-invalid");
    // Bots fill every field; people never see this one. Pretend it worked and send nothing.
    if (honeypot && honeypot.value) { form.reset(); say("You're on the list. We'll email you before the beta.", "good"); return; }
    if (!FORM.action || !FORM.email) { say(NOT_OPEN, "info"); return; }

    const body = new URLSearchParams();
    body.append(FORM.email, value);
    if (FORM.role) body.append(FORM.role, role.value);
    if (FORM.path) body.append(FORM.path, path.value);

    go.disabled = true;
    say("Adding you…", "info");
    fetch(FORM.action, { method: "POST", mode: "no-cors", body })
      .then(() => { form.reset(); say("You're on the list. We'll email you before the beta.", "good"); })
      .catch(() => say("That didn't go through. Please try again, or email hello@ciphercamp.com.", "bad"))
      .finally(() => { go.disabled = false; });
  });
})();
