/* main.js - page switching, in-site Back / Previous / Next navigation, start-up. */
"use strict";

(() => {
  const started = {};

  /* "Use AES" is one page (the tool); "Learn AES" is the numbered path */
  const LEARN = [["home", "Overview"], ["aes", "1 · How AES works"], ["keys", "2 · Key expansion"],
    ["modes", "3 · Modes of operation"], ["lab", "4 · Experiments"], ["compare", "5 · Compare modes"],
    ["quiz", "6 · Quiz"], ["resources", "7 · Videos & courses"]];
  const NAMES = Object.fromEntries([["tool", "Encrypt & Decrypt"]].concat(LEARN.map(([id, n]) => [id, n.replace(/^\d · /, "")])));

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
        const hue = plain ? 208 : (r * 97 + c * 53 + 30) % 360;
        const light = plain ? 88 - ((r + c) % 2) * 4 : 80;
        g += `<rect x="${x + c * 15}" y="${y + r * 15}" width="13" height="13" rx="2.5" style="fill:hsl(${hue} 60% ${light}%)"/>`;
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
    b.hidden = !trail.length;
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
    const known = ["tool"].concat(LEARN.map((x) => x[0]));
    const p = known.includes(page) ? page : "tool";
    if (current && current !== p) trail.push(current);
    if (trail.length > 50) trail.shift();
    current = p;
    updateBack();
    const group = p === "tool" ? "use" : "learn";
    document.body.dataset.group = group;
    $("#subnav").hidden = group !== "learn";
    $$(".page").forEach((s) => s.classList.toggle("active", s.id === `page-${p}`));
    $$(".subnav a").forEach((a) => a.classList.toggle("active", a.dataset.page === p));
    $$(".primary-nav a").forEach((a) => a.classList.toggle("active", a.dataset.group === group));
    document.title = `${NAMES[p]} · AES Modes · EECE 455/632`;
    syncKeyInputs();
    if (!started[p] && App.pages[p] && App.pages[p].run) { started[p] = true; App.pages[p].run(); }
    window.scrollTo({ top: 0 });
  }

  document.addEventListener("DOMContentLoaded", () => {
    Object.values(App.pages).forEach((pg) => pg.init && pg.init());
    homeDiagram();
    pagers();
    $("#back-btn").addEventListener("click", goBack);
    window.addEventListener("hashchange", show);
    show();
    api("/api/version").then((v) => {
      $("#version").textContent = `· aesmodes v${v.version} · ` +
        (App.backend === "browser" ? "running in your browser (Pyodide)" : "running on the local Python server");
    }).catch(() => {});
  });
})();
