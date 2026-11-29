/* main.js - page switching, in-site Back / Previous / Next navigation, start-up. */
"use strict";

(() => {
  const started = {};

  /* "Use AES" is one page (the tool); "Learn AES" is the numbered path */
  const LEARN = [["home", "Overview"], ["aes", "1 · How AES works"], ["keys", "2 · Key expansion"],
    ["modes", "3 · Modes of operation"], ["lab", "4 · Experiments"], ["compare", "5 · Compare modes"],
    ["quiz", "6 · Quiz"]];
  const NAMES = Object.fromEntries([["tool", "Encrypt & Decrypt"], ["news", "AES news"], ["resources", "Videos & courses"]].concat(LEARN.map(([id, n]) => [id, n.replace(/^\d · /, "")])));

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

  /* ---------------------------------------------------------------- Previous / Next on every learning page */
  function pagers() {
    LEARN.forEach(([id], i) => {
      const sec = $(`#page-${id}`);
      if (!sec || $(".pager", sec)) return;
      const prev = LEARN[i - 1], next = LEARN[i + 1];
      sec.append(el("nav", { class: "pager", "aria-label": "Lesson navigation" },
        prev ? el("a", { class: "pg prev", href: `#${prev[0]}` }, el("small", {}, "Previous"), `← ${prev[1]}`) : el("span"),
        next ? el("a", { class: "pg next", href: `#${next[0]}` }, el("small", {}, "Next"), `${next[1]} →`)
             : el("a", { class: "pg next", href: "#tool" }, el("small", {}, "Done?"), "Try it: Encrypt & Decrypt →")));
    });
  }

  /* ---------------------------------------------------------------- in-site Back button */
  const trail = [];            // pages visited inside the site, so Back never leaves it
  let current = null;
  function updateBack() {
    const b = $("#back-btn");
    if (!b) return;
    b.hidden = !trail.length || current === "tool";       // never on the main page
    if (trail.length) b.title = `Back to ${NAMES[trail[trail.length - 1]] || "previous page"}`;
  }
  function goBack() {
    const prev = trail.pop();
    if (!prev) return;
    current = null;            // don't push the page we are leaving
    location.hash = `#${prev}`;
  }

  function show() {
    const page = (location.hash || "#tool").slice(1);
    const known = ["tool", "news", "resources"].concat(LEARN.map((x) => x[0]));
    const p = known.includes(page) ? page : "tool";
    if (current && current !== p) trail.push(current);
    if (trail.length > 50) trail.shift();
    current = p;
    updateBack();
    const group = p === "tool" ? "use" : p === "news" ? "news" : p === "resources" ? "resources" : "learn";
    document.body.dataset.group = group;
    $("#subnav").hidden = group !== "learn";
    $$(".page").forEach((s) => s.classList.toggle("active", s.id === `page-${p}`));
    $$(".subnav a").forEach((a) => a.classList.toggle("active", a.dataset.page === p));
    $$(".primary-nav a").forEach((a) => a.classList.toggle("active", a.dataset.group === group));
    document.title = `${NAMES[p]} · AES Modes of Operation`;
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
  function setupInstall() {
    const btn = $("#install-btn");
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    if (standalone) return;                                   // already running as the installed app
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
    let deferred = null;
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; btn.hidden = false; });
    window.addEventListener("appinstalled", () => { btn.hidden = true; toast("Installed: open AES Modes from your home screen"); });
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (ios) btn.hidden = false;                              // Safari has no install prompt: show how to do it
    btn.addEventListener("click", async () => {
      if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; btn.hidden = true; return; }
      showInstallHelp(ios);
    });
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
            : "<li>Open the browser menu <b>⋮</b>.</li><li>Choose <b>Install app</b> or <b>Add to Home screen</b>.</li><li>Confirm. The app opens in its own window and works offline.</li>" })));
      d.addEventListener("click", (e) => { if (e.target === d) d.hidden = true; });
      document.body.append(d);
    }
    d.hidden = false;
  }

  document.addEventListener("DOMContentLoaded", () => {
    setupTheme();
    setupInstall();
    Object.values(App.pages).forEach((pg) => pg.init && pg.init());
    homeDiagram();
    pagers();
    $("#back-btn").addEventListener("click", goBack);
    window.addEventListener("hashchange", show);
    show();
    api("/api/version").then((v) => {
      $("#version").textContent = `· v${v.version}`;
    }).catch(() => {});
  });
})();
