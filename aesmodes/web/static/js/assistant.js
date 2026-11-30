/* assistant.js - the AES Assistant: ask a question, get the answer from this site's lessons.

   It is a RAG system (retrieval-augmented generation) that runs entirely in the browser:
   1. Retrieval: the knowledge base (kb.js + the mode facts in guide.js + the quiz
      explanations) is ranked with BM25 against the question.
   2. Generation (optional, "AI answers"): a small language model, Qwen3, runs on the
      visitor's device with WebLLM + WebGPU (llm-worker.js) and writes the answer from the
      best passages, citing the lessons they come from.
   Without AI answers (or on a browser without WebGPU) the best passage is shown as it is.
   No AI service, no API key, nothing is sent anywhere. */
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
    [/round keys?/g, "roundkey"], [/\bgcm\b/g, "gcm authenticated"], [/\bnot (?:secure|safe)\b|\bunsafe\b|\bunsecure\b/g, "insecure"],
    [/\bsafe\b|(?<!in)\bsecure\b/g, "secure"],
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

  /* ---------------------------------------------------------------- AI answers: Qwen3 in the browser */
  const WEBLLM = "https://esm.run/@mlc-ai/web-llm@0.2.84";
  const MODELS = [
    { id: "Qwen3-1.7B-q4f16_1-MLC", name: "Qwen3 1.7B", size: "about 1 GB", note: "better answers (recommended)" },
    { id: "Qwen3-0.6B-q4f16_1-MLC", name: "Qwen3 0.6B", size: "about 400 MB", note: "faster, for older devices" },
  ];
  const SYSTEM = [
    "You are the AES Assistant of the website \"AES Modes of Operation\", an educational site about AES",
    "(128, 192 and 256-bit keys) and the modes of operation ECB, CBC, CFB, OFB and CTR.",
    "Answer in the language of the question, in 2 to 6 short sentences of plain text (no markdown headings).",
    "Use the CONTEXT passages, taken from the site's lessons, as your source and stay consistent with them.",
    "In this project the IV is all zeros and padding is zeros followed by a pad-count byte, as its specification requires.",
    "If the context does not cover the question, you may answer from general cryptography knowledge only when you are sure,",
    "and say that it is not from the lessons. Never invent numbers, test vectors or ciphertexts.",
    "If the question is not about cryptography or this website, say that you can only help with AES and this site.",
  ].join(" ");
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* no storage */ } },
  };
  const AI = { state: "off", engine: null, worker: null, model: null, pct: 0, text: "", started: 0, history: [] };
  const plain = (html) => String(html).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

  async function startAI(model) {
    if (AI.state === "loading" || (AI.state === "ready" && AI.model === model)) return;
    if (!("gpu" in navigator)) { AI.state = "unsupported"; renderStatus(); return; }
    AI.state = "loading"; AI.model = model; AI.pct = 0; AI.text = "Starting…"; AI.started = Date.now(); renderStatus();
    const tick = setInterval(() => (AI.state === "loading" ? renderStatus() : clearInterval(tick)), 5000);
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) throw new Error("no-gpu");
      const webllm = await import(WEBLLM);
      if (AI.state !== "loading") return;                   // cancelled meanwhile
      const worker = new Worker(new URL("static/js/llm-worker.js", location.href), { type: "module" });
      AI.worker = worker;
      AI.engine = await webllm.CreateWebWorkerMLCEngine(worker, model.id, {
        initProgressCallback: (r) => { AI.pct = Math.round((r.progress || 0) * 100); AI.text = r.text || ""; renderStatus(); },
      });
      if (AI.state !== "loading") return;
      AI.state = "ready"; store.set("aes.ai", model.id); renderStatus();
      bubble("bot", el("p", { html: `<b>AI answers are on.</b> ${model.name} now runs on your device and writes answers from the lessons. Ask me anything.` }));
    } catch (err) {
      console.warn("AI answers:", err);
      if (AI.state !== "loading") return;
      AI.state = err && err.message === "no-gpu" ? "unsupported" : "error"; AI.engine = null; renderStatus();
    }
  }
  function stopAI() {
    if (AI.engine && AI.engine.unload) AI.engine.unload().catch(() => {});
    if (AI.worker) AI.worker.terminate();
    AI.engine = null; AI.worker = null; AI.state = "off"; AI.history = []; store.set("aes.ai", null); renderStatus();
  }

  /* the line under the header: off / loading 42% / on / not supported */
  function renderStatus() {
    const bar = $("#as-ai");
    if (!bar) return;
    bar.innerHTML = "";
    const btn = (label, fn, cls = "") => el("button", { type: "button", class: `as-ai-btn ${cls}`, onclick: fn }, label);
    if (AI.state === "off") {
      bar.append(el("span", { html: `${icon("sparkle")}<b>AI answers</b> (beta): a small model on your device` }), btn("Turn on", showAISetup, "on"));
    } else if (AI.state === "loading") {
      const secs = (Date.now() - AI.started) / 1000;
      const slow = secs > 60 && AI.pct < 3;
      bar.append(el("span", {}, `Loading ${AI.model.name}… ${AI.pct}%`), btn("Cancel", stopAI),
        el("div", { class: "as-prog" }, el("i", { style: `width:${AI.pct}%` })),
        el("small", { class: "as-ai-sub" }, slow
          ? "The download is very slow on this connection (the model comes from Hugging Face). You can keep asking: answers come from the lessons meanwhile, or try later on a faster network."
          : (AI.text || "").replace(/\s+/g, " ").slice(0, 110)));
    } else if (AI.state === "ready") {
      bar.append(el("span", { html: `${icon("sparkle")}<b>AI answers on</b> · ${AI.model.name}, on this device` }), btn("Turn off", stopAI));
    } else if (AI.state === "unsupported") {
      bar.append(el("span", {}, "AI answers need WebGPU: use Chrome or Edge on a computer or Android. Answers come from the lessons."), btn("OK", () => { AI.state = "off"; renderStatus(); }));
    } else {
      bar.append(el("span", {}, "The AI model could not load (connection or memory). Answers come from the lessons."), btn("Try again", showAISetup));
    }
  }
  function showAISetup() {
    if (!("gpu" in navigator)) { AI.state = "unsupported"; renderStatus(); return; }
    bubble("bot", el("div", {},
      el("p", { html: "<b>AI answers</b> use <b>Qwen3</b>, a small open language model, running <b>on your device</b> (WebGPU): nothing you type leaves it. I first find the right passages in the lessons, then the model writes the answer from them (RAG)." }),
      el("p", { html: "It is a one-time download, kept by your browser for next time. Choose a model:" }),
      el("div", { class: "as-models" }, MODELS.map((m) => el("button", { type: "button", class: "as-model", onclick: () => startAI(m) },
        el("b", {}, m.name), el("span", {}, `${m.size} · ${m.note}`))))));
  }

  /* retrieval + generation: the model writes from the best passages, streamed into the bubble */
  async function aiAnswer(q) {
    const hits = search(q).slice(0, 3).filter((h, i) => i === 0 || h.score > 1);
    const context = hits.length
      ? hits.map((h, i) => `[${i + 1}] ${h.e.t}: ${plain(h.e.a)}`).join("\n")
      : "(no passage in the lessons matches this question)";
    const out = el("p", { class: "as-ai-text" });
    const box = el("div", {}, out);
    const b = bubble("bot", box);
    b.classList.add("ai");
    out.append(el("span", { class: "as-typing" }, el("i"), el("i"), el("i")));
    const messages = [{ role: "system", content: SYSTEM }, ...AI.history.slice(-4),
      { role: "user", content: `CONTEXT:\n${context}\n\nQUESTION: ${q}` }];
    let text = "";
    const chunks = await AI.engine.chat.completions.create({
      messages, stream: true, temperature: 0.3, max_tokens: 420, extra_body: { enable_thinking: false },
    });
    for await (const c of chunks) {
      text += (c.choices[0] && c.choices[0].delta && c.choices[0].delta.content) || "";
      out.textContent = text.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim() || "…";
      log.scrollTop = log.scrollHeight;
    }
    const final = text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    out.textContent = final;
    AI.history.push({ role: "user", content: q }, { role: "assistant", content: final });
    const pages = [...new Map(hits.filter((h) => h.e.go).map((h) => [h.e.go, h.e.t])).entries()];
    box.append(
      pages.length ? el("div", { class: "as-src" }, el("span", { class: "as-rel" }, "From the lessons"),
        el("div", { class: "as-chips" }, pages.map(([go, t]) => el("a", { href: go, class: "as-srcchip", title: t }, PAGE[go] || t)))) : null,
      el("small", { class: "as-note" }, `Written by ${AI.model.name} on your device from the lessons above; check them for details.`));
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
    if (AI.state === "ready" && AI.engine) {
      aiAnswer(q).catch((err) => { console.warn("AI answer failed:", err); bubble("bot", answer(q)); });
      return;
    }
    const typing = bubble("bot", el("span", { class: "as-typing" }, el("i"), el("i"), el("i")));
    setTimeout(() => {
      typing.remove(); bubble("bot", answer(q));
      if (AI.state === "loading") bubble("bot", el("small", { class: "as-note" }, `AI answers are still loading (${AI.pct}%); this answer comes straight from the lessons.`));
    }, 280);
  }

  function toggle(open) {
    const show = open === undefined ? panel.hidden : open;
    panel.hidden = !show;
    $("#as-fab").classList.toggle("open", show);
    if (show) setTimeout(() => input.focus(), 50);
    if (show && AI.state === "off") {                  // turned on before: load it again (from the browser's cache)
      const saved = MODELS.find((m) => m.id === store.get("aes.ai"));
      if (saved) startAI(saved);
    }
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
      el("div", { id: "as-ai", class: "as-ai" }),
      log,
      el("form", { class: "as-form", onsubmit: (e) => { e.preventDefault(); ask(input.value); } },
        input, el("button", { class: "as-send", type: "submit", "aria-label": "Send", html: icon("send") })));
    document.body.append(fab, panel);
    bubble("bot", el("div", {}, el("p", { html: "Hi! Ask me anything about AES or the five modes, for example:" }), chips(SUGGEST)));
    renderStatus();
    addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) toggle(false); });
  }

  return { init, search, ask, terms, MODELS, SYSTEM };
})();

document.addEventListener("DOMContentLoaded", () => Assistant.init());
