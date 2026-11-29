/* assistant.js - the AES Assistant: ask a question, get the answer from this site's lessons.
   It is the retrieval half of a RAG system, done entirely in the browser: the knowledge
   base (kb.js + the mode facts in guide.js + the quiz explanations) is ranked with BM25
   against the question, and the best passage is shown with a link to its lesson.
   No AI service, no API key, nothing sent anywhere, and it works offline. */
"use strict";

const Assistant = (() => {
  /* ---------------------------------------------------------------- text -> search terms */
  const STOP = new Set("a an the is are was were be been do does did i you me my we it its of to in on for and or with what which how why when where who can could should would will this that these those there their about from as at by into than then so if not no yes please tell explain".split(" "));
  const PHRASES = [
    [/electronic code ?book/g, "ecb"], [/cipher block chaining/g, "cbc"], [/cipher feedback/g, "cfb"],
    [/output feedback/g, "ofb"], [/counter mode/g, "ctr"], [/initiali[sz]ation vector|initial vector/g, "iv"],
    [/\bnonce\b/g, "iv counter"], [/advanced encryption standard/g, "aes"], [/key schedule/g, "keyexpansion"],
    [/key expansion/g, "keyexpansion"], [/s-box|s box/g, "sbox"], [/mix columns/g, "mixcolumns"],
    [/shift rows/g, "shiftrows"], [/sub bytes/g, "subbytes"], [/add round key/g, "addroundkey"],
    [/round keys?/g, "roundkey"], [/\bgcm\b/g, "gcm authenticated"], [/\bsafe\b|\bsecure\b/g, "secure"],
  ];
  const stem = (w) => w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w;
  function terms(text) {
    let s = " " + String(text).toLowerCase().replace(/<[^>]+>/g, " ") + " ";
    PHRASES.forEach(([re, to]) => { s = s.replace(re, " " + to + " "); });
    return s.replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w && (w.length > 1 || w === "i") && !STOP.has(w)).map(stem);
  }

  /* ---------------------------------------------------------------- the knowledge base */
  let docs = null, df = null, avg = 0;
  function build() {
    const entries = KB.slice();
    if (window.MODE_GUIDE) {
      for (const [m, g] of Object.entries(MODE_GUIDE)) {
        entries.push({ t: `${m}: ${g.name}`, q: `${m} ${g.name} ${g.short} what is ${m} how does ${m} work`, go: "#modes",
          a: `<b>${m} (${g.name})</b>: ${g.hint} <a href="#modes">See it block by block</a>.` });
        entries.push({ t: `${m}: pros and cons`, q: `${m} advantages disadvantages pros cons good bad when use avoid weakness`, go: "#compare",
          a: `<b>${m}</b> advantages: ${g.pros.slice(0, 3).join("; ")}. Disadvantages: ${g.cons.slice(0, 3).join("; ")}. <b>Use for:</b> ${g.use}` });
      }
    }
    const quiz = App.pages.quiz && App.pages.quiz.questions;
    (quiz || []).forEach((x) => entries.push({ t: x.q, q: x.q + " " + x.a[x.c], a: `${x.a[x.c]}. ${x.why}`, go: x.link, weight: 0.75 }));
    docs = entries.map((e) => {
      const tf = new Map();
      const add = (txt, w) => terms(txt).forEach((t) => tf.set(t, (tf.get(t) || 0) + w));
      add(e.t, 3); add(e.q, 2); add(e.a, 1);
      let len = 0; tf.forEach((v) => (len += v));
      return { e, tf, len };
    });
    df = new Map();
    docs.forEach((d) => d.tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1)));
    avg = docs.reduce((s, d) => s + d.len, 0) / docs.length;
  }

  /* BM25 ranking */
  function search(question) {
    if (!docs) build();
    const q = [...new Set(terms(question))], N = docs.length, k1 = 1.4, b = 0.7;
    return docs.map((d) => {
      let score = 0;
      for (const t of q) {
        const f = d.tf.get(t); if (!f) continue;
        const idf = Math.log(1 + (N - df.get(t) + 0.5) / (df.get(t) + 0.5));
        score += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / avg));
      }
      return { e: d.e, score: score * (d.e.weight || 1) };
    }).filter((r) => r.score > 0).sort((a, b2) => b2.score - a.score);
  }

  /* ---------------------------------------------------------------- the chat panel */
  const SUGGEST = ["Why is ECB insecure?", "Which mode should I use?", "What is an IV?", "How do I encrypt a file?"];
  const PAGE = { "#home": "Overview", "#aes": "How AES works", "#keys": "Key expansion", "#modes": "Modes of operation",
    "#lab": "Experiments", "#compare": "Compare modes", "#quiz": "Quiz", "#resources": "Videos & courses",
    "#tool": "Encrypt & Decrypt", "#news": "News" };
  let panel, log, input;

  function bubble(who, node) {
    const b = el("div", { class: `as-msg ${who}` }, node);
    log.append(b);
    log.scrollTop = log.scrollHeight;
    return b;
  }
  function chips(list) {
    return el("div", { class: "as-chips" }, list.map((t) => el("button", { type: "button", onclick: () => ask(t) }, t)));
  }

  function answer(question) {
    const hits = search(question);
    const best = hits[0];
    if (!best || best.score < 1.2) {
      return el("div", {},
        el("p", { html: "I couldn't find that in the lessons. I know about AES, its rounds and keys, the five modes, IVs, padding, and how to use this site. Try one of these:" }),
        chips(SUGGEST));
    }
    const go = best.e.go;
    const related = hits.slice(1).filter((h) => h.score > best.score * 0.45 && h.e.t !== best.e.t).slice(0, 2).map((h) => h.e.t);
    return el("div", {},
      el("p", { class: "as-t" }, best.e.t),
      el("p", { html: best.e.a }),
      go ? el("a", { class: "as-go", href: go, onclick: () => { if (innerWidth < 700) toggle(false); } }, `Open: ${PAGE[go] || "lesson"} →`) : null,
      related.length ? el("div", {}, el("span", { class: "as-rel" }, "Related"), chips(related)) : null);
  }

  function ask(text) {
    const q = String(text || "").trim();
    if (!q) return;
    bubble("me", el("span", {}, q));                 // user text is shown as text, never as HTML
    input.value = "";
    const typing = bubble("bot", el("span", { class: "as-typing" }, el("i"), el("i"), el("i")));
    setTimeout(() => { typing.remove(); bubble("bot", answer(q)); }, 280);
  }

  function toggle(open) {
    const show = open === undefined ? panel.hidden : open;
    panel.hidden = !show;
    $("#as-fab").classList.toggle("open", show);
    if (show) setTimeout(() => input.focus(), 50);
  }

  function init() {
    const fab = el("button", { id: "as-fab", class: "as-fab", type: "button", "aria-label": "Ask the AES Assistant",
      html: `${icon("chat")}<span>Ask AES</span>`, onclick: () => toggle() });
    input = el("input", { id: "as-input", type: "text", placeholder: "Ask anything about AES…", autocomplete: "off", "aria-label": "Your question" });
    log = el("div", { class: "as-log", role: "log", "aria-live": "polite" });
    panel = el("section", { id: "as-panel", class: "as-panel", hidden: true, "aria-label": "AES Assistant" },
      el("header", {},
        el("span", { class: "as-av", html: icon("sparkle") }),
        el("div", {}, el("b", {}, "AES Assistant"), el("small", {}, "Answers from this site's lessons")),
        el("button", { class: "icon-btn round", type: "button", "aria-label": "Close", html: icon("x"), onclick: () => toggle(false) })),
      log,
      el("form", { class: "as-form", onsubmit: (e) => { e.preventDefault(); ask(input.value); } },
        input, el("button", { class: "as-send", type: "submit", "aria-label": "Send", html: icon("send") })));
    document.body.append(fab, panel);
    bubble("bot", el("div", {}, el("p", { html: "Hi! Ask me anything about AES or the five modes, for example:" }), chips(SUGGEST)));
    addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) toggle(false); });
  }

  return { init, search, ask, terms };
})();

document.addEventListener("DOMContentLoaded", () => Assistant.init());
