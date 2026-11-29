/* main.js - page switching and start-up. */
"use strict";

(() => {
  const started = {};

  function homeDiagram() {
    const d = $("#home-rounds");
    if (!d || d.childElementCount) return;
    const tag = (cls, t) => el("span", { class: `op-tag ${cls}` }, t);
    const arrow = () => el("span", { class: "arrow" }, "→");
    d.append(
      el("span", { class: "box" }, "plaintext"), arrow(), tag("op-ark", "AddRoundKey"), arrow(),
      el("span", { class: "loop", "data-label": "rounds 1 … Nr−1" }, tag("op-sub", "SubBytes"), tag("op-shift", "ShiftRows"), tag("op-mix", "MixColumns"), tag("op-ark", "AddRoundKey")),
      arrow(),
      el("span", { class: "loop", "data-label": "final round Nr" }, tag("op-sub", "SubBytes"), tag("op-shift", "ShiftRows"), tag("op-ark", "AddRoundKey")),
      arrow(), el("span", { class: "box" }, "ciphertext"));
  }

  /* "Use AES" is one page (the tool); "Learn AES" is the numbered path */
  const LEARN = [["home", "Start here"], ["aes", "1 · Inside AES"], ["keys", "2 · Key expansion"],
    ["modes", "3 · Modes of operation"], ["lab", "4 · Experiments"], ["compare", "5 · Compare modes"], ["quiz", "6 · Quiz"]];

  /* a "Next" link at the bottom of each learning page that doesn't have one */
  function nextLinks() {
    LEARN.forEach(([id], i) => {
      const sec = $(`#page-${id}`), nxt = LEARN[i + 1];
      if (!sec || !nxt || $(".next-hint", sec)) return;
      sec.append(el("p", { class: "next-hint" }, "Next: ", el("a", { href: `#${nxt[0]}` }, `${nxt[1]} →`)));
    });
  }

  function show() {
    const page = (location.hash || "#tool").slice(1);
    const known = ["tool"].concat(LEARN.map((x) => x[0]));
    const p = known.includes(page) ? page : "tool";
    const group = p === "tool" ? "use" : "learn";
    document.body.dataset.group = group;
    $("#subnav").hidden = group !== "learn";
    $$(".page").forEach((s) => s.classList.toggle("active", s.id === `page-${p}`));
    $$(".subnav a").forEach((a) => a.classList.toggle("active", a.dataset.page === p));
    $$(".primary-nav a").forEach((a) => a.classList.toggle("active", a.dataset.group === group));
    const name = p === "tool" ? "Encrypt & Decrypt" : LEARN.find((x) => x[0] === p)[1].replace(/^\d · /, "");
    document.title = `${name} · AES Modes · EECE 455/632`;
    syncKeyInputs();
    if (!started[p] && App.pages[p] && App.pages[p].run) { started[p] = true; App.pages[p].run(); }
    window.scrollTo({ top: 0 });
  }

  document.addEventListener("DOMContentLoaded", () => {
    Object.values(App.pages).forEach((pg) => pg.init && pg.init());
    homeDiagram();
    nextLinks();
    window.addEventListener("hashchange", show);
    show();
    api("/api/version").then((v) => {
      $("#version").textContent = `· aesmodes v${v.version} · ` +
        (App.backend === "browser" ? "running in your browser (Pyodide)" : "running on the local Python server");
    }).catch(() => {});
  });
})();
