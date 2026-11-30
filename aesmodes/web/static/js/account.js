/* account.js - user accounts and an encrypted history, kept on this device.

   The website has no server (GitHub Pages), so accounts live in the browser:
     - Sign up: a random 16-byte salt is made and PBKDF2-SHA-256 (250 000 rounds)
       turns the password into a 256-bit AES key. The password itself is never stored.
     - The account record keeps only the salt and a short check value encrypted with
       that key; signing in works if the check decrypts (AES-GCM refuses a wrong key).
     - The history (messages, ciphertexts, keys, modes, files used) is one JSON list,
       encrypted with AES-256-GCM under the password key and saved in localStorage.
     - "Keep me signed in" stores the key in IndexedDB as a non-extractable CryptoKey,
       so the page can use it after a reload but no script can read its bytes.
   Nothing is sent anywhere. A forgotten password cannot be recovered. */
"use strict";

App.account = (() => {
  const ACCOUNTS = "aes.accounts", VAULT = "aes.vault.", ITER = 250000, MAX = 500;
  const CHECK = "aes-modes-account-ok";
  const enc = new TextEncoder(), dec = new TextDecoder();
  const S = { user: null, name: null, key: null, data: null };   // the signed-in user
  const listeners = [];

  /* ---------------------------------------------------------------- small helpers */
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const read = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const id = (name) => name.trim().toLowerCase();
  const supported = () => !!(window.crypto && crypto.subtle && window.indexedDB !== undefined);

  async function deriveKey(password, salt, iter = ITER) {
    const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function seal(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj)));
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function open(key, box) {
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, key, unb64(box.ct));
    return JSON.parse(dec.decode(pt));
  }

  /* ---------------------------------------------------------------- "keep me signed in" (IndexedDB) */
  function db() {
    return new Promise((ok, fail) => {
      const r = indexedDB.open("aes-account", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("session");
      r.onsuccess = () => ok(r.result);
      r.onerror = () => fail(r.error);
    });
  }
  async function sessionDo(fn) {
    try {
      const d = await db();
      return await new Promise((ok, fail) => {
        const tx = d.transaction("session", "readwrite"), st = tx.objectStore("session");
        const r = fn(st);
        tx.oncomplete = () => ok(r && r.result);
        tx.onerror = () => fail(tx.error);
      });
    } catch (e) { return null; }
  }
  const saveSession = (user, key) => sessionDo((st) => st.put({ user, key }, "current"));
  const loadSession = () => sessionDo((st) => st.get("current"));
  const clearSession = () => sessionDo((st) => st.delete("current"));

  /* ---------------------------------------------------------------- accounts */
  function checkName(name) {
    const n = (name || "").trim();
    if (!/^[A-Za-z0-9_.-]{3,24}$/.test(n)) throw new Error("Usernames are 3 to 24 letters, digits, dots, dashes or underscores.");
    return n;
  }

  async function signUp(name, password, remember = true) {
    if (!supported()) throw new Error("This browser can't create accounts (it has no Web Crypto). Try a recent Chrome, Edge, Firefox or Safari.");
    const n = checkName(name);
    if ((password || "").length < 8) throw new Error("Choose a password of at least 8 characters.");
    const all = read(ACCOUNTS, {});
    if (all[id(n)]) throw new Error(`The username “${n}” is already used on this device. Sign in instead.`);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey(password, salt);
    all[id(n)] = { name: n, salt: b64(salt), iter: ITER, check: await seal(key, CHECK), created: Date.now() };
    write(ACCOUNTS, all);
    await start(id(n), key, { save: true, entries: [] }, remember);
    await persist();
  }

  async function signIn(name, password, remember = true) {
    if (!supported()) throw new Error("This browser can't open accounts (it has no Web Crypto).");
    const acc = read(ACCOUNTS, {})[id(name || "")];
    const wrong = new Error("Wrong username or password.");
    if (!acc) throw wrong;
    const key = await deriveKey(password || "", unb64(acc.salt), acc.iter);
    try { if ((await open(key, acc.check)) !== CHECK) throw wrong; } catch (e) { throw wrong; }
    const box = read(VAULT + id(name), null);
    const data = box ? await open(key, box) : { save: true, entries: [] };
    await start(id(name), key, data, remember);
  }

  async function start(user, key, data, remember) {
    Object.assign(S, { user, key, data, name: read(ACCOUNTS, {})[user].name });
    if (remember) await saveSession(user, key); else await clearSession();
    emit();
  }

  async function signOut() {
    Object.assign(S, { user: null, name: null, key: null, data: null });
    await clearSession();
    emit();
  }

  async function deleteAccount() {
    if (!S.user) return;
    const all = read(ACCOUNTS, {});
    delete all[S.user]; write(ACCOUNTS, all);
    localStorage.removeItem(VAULT + S.user);
    await signOut();
  }

  async function resume() {
    const s = await loadSession();
    if (!s || !s.user || !s.key || !read(ACCOUNTS, {})[s.user]) return;
    try {
      const box = read(VAULT + s.user, null);
      const data = box ? await open(s.key, box) : { save: true, entries: [] };
      Object.assign(S, { user: s.user, key: s.key, data, name: read(ACCOUNTS, {})[s.user].name });
      emit();
    } catch (e) { await clearSession(); }
  }

  /* ---------------------------------------------------------------- the history */
  let saving = Promise.resolve();
  function persist() {
    if (!S.user) return saving;
    const user = S.user, key = S.key, data = S.data;
    saving = saving.then(async () => {
      try { localStorage.setItem(VAULT + user, JSON.stringify(await seal(key, data))); }
      catch (e) { toast && toast("Your history could not be saved: this device's storage is full."); }
    });
    return saving;
  }

  async function add(entry) {
    if (!S.user || !S.data.save) return null;
    const e = Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), t: Date.now() }, entry);
    for (const k of ["input", "output"]) if (typeof e[k] === "string" && e[k].length > 20000) e[k] = e[k].slice(0, 20000) + "…";
    S.data.entries.unshift(e);
    if (S.data.entries.length > MAX) S.data.entries.length = MAX;
    await persist(); emit("history");
    return e;
  }
  async function remove(entryId) {
    if (!S.user) return;
    S.data.entries = S.data.entries.filter((e) => e.id !== entryId);
    await persist(); emit("history");
  }
  async function clear() {
    if (!S.user) return;
    S.data.entries = [];
    await persist(); emit("history");
  }
  async function setSaving(on) {
    if (!S.user) return;
    S.data.save = !!on;
    await persist(); emit("history");
  }

  function emit(what = "user") { listeners.forEach((fn) => { try { fn(what); } catch (e) { /* keep going */ } }); }

  return {
    signUp, signIn, signOut, deleteAccount, resume, add, remove, clear, setSaving, supported,
    onChange: (fn) => listeners.push(fn),
    user: () => S.user && { id: S.user, name: S.name },
    saving: () => !!(S.user && S.data.save),
    entries: () => (S.user ? S.data.entries.slice() : []),
    exportJSON: () => JSON.stringify({ user: S.name, exported: new Date().toISOString(), entries: S.data ? S.data.entries : [] }, null, 2),
    count: () => Object.keys(read(ACCOUNTS, {})).length,
  };
})();

/* ================================================================ the "My account" page */
App.pages.account = (() => {
  const A = App.account;
  let mode = "in", filter = "all", query = "";

  const KIND = {
    text: ["message", "Message"], file: ["file", "File"], image: ["image", "Image"],
    video: ["video", "Video"], aes: ["layers", "How AES works"],
  };
  const short = (s, n = 90) => (s && s.length > n ? s.slice(0, n - 1) + "…" : s || "");
  function when(t) {
    const s = (Date.now() - t) / 1000;
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return new Date(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  }

  function init() {
    mode = A.count() ? "in" : "up";             // first visit on this device: show "Create account"
    A.onChange((what) => { topButton(); if (document.body.dataset.group === "account" || what === "user") render(); });
    topButton(); render();
    addEventListener("hashchange", () => { if (location.hash === "#account") render(); });
    A.resume();
  }

  function topButton() {
    const b = $("#acct-btn"); if (!b) return;
    const u = A.user();
    b.classList.toggle("signed", !!u);
    b.title = u ? `Signed in as ${u.name}: your history` : "Sign in or create an account";
    $(".nl", b).textContent = u ? u.name : "Sign in";
  }

  function render() {
    const root = $("#acct-root"); if (!root) return;
    root.innerHTML = "";
    root.append(A.user() ? historyView() : signInView());
  }

  /* ---------------------------------------------------------------- signed out */
  function signInView() {
    const up = mode === "up";
    const err = el("p", { class: "error", hidden: true });
    const name = el("input", { id: "acct-name", class: "t-input", autocomplete: "username", spellcheck: "false", placeholder: "e.g. nour" });
    const pass = el("input", { id: "acct-pass", class: "t-input", type: "password", autocomplete: up ? "new-password" : "current-password" });
    const pass2 = up ? el("input", { id: "acct-pass2", class: "t-input", type: "password", autocomplete: "new-password" }) : null;
    const keep = el("input", { type: "checkbox", id: "acct-keep", checked: true });
    const go = el("button", { class: "btn primary big", type: "submit", id: "acct-go" }, up ? "Create account" : "Sign in");
    const form = el("form", { class: "acct-form", novalidate: true },
      el("div", { class: "seg acct-tabs" },
        el("button", { type: "button", class: mode === "in" ? "on" : "", onclick: () => { mode = "in"; render(); } }, "Sign in"),
        el("button", { type: "button", class: up ? "on" : "", onclick: () => { mode = "up"; render(); } }, "Create account")),
      el("label", { class: "field" }, "Username", name),
      el("label", { class: "field" }, up ? "Password (at least 8 characters)" : "Password", pass),
      up ? el("label", { class: "field" }, "Repeat the password", pass2) : null,
      el("label", { class: "acct-keep" }, keep, " Keep me signed in on this device"),
      err, go);
    form.addEventListener("submit", async (e) => {
      e.preventDefault(); err.hidden = true;
      if (up && pass.value !== pass2.value) { err.textContent = "The two passwords are different."; err.hidden = false; return; }
      go.disabled = true; go.textContent = up ? "Creating…" : "Signing in…";
      try {
        await (up ? A.signUp(name.value, pass.value, keep.checked) : A.signIn(name.value, pass.value, keep.checked));
        toast(up ? `Welcome, ${A.user().name}! Your work is now saved, encrypted, on this device.` : `Signed in as ${A.user().name}`);
      } catch (ex) {
        err.textContent = ex.message; err.hidden = false;
        go.disabled = false; go.textContent = up ? "Create account" : "Sign in";
      }
    });
    return el("div", { class: "acct-grid" },
      el("div", { class: "paper acct-card" }, form),
      el("div", { class: "acct-how" },
        el("h2", {}, "Private by design"),
        el("ul", {},
          el("li", {}, el("b", {}, "Everything you encrypt or decrypt is saved: "), "the message, the ciphertext, the key, the mode and the files you used."),
          el("li", {}, el("b", {}, "Encrypted with AES-256: "), "the history is locked with a key made from your password (PBKDF2, 250 000 rounds). Your password is never stored."),
          el("li", {}, el("b", {}, "Stays on this device: "), "nothing is sent to any server, and it works offline. Each device has its own accounts."),
          el("li", {}, el("b", {}, "No recovery: "), "nobody can read your history without your password, so a forgotten password can't be reset."))));
  }

  /* ---------------------------------------------------------------- signed in */
  function historyView() {
    const u = A.user(), all = A.entries();
    const list = all.filter((e) => (filter === "all" || e.op === filter) &&
      (!query || [e.input, e.output, e.name, e.mode, e.kind].join(" ").toLowerCase().includes(query)));
    const save = el("input", { type: "checkbox", id: "acct-save", checked: A.saving(), onchange: (e) => A.setSaving(e.target.checked) });
    const search = el("input", { class: "t-input", id: "acct-search", placeholder: "Search your history…", value: query,
      oninput: (e) => { query = e.target.value.trim().toLowerCase(); const p = e.target.selectionStart; render(); const s = $("#acct-search"); s.focus(); s.setSelectionRange(p, p); } });
    const seg = el("div", { class: "seg small" }, ...[["all", "All"], ["encrypt", "Encrypted"], ["decrypt", "Decrypted"]].map(([v, l]) =>
      el("button", { type: "button", class: filter === v ? "on" : "", onclick: () => { filter = v; render(); } }, l)));

    const head = el("div", { class: "paper acct-head" },
      el("div", { class: "acct-who" },
        el("span", { class: "acct-avatar" }, u.name.slice(0, 1).toUpperCase()),
        el("div", {}, el("b", {}, u.name),
          el("span", { class: "muted" }, ` · ${all.length} saved item${all.length === 1 ? "" : "s"} · encrypted on this device`))),
      el("label", { class: "acct-keep" }, save, " Save my history"),
      el("div", { class: "acct-actions" },
        el("button", { class: "btn small", type: "button", id: "acct-export", disabled: !all.length, onclick: exportFile, html: icon("download") + "Export" }),
        el("button", { class: "btn small", type: "button", id: "acct-clear", disabled: !all.length,
          onclick: () => confirmThen("Delete your whole history? This can't be undone.", () => A.clear()) }, "Clear history"),
        el("button", { class: "btn small", type: "button", id: "acct-out", onclick: () => A.signOut().then(() => toast("Signed out")) }, "Sign out"),
        el("button", { class: "btn small danger", type: "button", id: "acct-delete",
          onclick: () => confirmThen(`Delete the account “${u.name}” and its history from this device? This can't be undone.`, () => A.deleteAccount().then(() => toast("Account deleted"))) }, "Delete account")));

    const items = el("ol", { class: "acct-list", id: "acct-list" }, ...list.map(row));
    const empty = !all.length
      ? el("div", { class: "acct-empty paper" }, el("p", {}, "Nothing saved yet."),
          el("p", { class: "muted" }, "Encrypt or decrypt something and it will appear here."),
          el("a", { class: "btn primary", href: "#tool" }, "Go to Encrypt & Decrypt"))
      : !list.length ? el("p", { class: "muted acct-none" }, "No saved items match.") : null;
    return el("div", {}, head, el("div", { class: "acct-bar" }, search, seg), empty, items);
  }

  function row(e) {
    const [ic, label] = KIND[e.kind] || KIND.text;
    const dec = e.op === "decrypt";
    const tags = [e.kind === "aes" ? "one block" : e.mode, e.bits ? `AES-${e.bits}` : null, e.mode === "CTR" && e.counter ? `counter ${short(e.counter, 12)}` : null].filter(Boolean);
    const files = e.kind !== "text" && e.kind !== "aes";
    const inLabel = files ? "File" : dec ? "Ciphertext" : "Message";
    const outLabel = files ? "Result" : dec ? "Message" : "Ciphertext";
    const outText = files ? `${e.outName || ""}${e.outBytes ? ` (${fmt(e.outBytes)})` : ""}` : e.output;
    const inText = files ? `${e.name || ""}${e.inBytes ? ` (${fmt(e.inBytes)})` : ""}` : e.input;
    return el("li", { class: "acct-item paper", "data-id": e.id },
      el("div", { class: "acct-item-top" },
        el("span", { class: "acct-kind", html: icon(ic) }),
        el("b", {}, `${dec ? "Decrypted" : "Encrypted"} · ${label}`),
        ...tags.map((t) => el("span", { class: "acct-tag" }, t)),
        el("span", { class: "muted acct-when" }, when(e.t))),
      el("div", { class: "acct-io" },
        el("span", { class: "acct-k" }, inLabel), el("code", { class: files || (!dec && e.inputFormat === "text") ? "plain" : "" }, short(inText)),
        el("span", { class: "acct-k" }, outLabel), el("code", { class: files || dec ? "plain" : "" }, short(outText)),
        el("span", { class: "acct-k" }, "Key"), el("code", {}, e.key || "")),
      el("div", { class: "acct-item-actions" },
        files ? null : el("button", { class: "link-btn", type: "button", onclick: () => reopen(e) }, e.kind === "aes" ? "Open in How AES works" : "Open again"),
        files ? null : el("button", { class: "link-btn", type: "button", onclick: (ev) => copyText(e.output, ev.currentTarget, "Result copied") }, "Copy result"),
        el("button", { class: "link-btn", type: "button", onclick: (ev) => copyText(e.key, ev.currentTarget, "Key copied") }, "Copy key"),
        el("button", { class: "link-btn acct-del", type: "button", onclick: () => A.remove(e.id) }, "Delete")));
  }

  const fmt = (n) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`;

  function reopen(e) {
    if (e.kind === "aes") { App.pages.aes.load(e.key, e.input, e.op, e.inputFormat); return; }
    App.pages.tool.open({ operation: e.op, data: e.input, mode: e.mode, key: e.key, counter: e.counter, format: e.inputFormat, run: false });
    toast("Loaded from your history: press " + (e.op === "decrypt" ? "Decrypt" : "Encrypt") + " to run it again");
  }

  function exportFile() {
    const url = URL.createObjectURL(new Blob([A.exportJSON()], { type: "application/json" }));
    const a = el("a", { href: url, download: `aes-history-${A.user().name}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast("Exported. Note: the exported file is not encrypted.");
  }

  /* a small in-page confirm (browser confirm() dialogs block the page) */
  function confirmThen(msg, fn) {
    const d = el("div", { class: "sheet-modal", id: "acct-confirm", role: "dialog", "aria-modal": "true" },
      el("div", { class: "sheet-card" },
        el("p", {}, msg),
        el("div", { class: "acct-actions" },
          el("button", { class: "btn", type: "button", onclick: () => d.remove() }, "Cancel"),
          el("button", { class: "btn primary danger", type: "button", id: "acct-confirm-yes", onclick: () => { d.remove(); fn(); } }, "Delete"))));
    d.addEventListener("click", (ev) => { if (ev.target === d) d.remove(); });
    document.body.append(d);
  }

  return { init, run: render, render };
})();
