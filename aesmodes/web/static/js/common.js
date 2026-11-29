/* common.js - helpers shared by every page.
   All cryptography happens on the Python side (aesmodes/); this file only
   talks to the server and draws things. */
"use strict";

const App = {
  pages: {},
  state: {
    key: localStorage.getItem("aes.key") || "2b7e151628aed2a6abf7158809cf4f3c",
  },
  setKey(k) {
    this.state.key = k.trim();
    try { localStorage.setItem("aes.key", this.state.key); } catch (e) { /* storage unavailable */ }
  },
};

/* ------------------------------------------------------------ server calls */
/* The app can run in two ways, with exactly the same Python code behind it:
     "server"  - started with `python -m aesmodes.web`; requests go to the Flask server.
     "browser" - the web version (GitHub Pages); there is no server, so the browser
                 loads Python (Pyodide) and runs aesmodes/api.py itself.
   The choice is made automatically: if /api/version answers, a server is running. */
const PYODIDE_BASE = "static/vendor/pyodide/";

App.ready = (async () => {
  try {
    const r = await fetch("api/version", { cache: "no-store" });
    const ct = r.headers.get("content-type") || "";
    if (r.ok && ct.includes("json")) { App.backend = "server"; return; }
  } catch (e) { /* no server: fall through to the in-browser version */ }
  App.backend = "browser";
  await startPyodide();
})();

async function startPyodide() {
  const overlay = document.getElementById("py-loading");
  const step = (t) => { const s = document.getElementById("py-loading-step"); if (s) s.textContent = t; };
  if (overlay) overlay.hidden = false;
  try {
    step("Downloading the engine…");
    await new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = PYODIDE_BASE + "pyodide.js"; s.onload = ok;
      s.onerror = () => fail(new Error("Could not load Pyodide."));
      document.head.append(s);
    });
    const py = await loadPyodide({ indexURL: PYODIDE_BASE });
    step("Almost ready…");
    py.FS.mkdirTree("/home/pyodide/aesmodes");
    const list = await fetch("py/aesmodes/files.json", { cache: "no-cache" });   // written by tools/build_site.py
    if (!list.ok) throw new Error("Could not load the list of Python files.");
    for (const f of await list.json()) {
      const res = await fetch(`py/aesmodes/${f}`, { cache: "no-cache" });
      if (!res.ok) throw new Error(`Could not load ${f}.`);
      py.FS.writeFile(`/home/pyodide/aesmodes/${f}`, await res.text());
    }
    py.runPython(`
import json, sys
sys.path.insert(0, "/home/pyodide")
from aesmodes.api import handle
def _js_handle(method, path, body_json):
    status, data = handle(method, path, json.loads(body_json) if body_json else {})
    return json.dumps({"status": status, "data": data})
`);
    App.pyHandle = py.globals.get("_js_handle");
    if (overlay) overlay.hidden = true;
  } catch (err) {
    step(`Sorry, Python could not start in this browser: ${err.message}`);
    throw err;
  }
}

async function api(path, body) {
  await App.ready;
  if (App.backend === "browser") {
    await new Promise((r) => setTimeout(r, 0));        // let the page repaint before Python runs
    const out = JSON.parse(App.pyHandle(body === undefined ? "GET" : "POST", path,
      body === undefined ? "" : JSON.stringify(body)));
    if (out.status >= 400) throw new Error(out.data.error || `Request failed (${out.status}).`);
    return out.data;
  }
  const opts = body === undefined ? {} : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  };
  const res = await fetch(path.replace(/^\//, ""), opts);
  let data;
  try { data = await res.json(); } catch (e) { throw new Error("The server returned an invalid response."); }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status}).`);
  return data;
}

/* ------------------------------------------------------------ DOM helpers */
/* a line icon from the sprite at the top of index.html */
const icon = (name) => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "html") n.innerHTML = v;
    else if (k === "style" && typeof v === "object") Object.assign(n.style, v);
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return n;
}

function showError(id, err) {
  const box = document.getElementById(id);
  if (!box) return;
  if (err) { box.textContent = err.message || String(err); box.hidden = false; }
  else box.hidden = true;
}

/* segmented control: returns getter, calls onChange(value) */
function segmented(id, onChange) {
  const root = document.getElementById(id);
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    $$("button", root).forEach((x) => x.classList.toggle("on", x === b));
    onChange && onChange(b.dataset.v);
  });
  return {
    get: () => $("button.on", root).dataset.v,
    set: (v) => $$("button", root).forEach((x) => x.classList.toggle("on", x.dataset.v === v)),
  };
}

/* ------------------------------------------------------------ math */
function tex(src, display = false) {
  const span = el("span");
  if (window.katex) {
    katex.render(src, span, { displayMode: display, throwOnError: false });
  } else {
    span.textContent = src;
  }
  return span;
}
function texHTML(src, display = false) {
  return window.katex ? katex.renderToString(src, { displayMode: display, throwOnError: false }) : src;
}

/* ------------------------------------------------------------ bytes */
const hexBytes = (h) => (h.match(/../g) || []);
const shortHex = (h) => (h.length > 16 ? h.slice(0, 8) + "…" + h.slice(-8) : h);
const groupHex = (h) => hexBytes(h).join(" ");
const toBin = (b) => parseInt(b, 16).toString(2).padStart(8, "0");

/* pastel color for a byte value: the hue follows the value, so equal bytes share a color */
function byteColor(b) {
  const v = typeof b === "string" ? parseInt(b, 16) : b;
  const hue = Math.round((v * 360) / 256 + 200) % 360;
  /* lightness comes from the theme (style.css: --cell-*), so dark mode recolours live */
  return { bg: `hsl(${hue} var(--cell-s) var(--cell-l))`, fg: `hsl(${hue} var(--cellfg-s) var(--cellfg-l))` };
}

/* 4x4 state matrix (list of rows of hex strings) */
function matrix(m, opts = {}) {
  const box = el("div", { class: "matrix" + (opts.size ? " " + opts.size : "") });
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const v = m[r][c];
      const col = byteColor(v);
      const cell = el("div", {
        class: "cell" + (opts.onClick ? " clickable" : ""),
        style: { background: col.bg, color: col.fg },
        title: opts.size === "tiny" ? undefined : `row ${r}, column ${c}: 0x${v}`,
      }, opts.size === "tiny" ? "" : v);
      cell.dataset.r = r; cell.dataset.c = c;
      if (opts.sel && opts.sel[0] === r && opts.sel[1] === c) cell.classList.add("sel");
      if (opts.col !== undefined && opts.col !== c) cell.classList.add("dim");
      if (opts.onClick) cell.addEventListener("click", () => opts.onClick(r, c));
      if (opts.onHover) cell.addEventListener("mouseenter", () => opts.onHover(r, c));
      box.append(cell);
    }
  }
  if (!opts.label) return box;
  return el("div", { class: "mat-wrap" }, el("div", { class: "mat-label", html: opts.label }), box);
}

function opArrow(label) {
  return el("div", { class: "op-arrow" }, el("span", { class: "ar" }, "→"), el("span", { html: label || "" }));
}

/* parse a counter / hex convenience */
function cleanHex(s) { return (s || "").replace(/\s+/g, "").replace(/^0x/i, "").toLowerCase(); }

/* ------------------------------------------------------------ key sizes */
/* AES-128 / 192 / 256: key length -> Nk words, Nr rounds (FIPS-197 table) */
const KEY_SIZES = {
  128: { nk: 4, nr: 10, words: 44 },
  192: { nk: 6, nr: 12, words: 52 },
  256: { nk: 8, nr: 14, words: 60 },
};
/* example keys from NIST SP 800-38A / FIPS-197 Appendix A, one per size */
const EXAMPLE_KEYS = {
  128: "2b7e151628aed2a6abf7158809cf4f3c",
  192: "8e73b0f7da0e6452c810f32b809079e562f8ead2522c6b7b",
  256: "603deb1015ca71be2b73aef0857d77811f352c073b6108d72d9810a30914dff4",
};
function keyBits(hex) {
  const h = cleanHex(hex);
  if (!/^[0-9a-f]*$/.test(h)) return null;
  const bits = h.length * 4;
  return KEY_SIZES[bits] ? bits : null;
}

/* every key input gets a 128 | 192 | 256 selector and a short description;
   all key inputs on every page stay in sync. onChange runs when the key changes. */
function bindKeyInput(input, onChange) {
  input.value = App.state.key;
  const seg = el("div", { class: "seg small" },
    [128, 192, 256].map((b) => el("button", { "data-v": b, type: "button", title: `Use an example ${b}-bit key` }, `AES-${b}`)));
  const info = el("span", { class: "key-info" });
  const gen = el("button", { type: "button", class: "link-btn key-gen", title: "A new random key of the selected size",
    html: `${icon("shuffle")}Generate` });
  gen.addEventListener("click", (e) => {
    e.preventDefault();
    const bits = keyBits(App.state.key) || 128;
    const b = new Uint8Array(bits / 8); crypto.getRandomValues(b);
    App.setKey(Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""));
    syncKeyInputs();
    input.classList.add("flash"); setTimeout(() => input.classList.remove("flash"), 600);
    onChange && onChange();
  });
  const meta = el("div", { class: "key-meta" }, seg, gen, info);
  input.after(meta);
  const entry = { input, seg, info, onChange };
  seg.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    e.preventDefault();
    if (keyBits(App.state.key) === +b.dataset.v) return;
    App.setKey(EXAMPLE_KEYS[b.dataset.v]);
    syncKeyInputs();
    onChange && onChange();
  });
  input.addEventListener("input", () => updateKeyMeta(entry, input.value));
  input.addEventListener("change", () => { App.setKey(input.value); syncKeyInputs(); });
  App.keyInputs = (App.keyInputs || []).concat(entry);
  updateKeyMeta(entry, input.value);
}
function updateKeyMeta(entry, value) {
  const bits = keyBits(value);
  $$("button", entry.seg).forEach((x) => x.classList.toggle("on", +x.dataset.v === bits));
  const n = cleanHex(value).length;
  entry.info.classList.toggle("bad", !bits);
  entry.info.innerHTML = bits
    ? `${KEY_SIZES[bits].nk * 4}-byte key · <b>${KEY_SIZES[bits].nr} rounds</b> · ${KEY_SIZES[bits].words} key words`
    : `${n} hex digits: a key needs 32, 48 or 64`;
}
function syncKeyInputs() {
  (App.keyInputs || []).forEach((e) => {
    if (document.activeElement !== e.input) e.input.value = App.state.key;
    updateKeyMeta(e, e.input.value);
  });
}
