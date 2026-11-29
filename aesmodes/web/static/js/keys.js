/* keys.js - page 2: the AES key schedule (128-, 192- and 256-bit keys), word by word. */
"use strict";

App.pages.keys = (() => {
  let words = null;
  let sel = 4;
  /* the player: walks through the words one by one, like a slideshow */
  const P = { on: false, building: false, timer: null, speed: 1 };
  const SPEEDS = { slow: 1.7, normal: 1, fast: 0.45 };

  function init() {
    bindKeyInput($("#keys-key"), () => run());
    $("#keys-run").addEventListener("click", () => run(true));
    $("#keys-key").addEventListener("keydown", (e) => { if (e.key === "Enter") run(true); });
    addEventListener("keydown", (e) => {
      if (location.hash !== "#keys" || !words || /input|textarea/i.test(document.activeElement.tagName)) return;
      if (e.key === "ArrowRight") { e.preventDefault(); stop(); go(sel + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); stop(); go(sel - 1); }
      else if (e.key === " ") { e.preventDefault(); P.on ? stop() : play(); }
    });
  }

  /* ---------------------------------------------------------------- player */
  function go(i) {
    if (!words) return;
    sel = Math.max(0, Math.min(words.length - 1, i));
    renderGrid(); renderDetail(); renderPlayer();
    const box = $(`#keys-grid .kw[title="w${sel}"]`);
    if (box && innerWidth > 900) box.scrollIntoView({ block: "nearest" });
  }
  function delay() {
    const w = words[sel];
    return (w.kind === "g" || w.kind === "h" ? 4200 : 2000) * P.speed;
  }
  function tick() {
    if (!P.on) return;
    if (location.hash !== "#keys") { stop(); return; }   // left the page
    if (sel >= words.length - 1) { stop(); P.building = false; renderGrid(); renderPlayer(); return; }
    go(sel + 1);
    P.timer = setTimeout(tick, delay());
  }
  function play() {
    if (!words) return;
    if (sel >= words.length - 1) { sel = words[0].nk; P.building = true; go(sel); }
    P.on = true; renderPlayer();
    clearTimeout(P.timer); P.timer = setTimeout(tick, delay());
  }
  function stop() { P.on = false; clearTimeout(P.timer); renderPlayer(); }
  function renderPlayer() {
    let bar = $("#keys-player");
    if (!bar) {
      const b = (id, label, title, fn) => el("button", { type: "button", class: "btn small", id, title, html: label, onclick: fn });
      const speed = el("div", { class: "seg small", id: "keys-speed" },
        ["slow", "normal", "fast"].map((v) => el("button", { type: "button", "data-v": v, class: v === "normal" ? "on" : "",
          onclick: (e) => { P.speed = SPEEDS[v]; $$("#keys-speed button").forEach((x) => x.classList.toggle("on", x === e.currentTarget)); } }, v)));
      bar = el("div", { id: "keys-player", class: "keys-player" },
        b("kp-first", "⏮", "First computed word", () => { stop(); P.building = true; go(words[0].nk); }),
        b("kp-prev", "◀", "Previous word (←)", () => { stop(); go(sel - 1); }),
        b("kp-play", "", "Play / pause (space)", () => (P.on ? stop() : play())),
        b("kp-next", "▶", "Next word (→)", () => { stop(); go(sel + 1); }),
        b("kp-last", "⏭", "Last word", () => { stop(); P.building = false; go(words.length - 1); }),
        el("span", { id: "kp-pos", class: "muted" }), speed);
      $("#page-keys .keys-layout").before(bar);
    }
    $("#kp-play").innerHTML = P.on ? "❚❚ Pause" : "▶ Play";
    $("#kp-play").classList.toggle("primary", !P.on);
    if (words) $("#kp-pos").innerHTML = `<b>w<sub>${sel}</sub></b> of ${words.length - 1} · round key K<sub>${Math.floor(sel / 4)}</sub>`;
  }

  async function run(autoplay = false) {
    App.setKey($("#keys-key").value); syncKeyInputs();
    showError("keys-error", null);
    try { words = (await api("/api/keys", { key: App.state.key })).keyExpansion; }
    catch (err) { showError("keys-error", err); return; }
    const nk = words[0].nk;
    if (autoplay) { stop(); sel = nk; P.building = true; }
    else if (sel >= words.length || sel < nk) sel = nk;   // first computed word
    renderLead();
    renderGrid();
    renderDetail();
    renderPlayer();
    if (autoplay) play();
  }

  function renderLead() {
    const nk = words[0].nk, n = words.length, nr = n / 4 - 1, bits = nk * 32;
    $("#keys-count").textContent = n;
    $("#keys-lead").innerHTML =
      `Your ${bits}-bit key grows into <b>${nr + 1} round keys</b>, one for each round. Press <b>▶ Play</b> to watch it word by word, or click any word.`;
  }

  function renderGrid() {
    const g = $("#keys-grid");
    g.innerHTML = "";
    const nk = words[0].nk;
    for (let r = 0; r < words.length / 4; r++) {
      g.append(el("div", { class: "rk", html: `<i>K</i><sub>${r}</sub>` }));
      for (let j = 0; j < 4; j++) {
        const i = 4 * r + j, wd = words[i];
        let cls = "kw" + (wd.kind === "g" ? " g" : wd.kind === "h" ? " h" : "");
        if (i === sel) cls += " sel";
        if (P.building && i > sel) cls += " future";          // not computed yet while the player builds it
        if (sel >= nk && i === sel - 1) cls += " src1";
        if (sel >= nk && i === sel - nk) cls += " src2";
        const box = el("div", { class: cls, title: `w${i}` }, P.building && i > sel ? "········" : wd.word,
          el("small", {}, wd.kind === "key" ? `w${i} · key` : `w${i}`));
        box.addEventListener("click", () => { stop(); P.building = false; sel = i; renderGrid(); renderDetail(); renderPlayer(); });
        g.append(box);
      }
    }
    if (!$("#keys-legend")) g.after(el("p", { id: "keys-legend", class: "pad-legend", style: { marginTop: "10px" }, html:
        '<span><i style="background:var(--soft);border:1px solid var(--rule)"></i>XOR only</span>' +
        '<span><i style="background:var(--key-bg)"></i>uses RotWord, SubWord, Rcon</span>' +
        '<span><i style="background:var(--sub-bg)"></i>AES-256 extra SubWord</span>' +
        '<span><i style="background:var(--xor-bg)"></i>previous word</span>' +
        '<span><i style="background:var(--ark-bg)"></i>word N<sub>k</sub> back</span>' }));
  }

  const wordCol = (hex, label, color) => el("div", { class: "wcol" },
    el("div", { class: "wl", html: label }),
    el("div", { class: "wbytes" }, hexBytes(hex).map((b) => {
      const c = color ? { bg: color[0], fg: color[1] } : byteColor(b);
      return el("div", { class: "cell", style: { background: c.bg, color: c.fg } }, b);
    })));
  const wop = (html) => el("div", { class: "wop", html: `<span class="ar">→</span>${html}` });
  const sym = (s) => el("div", { class: "op-symbol" }, s);
  const PREV = ["var(--xor-bg)", "var(--xor)"], BACK = ["var(--ark-bg)", "var(--ark)"];

  function renderDetail() {
    const d = $("#keys-detail");
    d.innerHTML = "";
    const w = words[sel], nk = w.nk, bits = nk * 32;
    const W = (i) => `<i>w</i><sub>${i}</sub>`;
    d.append(el("h2", { html: `<span class="secnum">2.2</span>How ${W(sel)} is made <span class="size-badge">AES-${bits}</span>` }));
    if (w.kind === "key") {
      d.append(el("p", { html: `The first ${nk} words are the key itself: ${W(sel)} is key bytes ${4 * sel} to ${4 * sel + 3}.` }),
        el("div", { class: "word-chain" }, wordCol(w.word, W(sel))));
    } else if (w.kind === "xor") {
      d.append(el("p", { html: `Because ${sel} is not a multiple of <i>N</i><sub>k</sub> = ${nk}${nk === 8 ? " (and not 4 more than one)" : ""}, the rule is simple: XOR the previous word with the word ${nk} positions back.` }),
        tex(`w_{${sel}} = w_{${sel - 1}} \\oplus w_{${sel - nk}}`, true),
        el("div", { class: "word-chain" },
          wordCol(w.prev, W(sel - 1), PREV), sym("⊕"), wordCol(w.back, W(sel - nk), BACK), sym("="), wordCol(w.word, W(sel))));
    } else if (w.kind === "h") {
      d.append(el("p", { html: `This step exists <b>only in AES-256</b>. Because the key is 8 words long, every 8-word group gets an extra non-linear step in the middle: when <i>i</i> mod 8 = 4, the previous word goes through <b>SubWord</b> (the S-box on each byte) before the XOR. There is no RotWord and no Rcon here.` }),
        tex(`w_{${sel}} = w_{${sel - 8}} \\oplus \\mathrm{SubWord}(w_{${sel - 1}})`, true),
        el("div", { class: "word-chain" },
          wordCol(w.prev, W(sel - 1), PREV), wop("SubWord"), wordCol(w.sub, "S-box"),
          sym("⊕"), wordCol(w.back, W(sel - 8), BACK), sym("="), wordCol(w.word, W(sel))));
    } else {
      const rc = w.rcon_index;
      d.append(el("p", { html: `${sel} is a multiple of <i>N</i><sub>k</sub> = ${nk}, so the previous word first goes through the function <i>g</i>:` }),
        tex(`w_{${sel}} = w_{${sel - nk}} \\oplus g(w_{${sel - 1}}), \\quad g(w) = \\mathrm{SubWord}(\\mathrm{RotWord}(w)) \\oplus \\mathrm{Rcon}_{${rc}}`, true),
        el("div", { class: "word-chain" },
          wordCol(w.prev, W(sel - 1), PREV),
          wop("RotWord"), wordCol(w.rot, "rotated"),
          wop("SubWord"), wordCol(w.sub, "S-box"),
          sym("⊕"), wordCol(w.rcon, `Rcon<sub>${rc}</sub>`, ["var(--key-bg)", "var(--key)"]),
          sym("="), wordCol(w.temp, `<i>g</i>(${W(sel - 1)})`)),
        el("div", { class: "word-chain" },
          wordCol(w.temp, `<i>g</i>(${W(sel - 1)})`), sym("⊕"), wordCol(w.back, W(sel - nk), BACK), sym("="), wordCol(w.word, W(sel))),
        el("ul", {},
          el("li", { html: "<b>RotWord</b> moves the bytes up by one: [a<sub>0</sub>, a<sub>1</sub>, a<sub>2</sub>, a<sub>3</sub>] → [a<sub>1</sub>, a<sub>2</sub>, a<sub>3</sub>, a<sub>0</sub>]." }),
          el("li", { html: "<b>SubWord</b> passes each byte through the same S-box used by SubBytes." }),
          el("li", { html: `<b>Rcon</b> (round constant) XORs the first byte with <i>x</i><sup>${rc - 1}</sup> in GF(2<sup>8</sup>): <code>01 02 04 08 10 20 40 80 1b 36</code>. AES-${bits} uses the first ${Math.ceil((words.length - nk) / nk)} of them.` })));
    }
    d.append(el("p", { class: "why", html: "Why so complicated? If round keys were simple copies of the key, related-key and slide attacks would become possible. SubWord adds non-linearity and Rcon breaks the symmetry between rounds. AES-256's extra SubWord keeps the longer key schedule from being too linear." }));
  }

  return { init, run };
})();
