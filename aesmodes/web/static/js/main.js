/* main.js - page switching, in-site Back / Previous / Next navigation, start-up. */
"use strict";

(() => {
  const started = {};

  /* "Use AES" is one page (the tool); "Learn AES" is the numbered path */
  const LEARN = [["home", "Overview"], ["aes", "1 · How AES works"], ["keys", "2 · Key expansion"],
    ["modes", "3 · Modes of operation"], ["lab", "4 · Experiments"], ["compare", "5 · Compare modes"],
    ["quiz", "6 · Quiz"]];
  const NAMES = Object.fromEntries([["welcome", "Home"], ["tool", "Encrypt & Decrypt"], ["news", "AES news"], ["resources", "Videos & courses"], ["account", "My account"]].concat(LEARN.map(([id, n]) => [id, n.replace(/^\d · /, "")])));

  /* ---------------------------------------------------------------- the rounds figure (Overview) */
  function homeDiagram() {
    const fig = $("#home-rounds");
    if (!fig || fig.childElementCount) return;
    const W = 340, cx = W / 2;
    const ops = { sub: ["SubBytes", "--sub", "--sub-bg"], shift: ["ShiftRows", "--shift", "--shift-bg"],
      mix: ["MixColumns", "--mix", "--mix-bg"], ark: ["AddRoundKey", "--ark", "--ark-bg"] };
    const grid = (x, y, plain) => {
      let g = "";
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const hue = plain ? 228 : (r * 97 + c * 53 + 30) % 360;
        g += `<rect x="${x + c * 15}" y="${y + r * 15}" width="13" height="13" rx="2.5" style="fill:hsl(${hue} var(--cell-s) var(--cell-l))${plain && (r + c) % 2 ? ";opacity:.75" : ""}"/>`;
      }
      return g;
    };
    const pill = (x, y, w, op) => {
      const [label, fg, bg] = ops[op];
      return `<rect x="${x}" y="${y}" width="${w}" height="30" rx="15" style="fill:var(${bg});stroke:var(${fg})"/>` +
        `<text x="${x + w / 2}" y="${y + 19.5}" text-anchor="middle" class="rf-op" style="fill:var(${fg})">${label}</text>`;
    };
    const down = (y1, y2) => `<line x1="${cx}" y1="${y1}" x2="${cx}" y2="${y2 - 6}" class="rf-line"/>` +
      `<path d="M${cx - 5} ${y2 - 7} L${cx} ${y2} L${cx + 5} ${y2 - 7}" class="rf-head"/>`;
    const box = (y, h, title, sub) =>
      `<rect x="14" y="${y}" width="${W - 28}" height="${h}" rx="14" class="rf-box"/>` +
      `<text x="28" y="${y + 20}" class="rf-title">${title}</text>` +
      (sub ? `<text x="${W - 28}" y="${y + 20}" text-anchor="end" class="rf-sub">${sub}</text>` : "");
    const stack = (y, list) => list.map((op, i) => pill(cx - 80, y + i * 38, 160, op)).join("") +
      list.slice(1).map((_, i) => `<line x1="${cx}" y1="${y + i * 38 + 30}" x2="${cx}" y2="${y + i * 38 + 38}" class="rf-line"/>`).join("");

    let y = 6, s = "";
    s += grid(cx - 29, y, true) + `<text x="${cx + 44}" y="${y + 34}" class="rf-label">plaintext</text>`;
    y += 60; s += down(y, y + 22); y += 22;
    s += pill(cx - 80, y, 160, "ark") + `<text x="${cx + 88}" y="${y + 19.5}" class="rf-sub">key 0</text>`;
    y += 30; s += down(y, y + 22); y += 22;
    const loopH = 32 + 4 * 38;
    s += box(y, loopH, "Rounds 1 … N−1", "repeat 9, 11 or 13×") + stack(y + 32, ["sub", "shift", "mix", "ark"]);
    s += `<path d="M${W - 30} ${y + loopH - 20} C ${W - 4} ${y + loopH - 20}, ${W - 4} ${y + 44}, ${W - 30} ${y + 44}" class="rf-loop"/>` +
      `<path d="M${W - 25} ${y + 39} L${W - 31} ${y + 44} L${W - 25} ${y + 49}" class="rf-loop"/>`;
    y += loopH; s += down(y, y + 22); y += 22;
    const finH = 32 + 3 * 38;
    s += box(y, finH, "Final round", "no MixColumns") + stack(y + 32, ["sub", "shift", "ark"]);
    y += finH; s += down(y, y + 22); y += 22;
    s += grid(cx - 29, y, false) + `<text x="${cx + 44}" y="${y + 34}" class="rf-label">ciphertext</text>`;
    y += 64;
    fig.innerHTML = `<svg viewBox="0 0 ${W} ${y}" role="img" aria-label="AES: plaintext, AddRoundKey, N−1 rounds of SubBytes, ShiftRows, MixColumns and AddRoundKey, a final round without MixColumns, ciphertext">${s}</svg>`;
  }

  /* ---------------------------------------------------------------- in-site Back button */
  const trail = [];            // pages visited inside the site, so Back never leaves it
  let current = null;
  function updateBack() {
    const b = $("#back-btn");
    if (!b) return;
    b.hidden = current === "welcome" || current === "home";  // not on the cover page or Learn AES
    b.title = `Back to ${NAMES[trail[trail.length - 1] || "welcome"] || "the previous page"}`;
  }
  function goBack() {
    const prev = trail.pop() || "welcome";
    current = null;            // don't push the page we are leaving
    location.hash = `#${prev}`;
  }

  function show() {
    const page = (location.hash || "#welcome").slice(1);
    if (page === "install") {                                  // "Get the app" links: open the help, stay on the page
      history.replaceState(null, "", `#${current || "welcome"}`);
      installApp();
      if (current) return;
    }
    const known = ["welcome", "tool", "news", "resources", "account"].concat(LEARN.map((x) => x[0]));
    const p = known.includes(page) ? page : "welcome";
    if (current && current !== p) trail.push(current);
    if (trail.length > 50) trail.shift();
    current = p;
    updateBack();
    const group = p === "welcome" ? "welcome" : p === "tool" ? "use" : p === "news" ? "news" : p === "resources" ? "resources" : p === "account" ? "account" : "learn";
    document.body.dataset.group = group;
    $("#subnav").hidden = group !== "learn";
    $$(".page").forEach((s) => s.classList.toggle("active", s.id === `page-${p}`));
    $$(".subnav a").forEach((a) => a.classList.toggle("active", a.dataset.page === p));
    $$(".primary-nav a").forEach((a) => a.classList.toggle("active", a.dataset.group === group));
    document.title = p === "welcome" ? "AES Modes of Operation · encrypt, decrypt and learn" : `${NAMES[p]} · AES Modes of Operation`;
    cover(p === "welcome");
    syncKeyInputs();
    if (!started[p] && App.pages[p] && App.pages[p].run) { started[p] = true; App.pages[p].run(); }
    window.scrollTo({ top: 0 });
  }

  /* ---------------------------------------------------------------- light / dark */
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    const b = $("#theme-btn");
    b.innerHTML = icon(t === "dark" ? "sun" : "moon");
    b.title = t === "dark" ? "Switch to light mode" : "Switch to dark mode";
    const meta = $("#theme-color");
    if (meta) meta.content = t === "dark" ? "#15171c" : "#f2f3f7";
  }
  function setupTheme() {
    applyTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    $("#theme-btn").addEventListener("click", () => {
      const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem("aes.theme", t); } catch (e) { /* storage unavailable */ }
      applyTheme(t);
    });
  }

  /* ---------------------------------------------------------------- install as an app (iPhone / Android / desktop) */
  let deferredInstall = null;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function setupInstall() {
    const btn = $("#install-btn");
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
    if (standalone) { btn.hidden = true; $$('a.cf[href="#install"]').forEach((a) => (a.hidden = true)); return; }  // already the app
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e; });
    window.addEventListener("appinstalled", () => { btn.hidden = true; toast("Installed: open AES Modes from your home screen"); });
  }
  async function installApp() {
    if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; return; }
    showInstallHelp(isIOS);
  }
  function showInstallHelp(ios) {
    let d = $("#install-help");
    if (!d) {
      d = el("div", { id: "install-help", class: "sheet-modal", role: "dialog", "aria-modal": "true" },
        el("div", { class: "sheet-card" },
          el("button", { class: "icon-btn round close", type: "button", "aria-label": "Close", html: icon("x"), onclick: () => (d.hidden = true) }),
          el("img", { src: "static/icons/icon-192.png", alt: "", width: 64, height: 64 }),
          el("h3", {}, "Install AES Modes"),
          el("ol", { html: ios
            ? "<li>Tap the <b>Share</b> button in Safari's toolbar.</li><li>Choose <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. The app opens full screen and works offline.</li>"
            : "<li><b>Android (Chrome):</b> menu <b>⋮</b> → <b>Install app</b> or <b>Add to Home screen</b>.</li><li><b>Computer (Chrome or Edge):</b> the install icon at the right of the address bar, or menu → <b>Install AES Modes</b>.</li><li><b>iPhone / iPad (Safari):</b> <b>Share</b> → <b>Add to Home Screen</b>.</li>" }),
          el("p", { class: "muted small" }, "Once installed it opens full screen, like an app, and works offline.")));
      d.addEventListener("click", (e) => { if (e.target === d) d.hidden = true; });
      document.body.append(d);
    }
    d.hidden = false;
  }

  /* ---------------------------------------------------------------- cover page: falling hex + a live AES line */
  const COVER = [   // real AES-128 results (key 2b7e1516…), computed with aesmodes
    ["2b7e1516 28aed2a6 abf71588 09cf4f3c", "Meet me at 5pm!!", "70441ff2fd745f547f5b88525a592645"],
    ["2b7e1516 28aed2a6 abf71588 09cf4f3c", "Attack at dawn!!", "01a5003c8309b3c592a825db3fe88df3"],
    ["54686174 73206d79 204b756e 67204675", "Two One Nine Two", "29c3505f571420f6402299b31a02d73a"],
    ["2b7e1516 28aed2a6 abf71588 09cf4f3c", "Hello, AES world", "6b18e5775afd9dbb23c3a9d96061caca"],
    ["2b7e1516 28aed2a6 abf71588 09cf4f3c", "Keep it secret!!", "749ad8e8c0a4379e6e2f77c8fe472714"],
  ];
  let coverOn = false, coverStarted = false;
  function cover(on) {
    coverOn = on;
    if (!on || coverStarted) return;
    coverStarted = true;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cv = $("#cover-bg"), g = cv.getContext("2d");
    const HEX = "0123456789abcdef";
    let cols = [], W = 0, H = 0, fs = 16;
    const size = () => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      fs = W < 600 ? 13 : 16;
      cols = Array.from({ length: Math.ceil(W / (fs * 1.6)) }, () => ({ y: Math.random() * H, v: 0.4 + Math.random() * 1.1 }));
    };
    size(); addEventListener("resize", size);
    const frame = () => {
      if (coverOn) {
        g.fillStyle = "rgba(14, 17, 30, 0.16)"; g.fillRect(0, 0, W, H);
        g.font = `${fs}px "JetBrains Mono", ui-monospace, monospace`;
        cols.forEach((c, i) => {
          const pair = HEX[(Math.random() * 16) | 0] + HEX[(Math.random() * 16) | 0];
          g.fillStyle = Math.random() < 0.06 ? "rgba(214, 220, 255, .95)" : (i % 3 ? "rgba(130, 145, 240, .55)" : "rgba(110, 214, 190, .5)");
          g.fillText(pair, i * fs * 1.6, c.y);
          c.y += fs * c.v * 0.55;
          if (c.y > H + 20) { c.y = -20 - Math.random() * 200; c.v = 0.4 + Math.random() * 1.1; }
        });
      }
      if (!reduce) requestAnimationFrame(frame);
    };
    g.fillStyle = "#0e111e"; g.fillRect(0, 0, W, H);
    if (reduce) { for (let k = 0; k < 60; k++) { coverOn = true; frame(); } coverOn = on; } else requestAnimationFrame(frame);

    // the terminal: type the plaintext, then scramble into the real ciphertext
    let n = 0;
    const pt = $("#cv-pt"), ct = $("#cv-ct"), key = $("#cv-key");
    const step = () => {
      if (!coverOn) { setTimeout(step, 800); return; }
      const [k, p, c] = COVER[n++ % COVER.length];
      key.textContent = k; pt.textContent = ""; ct.textContent = "";
      let i = 0;
      const type = setInterval(() => {
        pt.textContent = p.slice(0, ++i);
        if (i >= p.length) {
          clearInterval(type);
          let t = 0;
          const scr = setInterval(() => {
            t++;
            const done = Math.floor(t / 2);
            ct.textContent = c.slice(0, done) + Array.from({ length: Math.max(0, 32 - done) }, () => HEX[(Math.random() * 16) | 0]).join("");
            if (done >= 32) { clearInterval(scr); ct.textContent = c; setTimeout(step, 2600); }
          }, 35);
        }
      }, reduce ? 0 : 55);
    };
    setTimeout(step, 600);
  }

  document.addEventListener("DOMContentLoaded", () => {
    setupTheme();
    setupInstall();
    Object.values(App.pages).forEach((pg) => pg.init && pg.init());
    homeDiagram();
    $("#back-btn").addEventListener("click", goBack);
    $("#install-btn").addEventListener("click", (e) => { e.preventDefault(); installApp(); });
    window.addEventListener("hashchange", show);
    show();
    api("/api/version").then((v) => {
      $("#version").textContent = `· v${v.version}`;
    }).catch(() => {});
  });
})();
