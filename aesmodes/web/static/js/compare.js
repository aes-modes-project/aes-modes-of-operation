/* compare.js - Learn page 5: the five modes compared.
   One card per mode (advantages, disadvantages, when to use it) and a small
   "which mode fits my needs?" helper. The facts come from guide.js. */
"use strict";

App.pages.compare = (() => {
  /* each requirement: which modes satisfy it (matches Table 3 and the tests) */
  const NEEDS = [
    { id: "parallel", q: "Encryption must run in parallel (fast on many cores)",
      ok: { ECB: true, CBC: false, CFB: false, OFB: false, CTR: true },
      why: { CBC: "each block waits for the previous ciphertext", CFB: "each block waits for the previous ciphertext", OFB: "each keystream block waits for the previous one" } },
    { id: "noerr", q: "A flipped bit on the channel must not damage other bits",
      ok: { ECB: false, CBC: false, CFB: false, OFB: true, CTR: true },
      why: { ECB: "a bit error garbles the whole block", CBC: "garbles a block and flips a bit in the next", CFB: "flips a bit and garbles the next block" } },
    { id: "enconly", q: "Only AES encryption is available (no inverse cipher in the hardware)",
      ok: { ECB: false, CBC: false, CFB: true, OFB: true, CTR: true },
      why: { ECB: "decryption uses the inverse cipher D_K", CBC: "decryption uses the inverse cipher D_K" } },
    { id: "random", q: "I need to decrypt one block in the middle without the others",
      ok: { ECB: true, CBC: true, CFB: true, OFB: false, CTR: true },
      why: { OFB: "the keystream must be generated from the start" } },
  ];
  const chosen = new Set();

  function init() {
    const cards = $("#cmp-cards");
    MODE_LIST.forEach((m) => {
      const g = MODE_GUIDE[m];
      cards.append(el("article", { class: "mode-card", id: `card-${m}`, style: `--c: var(--${m})` },
        el("header", {}, el("span", { class: `mode-chip m-${m}` }, m), el("h3", {}, g.name), el("p", { class: "muted" }, g.short)),
        el("p", { class: "mc-iv" }, el("b", {}, "Needs: "), g.needsIV),
        el("h4", { class: "pc-yes" }, "Advantages"), el("ul", { class: "pros" }, g.pros.map((t) => el("li", {}, t))),
        el("h4", { class: "pc-no" }, "Disadvantages"), el("ul", { class: "cons" }, g.cons.map((t) => el("li", {}, t))),
        el("p", { class: "mc-use" }, el("b", {}, "Used for: "), g.use),
        el("p", { class: "mc-use" }, el("b", {}, "Avoid for: "), g.avoid),
        el("div", { class: "mc-actions" },
          el("button", { class: "btn small primary", onclick: () => App.pages.tool.open({ operation: "encrypt", mode: m, data: "Meet me at the library at 5pm. Bring the notes!" }) }, `Try ${m} →`),
          el("a", { class: "btn small", href: "#modes", onclick: () => App.pages.modes.load({ mode: m, op: "encrypt", data: "Hello, AES modes! This message is longer than one block.", fmt: "text" }) }, "See it block by block"))));
    });

    const box = $("#picker-q");
    NEEDS.forEach((n) => {
      const cb = el("input", { type: "checkbox" });
      cb.addEventListener("change", () => { cb.checked ? chosen.add(n.id) : chosen.delete(n.id); renderPicker(); });
      box.append(el("label", { class: "pick" }, cb, el("span", {}, n.q)));
    });
    renderPicker();
  }

  function renderPicker() {
    const out = $("#picker-out");
    out.innerHTML = "";
    const needs = NEEDS.filter((n) => chosen.has(n.id));
    const fits = [];
    MODE_LIST.forEach((m) => {
      const fails = needs.filter((n) => !n.ok[m]).map((n) => n.why[m]);
      if (m === "ECB") fails.unshift("leaks patterns: identical blocks give identical ciphertext");
      const ok = !fails.length;
      if (ok) fits.push(m);
      out.append(el("div", { class: "pick-row " + (ok ? "fit" : "nofit") },
        el("span", { class: `mode-chip m-${m}` }, m),
        el("span", { class: "verdict" }, ok ? "✓ fits" : "✗"),
        el("span", { class: "reason" }, ok ? MODE_GUIDE[m].short : fails.join("; "))));
    });
    $("#picker-sum").innerHTML = fits.length
      ? `<b>Good choices:</b> ${fits.join(", ")}.` + (fits.includes("CTR") ? " In practice CTR is the usual pick, inside an authenticated mode such as AES-GCM." : "")
      : "<b>No single mode meets all of these.</b> Drop a requirement, or use CTR with a separate error-correcting code.";
  }

  /* scroll to one mode's card (from links on other pages) */
  function focus(m) {
    setTimeout(() => {
      const c = $(`#card-${m}`); if (!c) return;
      c.scrollIntoView({ behavior: "smooth", block: "center" });
      c.classList.remove("glow"); void c.offsetWidth; c.classList.add("glow");
    }, 150);
  }

  return { init, focus };
})();
