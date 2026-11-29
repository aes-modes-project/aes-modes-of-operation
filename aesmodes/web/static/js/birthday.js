/* birthday.js - Experiments 4.4: the birthday attack simulator.
   All numbers come from aesmodes/birthday.py (through api.py); this file only draws. */
"use strict";

App.pages.birthday = (() => {
  const KEY_COLORS = { 128: "var(--sub)", 192: "var(--shift)", 256: "var(--mix)" };
  const fmt = (n) => Number(n).toLocaleString("en-US");
  const pct = (p) => `${(100 * p).toFixed(p < 0.01 ? 2 : 1)}%`;
  let pBits, aBits, aKey, nBits, nTrials;
  const runs = { 8: [], 16: [], 24: [] };      // paradox: samples needed in each run, per size

  function init() {
    if (!$("#bday")) return;
    segmented("bd-tab", (v) => $$(".bd-panel").forEach((p) => (p.hidden = p.dataset.p !== v)));
    pBits = segmented("bd-p-bits", () => showRuns());
    aBits = segmented("bd-a-bits");
    aKey = segmented("bd-a-key");
    nBits = segmented("bd-n-bits");
    nTrials = segmented("bd-n-trials");
    $("#bd-p-run").addEventListener("click", () => runParadox(1));
    $("#bd-p-run10").addEventListener("click", () => runParadox(10));
    $("#bd-a-run").addEventListener("click", runAES);
    $("#bd-n-run").addEventListener("click", runAnalysis);
    $("#bd-c-run").addEventListener("click", runCBC);
  }

  const busy = (box, text) => { box.innerHTML = `<p class="muted"><span class="spinner"></span> ${text}</p>`; };
  const fail = (box, err) => { box.innerHTML = ""; box.append(el("p", { class: "error-text" }, err.message)); };

  function stats(items) {
    return el("div", { class: "bd-stats" }, items.map(([label, value, note]) =>
      el("div", { class: "bd-stat" }, el("b", {}, value), el("span", {}, label), note ? el("small", {}, note) : null)));
  }

  /* ---------------------------------------------------------------- 1. paradox */
  let lastParadox = null;
  async function runParadox(times) {
    const box = $("#bd-p-out"), bits = +pBits.get();
    busy(box, "drawing random values…");
    try {
      for (let k = 0; k < times; k++) {
        lastParadox = await api("/api/birthday/paradox", { bits });
        runs[bits].push(lastParadox.samples);
      }
      showRuns();
    } catch (err) { fail(box, err); }
  }

  function showRuns() {
    const box = $("#bd-p-out"), bits = +pBits.get(), list = runs[bits];
    const r = lastParadox && lastParadox.bits === bits ? lastParadox : null;
    box.innerHTML = "";
    if (!r && !list.length) return;
    const space = 2 ** bits, expected = Math.sqrt(Math.PI * space / 2) + 2 / 3;
    if (r) {
      box.append(stats([
        ["draws until the first repeat", fmt(r.samples), `out of ${fmt(r.space)} possible values`],
        ["expected on average", `≈ ${fmt(r.expected)}`, `√(π/2 · 2^${bits})`],
        ["50% chance by", fmt(r.half), "draws"],
        ["chance of a repeat by now", pct(r.probabilityAtSamples), "in theory"],
      ]));
      const chips = el("div", { class: "bd-values" });
      if (r.offset > 0) chips.append(el("span", { class: "muted" }, `… ${fmt(r.offset)} earlier draws …`));
      r.values.forEach((v, k) => {
        const idx = k + r.offset, hit = idx === r.first || idx === r.second;
        chips.append(el("span", { class: "bd-v" + (hit ? " hit" : ""), title: `draw #${idx + 1}` }, v));
      });
      const firstShown = r.first >= r.offset;
      box.append(el("p", { html: `Value <code>${r.value}</code> came up at draw <b>#${fmt(r.first + 1)}</b> and again at draw <b>#${fmt(r.second + 1)}</b>${firstShown ? " (highlighted)" : ""}.` }), chips);
    }
    if (list.length) {
      const mean = list.reduce((a, b) => a + b, 0) / list.length;
      const max = Math.max(...list, expected);
      const bars = el("div", { class: "bd-runs" }, list.slice(-40).map((n) =>
        el("span", { style: `height:${Math.max(3, 70 * n / max)}px`, title: `${fmt(n)} draws` })));
      bars.append(el("i", { class: "bd-exp", style: `bottom:${70 * expected / max}px`, title: "expected" }));
      box.append(el("h4", {}, `Your ${bits}-bit runs`), bars,
        el("p", { class: "muted", html: `${list.length} run${list.length > 1 ? "s" : ""}, average <b>${fmt(mean.toFixed(1))}</b> draws; theory says ≈ ${fmt(expected.toFixed(1))} (the line). Compare with 2<sup>${bits}</sup> = ${fmt(space)}.` }));
    }
  }

  /* ---------------------------------------------------------------- 2. AES collisions */
  async function runAES() {
    const box = $("#bd-a-out"), bits = +aBits.get();
    busy(box, "encrypting blocks with AES…");
    let r;
    try { r = await api("/api/birthday/aes", { bits, keyBits: +aKey.get() }); } catch (err) { fail(box, err); return; }
    const hexDigits = bits / 4;
    const mark = (c) => `<code><mark class="bd-mark">${c.slice(0, hexDigits)}</mark>${c.slice(hexDigits)}</code>`;
    box.innerHTML = "";
    box.append(stats([
      ["blocks encrypted", fmt(r.samples), `AES-${r.keyBits}, random key`],
      ["expected on average", `≈ ${fmt(r.expected)}`, `for ${bits}-bit outputs`],
      ["2^b would be", fmt(r.space), "the naive guess"],
    ]));
    box.append(el("table", { class: "booktabs bd-table" },
      el("thead", {}, el("tr", {}, el("th", {}, "block"), el("th", {}, "plaintext"), el("th", {}, "ciphertext (first " + bits + " bits marked)"))),
      el("tbody", {}, [0, 1].map((k) => el("tr", {},
        el("td", {}, `#${fmt((k ? r.second : r.first) + 1)}`),
        el("td", { html: `<code>${r.plaintexts[k]}</code>` }),
        el("td", { html: mark(r.ciphertexts[k]) }))))));
    box.append(el("p", { class: "why", html:
      `The two plaintexts differ, and so do the full 128-bit ciphertexts (AES is a permutation: one key never maps two blocks to the same output). ` +
      `Only the first ${bits} bits, <code>${r.truncated}</code>, match. With full blocks the same search would need about 2<sup>64</sup> blocks.` }),
      el("p", { class: "muted small mono-wrap" }, `key: ${r.key}`));
  }

  /* ---------------------------------------------------------------- 3. analysis */
  async function runAnalysis() {
    const box = $("#bd-n-out"), bits = +nBits.get();
    const trials = { small: { 8: 300, 16: 80, 24: 12 }, large: { 8: 1000, 16: 250, 24: 40 } }[nTrials.get()][bits];
    const series = [];
    let res = null;
    for (const kb of [128, 192, 256]) {
      busy(box, `AES-${kb}: ${trials} experiments with ${bits}-bit outputs…`);
      try { res = await api("/api/birthday/analysis", { bits, trials, keySizes: [kb] }); } catch (err) { fail(box, err); return; }
      series.push(res.series[0]);
      draw(box, res, series, kb < 256);
    }
  }

  function draw(box, res, series, running) {
    box.innerHTML = "";
    const W = 640, H = 300, L = 46, R = 14, T = 14, B = 40;
    const xMax = res.grid[res.grid.length - 1];
    const x = (n) => L + (W - L - R) * n / xMax, y = (p) => T + (H - T - B) * (1 - p);
    const path = (vals, step) => vals.map((p, k) => {
      const X = x(res.grid[k]).toFixed(1), Y = y(p).toFixed(1);
      if (!k) return `M${X},${Y}`;
      return step ? `H${X}V${Y}` : `L${X},${Y}`;
    }).join("");
    let svg = `<svg viewBox="0 0 ${W} ${H}" class="bd-chart" role="img" aria-label="Collision probability: experiment and theory">`;
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      svg += `<line x1="${L}" x2="${W - R}" y1="${y(p)}" y2="${y(p)}" class="g"/><text x="${L - 6}" y="${y(p) + 4}" text-anchor="end">${p * 100}%</text>`;
    }
    const ticks = 5;
    for (let k = 0; k <= ticks; k++) {
      const n = Math.round(xMax * k / ticks);
      svg += `<text x="${x(n)}" y="${H - B + 16}" text-anchor="middle">${fmt(n)}</text>`;
    }
    svg += `<text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle" class="axis">blocks encrypted (n)</text>`;
    svg += `<line x1="${x(res.half)}" x2="${x(res.half)}" y1="${T}" y2="${H - B}" class="half"/><text x="${x(res.half) + 4}" y="${T + 12}" class="axis">50% at ${fmt(res.half)}</text>`;
    svg += `<path d="${path(res.theory, false)}" class="theory"/>`;
    series.forEach((s) => { svg += `<path d="${path(s.empirical, true)}" class="emp" style="stroke:${KEY_COLORS[s.keyBits]}"/>`; });
    svg += "</svg>";
    const legend = el("div", { class: "bd-legend" },
      el("span", { html: `<i class="theory"></i>theory` }),
      series.map((s) => el("span", { html: `<i style="background:${KEY_COLORS[s.keyBits]}"></i>AES-${s.keyBits}` })));
    box.append(el("div", { class: "bd-chart-wrap", html: svg }), legend);
    box.append(el("table", { class: "booktabs bd-table" },
      el("thead", {}, el("tr", {}, el("th", {}, "key size"), el("th", { class: "c" }, "trials"), el("th", { class: "c" }, "average blocks to a collision"), el("th", { class: "c" }, "median"))),
      el("tbody", {},
        series.map((s) => el("tr", {}, el("td", {}, `AES-${s.keyBits}`), el("td", { class: "c" }, res.trials), el("td", { class: "c" }, fmt(s.mean)), el("td", { class: "c" }, fmt(s.median)))),
        el("tr", { class: "muted" }, el("td", {}, "theory"), el("td", { class: "c" }, "–"), el("td", { class: "c" }, `≈ ${fmt(res.expected)}`), el("td", { class: "c" }, `≈ ${fmt(res.half)}`)))));
    box.append(running
      ? el("p", { class: "muted" }, el("span", { class: "spinner" }), " next key size…")
      : el("p", { class: "why", html:
        `All three key sizes follow the same curve. A longer key makes the <b>key</b> harder to guess, but collisions depend only on the <b>block size</b>: ` +
        `for real AES (128-bit blocks) the bound is about 2<sup>64</sup> blocks under one key for AES-128, AES-192 and AES-256 alike.` }));
  }

  /* ---------------------------------------------------------------- 4. CBC */
  async function runCBC() {
    const box = $("#bd-c-out");
    busy(box, "encrypting with CBC…");
    let r;
    try { r = await api("/api/birthday/cbc", { message: $("#bd-c-msg").value, key: App.state.key }); } catch (err) { fail(box, err); return; }
    const q = (t) => `“${t.replace(/ /g, "␣")}”`;
    box.innerHTML = "";
    box.append(stats([
      ["16-bit blocks", fmt(r.blocks), `IV ${r.iv}`],
      ["chance of a collision", pct(r.probability), `in ${fmt(r.blocks)} blocks`],
      ["first equal pair", `#${r.i + 1} = #${r.j + 1}`, `both C = ${r.c}`],
    ]));
    box.append(el("table", { class: "booktabs bd-table" },
      el("tbody", {},
        el("tr", {}, el("td", { html: "attacker sees C<sub>i−1</sub> ⊕ C<sub>j−1</sub>" }), el("td", { html: `<code>${r.prevI}</code> ⊕ <code>${r.prevJ}</code> = <code><b>${r.leak}</b></code>` })),
        el("tr", {}, el("td", { html: "the secret P<sub>i</sub> ⊕ P<sub>j</sub>" }), el("td", { html: `<code>${r.pI}</code> ⊕ <code>${r.pJ}</code> = <code><b>${r.leak}</b></code>  (${q(r.pIText)} and ${q(r.pJText)})` })),
        el("tr", {}, el("td", { html: "if P<sub>i</sub> is known" }), el("td", { html: `knowing ${q(r.pIText)} gives P<sub>j</sub> = ${q(r.recoveredJ)} without the key` })))));
    box.append(el("p", { class: "why", html:
      `The ciphertext alone revealed how two pieces of the secret relate. This is the idea of the Sweet32 attack (2016) on 64-bit block ciphers such as 3DES, ` +
      `where collisions appear after about 2<sup>32</sup> blocks (32 GB). AES has 128-bit blocks, which pushes the bound to 2<sup>64</sup> blocks, ` +
      `and real systems change keys long before that.` }));
  }

  return { init };
})();
