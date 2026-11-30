/* tool.js - the "Encrypt & Decrypt" page: the quick, practical side of the app.
   No theory here: pick a mode, use or generate a key, encrypt or decrypt.
   Small helpers make it fast to use: key generation, copy/paste buttons,
   "Decrypt this" (also on right-click), Hex/Base64, download, Ctrl+Enter.
   All cryptography still runs in the project's Python code via api(). */
"use strict";

/* ------------------------------------------------------------ byte format helpers */
const Bytes = {
  hexToB64(hex) {
    const h = cleanHex(hex);
    let s = "";
    for (let i = 0; i < h.length; i += 2) s += String.fromCharCode(parseInt(h.slice(i, i + 2), 16));
    return btoa(s);
  },
  b64ToHex(b64) {
    const s = atob((b64 || "").replace(/\s+/g, ""));
    return Array.from(s, (c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
  },
  /* "hex", "base64" or null for something that is neither */
  detect(s) {
    const t = (s || "").replace(/\s+/g, "").replace(/^0x/i, "");
    if (!t) return null;
    if (/^[0-9a-fA-F]+$/.test(t) && t.length % 2 === 0) return "hex";
    if (/^[A-Za-z0-9+/]+={0,2}$/.test(t) && t.length % 4 !== 1) return "base64";
    return null;
  },
  randomHex(nBytes) {
    const a = new Uint8Array(nBytes);
    crypto.getRandomValues(a);
    return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
  },
  utf8Len: (s) => new TextEncoder().encode(s).length,
};

async function copyText(text, btn, message) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) {                                   // older browsers / insecure context
    const t = el("textarea", { style: { position: "fixed", opacity: 0 } }); t.value = text;
    document.body.append(t); t.select(); document.execCommand("copy"); t.remove();
  }
  if (btn) {
    const old = btn.dataset.label || btn.textContent;
    btn.dataset.label = old; btn.textContent = "✓ Copied"; btn.classList.add("ok");
    setTimeout(() => { btn.textContent = old; btn.classList.remove("ok"); }, 1300);
  }
  toast(message || "Copied to clipboard");
}
async function readClipboard(target) {
  try { return await navigator.clipboard.readText(); }
  catch (e) {
    target && target.focus();
    toast("Your browser blocked clipboard access: press Ctrl+V (⌘V on Mac) to paste.");
    return null;
  }
}
function toast(msg) {
  let t = $("#toast");
  if (!t) { t = el("div", { id: "toast", role: "status" }); document.body.append(t); }
  t.textContent = msg; t.classList.add("show");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2200);
}

App.pages.tool = (() => {
  const store = {
    get(k, d) { try { return localStorage.getItem("aes.tool." + k) || d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("aes.tool." + k, v); } catch (e) { /* storage unavailable */ } },
  };
  const S = {
    mode: store.get("mode", "CBC"),
    key: store.get("key", null) || Bytes.randomHex(16),   // first visit: a fresh random AES-128 key
    auto: store.get("auto", "on") === "on",                 // auto copy & paste
    last: null,                    // last successful result (+ the settings that made it)
    outFmt: { encrypt: "hex", decrypt: "text" },   // chosen result format per operation
  };
  let op, inFmt, outFmt, kind;
  const F = { file: null, result: null };        // File mode: the chosen file and the last result
  const MAX_FILE = 25 * 1024 * 1024;
  const fmtBytes = (n) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`;

  /* ---------------------------------------------------------------- setup */
  function init() {
    op = segmented("t-op", (v) => { setOp(v); if (v === "decrypt" && kind.get() === "text") autoPaste(); });
    store.set("key", S.key);
    const auto = $("#t-auto");
    auto.checked = S.auto;
    auto.addEventListener("change", () => { S.auto = auto.checked; store.set("auto", S.auto ? "on" : "off"); });
    $("#t-key-example").addEventListener("click", () => {
      key.value = EXAMPLE_KEYS[128]; S.key = key.value; store.set("key", S.key); updateKey();
      toast("Example key loaded (the NIST test key)");
    });
    inFmt = segmented("t-in-fmt", () => { updateInInfo(); });
    kind = segmented("t-kind", setKind);
    const drop = $("#t-drop"), finput = $("#t-file");
    finput.addEventListener("change", () => finput.files[0] && chooseFile(finput.files[0]));
    ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
    drop.addEventListener("drop", (e) => e.dataTransfer.files[0] && chooseFile(e.dataTransfer.files[0]));
    $("#t-fout-save").addEventListener("click", saveFile);
    outFmt = segmented("t-out-fmt", (v) => { S.outFmt[S.last.operation] = v; renderOutput(); });

    const modes = $("#t-modes");
    MODE_LIST.forEach((m) => {
      const b = el("button", { type: "button", class: "t-mode", "data-m": m, style: `--c: var(--${m})` },
        el("b", {}, m), el("span", {}, MODE_GUIDE[m].tag));
      b.addEventListener("click", () => setMode(m));
      modes.append(b);
    });

    const key = $("#t-key");
    key.value = S.key;
    key.addEventListener("input", () => { S.key = cleanHex(key.value); store.set("key", S.key); updateKey(); });
    $("#t-bits").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (keyBits(key.value) !== +b.dataset.v) newKey(+b.dataset.v);
    });
    $("#t-gen").addEventListener("click", () => newKey(keyBits(key.value) || 128));
    $("#t-key-copy").addEventListener("click", (e) => copyText(cleanHex(key.value), e.currentTarget));
    $("#t-key-paste").addEventListener("click", async () => {
      const t = await readClipboard(key); if (t === null) return;
      key.value = cleanHex(t); key.dispatchEvent(new Event("input"));
    });
    $("#t-key-show").addEventListener("click", (e) => {
      const hidden = key.classList.toggle("masked");
      e.currentTarget.textContent = hidden ? "Show" : "Hide";
    });

    $("#t-ctr-rand").addEventListener("click", () => { $("#t-ctr").value = Bytes.randomHex(16); toast("Random initial counter set"); });
    $("#t-ctr-reset").addEventListener("click", () => { $("#t-ctr").value = "00000000000000000000000000000001"; });

    const inp = $("#t-in");
    inp.addEventListener("input", updateInInfo);
    inp.addEventListener("paste", () => setTimeout(autoDetectCipher, 0));
    $("#t-in-paste").addEventListener("click", async () => {
      const t = await readClipboard(inp); if (t === null) return;
      inp.value = t; autoDetectCipher(); updateInInfo(); inp.focus();
    });
    $("#t-in-clear").addEventListener("click", () => { inp.value = ""; updateInInfo(); hideOutput(); inp.focus(); });
    $("#t-in-example").addEventListener("click", () => {
      if (op.get() === "encrypt") { inFmt.set("text"); inp.value = "Meet me at the library at 5pm. Bring the notes!"; }
      else if (S.last && S.last.operation === "encrypt") { inp.value = S.last.output; inFmt.set("hex"); }
      else { toast("Encrypt something first, then use “Decrypt this”."); return; }
      updateInInfo();
    });

    $("#t-run").addEventListener("click", run);
    $("#t-swap").addEventListener("click", swap);
    $("#t-copy").addEventListener("click", (e) => copyText($("#t-out").value, e.currentTarget));
    $("#t-download").addEventListener("click", download);
    $("#t-next").addEventListener("click", useOutput);
    $("#t-share").addEventListener("click", (e) => copyText(shareText(), e.currentTarget));
    $("#t-explain").addEventListener("click", explain);
    $("#page-tool").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
    });

    setMode(S.mode); setOp("encrypt"); updateKey(); updateInInfo();
  }

  /* ---------------------------------------------------------------- settings */
  function setMode(m) {
    S.mode = m; store.set("mode", m);
    $$(".t-mode").forEach((b) => b.classList.toggle("on", b.dataset.m === m));
    const g = MODE_GUIDE[m];
    const hint = $("#t-mode-hint");
    hint.className = "t-hint" + (g.warn ? " warn" : "");
    hint.innerHTML = `${g.warn ? icon("warn") : ""}<b>${m} · ${g.name}.</b> ${g.hint} `;
    hint.append(el("a", { href: "#compare", onclick: () => App.pages.compare && App.pages.compare.focus(m) }, "Pros & cons →"));
    $("#t-iv-box").hidden = m === "ECB" || m === "CTR";
    $("#t-ctr-box").hidden = m !== "CTR";
    $("#t-ecb-box").hidden = m !== "ECB";
    $("#t-step3-title").textContent = m === "CTR" ? "Initial counter" : m === "ECB" ? "IV" : "Initial vector (IV)";
  }

  /* ---------------------------------------------------------------- Message | File */
  /* Message, or one of the file kinds: any File, an Image or a Video (all become .aesm files) */
  const KIND = {
    file: { accept: "", label: "Drop a file here, or <u>choose one</u>", sub: "Any file up to 25 MB: a PDF, a document, a zip…" },
    image: { accept: "image/*", label: "Drop an <b>image</b> here, or <u>choose one</u>", sub: "A photo or picture (JPG, PNG, GIF, WebP…), up to 25 MB" },
    video: { accept: "video/*", label: "Drop a <b>video</b> here, or <u>choose one</u>", sub: "A short video (MP4, WebM, MOV…), up to 25 MB. Large videos take a little while." },
  };
  const MIME = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", bmp: "image/bmp",
    svg: "image/svg+xml", avif: "image/avif", heic: "image/heic", mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm",
    mov: "video/quicktime", ogv: "video/ogg", mkv: "video/x-matroska" };
  const mimeOf = (name) => MIME[(name.split(".").pop() || "").toLowerCase()] || "";
  const urls = [];
  const blobURL = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
  function mediaEl(url, type) {
    if (type.startsWith("video/")) return el("video", { src: url, controls: true, playsinline: true, muted: true, preload: "metadata" });
    return el("img", { src: url, alt: "" });
  }
  function clearMedia() {
    $("#t-media").hidden = true;
    ["orig", "enc", "dec"].forEach((k) => ($(`#t-media-${k}`).hidden = true));
    $("#t-media-orig-box").innerHTML = ""; $("#t-media-dec-box").innerHTML = "";
    while (urls.length) URL.revokeObjectURL(urls.pop());
  }
  function b64Bytes(b64) {
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  /* the ciphertext bytes as RGB pixels: what an encrypted picture "looks like" */
  function drawNoise(bytes) {
    const c = $("#t-media-noise"), g = c.getContext("2d");
    const body = bytes.subarray(Math.min(64, bytes.length));
    const side = Math.max(8, Math.min(160, Math.floor(Math.sqrt(body.length / 3))));
    c.width = side; c.height = side;
    const img = g.createImageData(side, side);
    for (let i = 0; i < side * side; i++) {
      img.data[4 * i] = body[(3 * i) % body.length]; img.data[4 * i + 1] = body[(3 * i + 1) % body.length];
      img.data[4 * i + 2] = body[(3 * i + 2) % body.length]; img.data[4 * i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }

  function setKind(v) {
    kind.set(v);
    const file = v !== "text";
    $("#t-msg-box").hidden = file;
    $("#t-file-box").hidden = !file;
    $("#t-explain").hidden = file;
    $("#page-tool").classList.toggle("file-mode", file);
    F.file = null; $("#t-file").value = ""; $("#t-drop").classList.remove("has-file"); clearMedia();
    showError("t-error", null); hideOutput(); updateFileLabels();
  }

  function updateFileLabels() {
    const dec = op.get() === "decrypt";
    const k = KIND[kind.get()] || KIND.file;
    $("#t-file").accept = dec ? ".aesm" : k.accept;
    if (!F.file) {
      $("#t-file-label").innerHTML = dec ? "Drop an <b>.aesm</b> file here, or <u>choose one</u>" : k.label;
      $("#t-file-sub").textContent = dec
        ? (kind.get() === "file" ? "A file encrypted on this page. Use the same key." : `An encrypted ${kind.get()} (.aesm) from this page. Use the same key; it plays back here.`)
        : k.sub;
    }
  }

  function chooseFile(file) {
    if (file.size > MAX_FILE) { showError("t-error", new Error(`This file is ${fmtBytes(file.size)}; files up to 25 MB are supported.`)); return; }
    const dec = op.get() === "decrypt", kd = kind.get();
    const type = file.type || mimeOf(file.name);
    if (!dec && (kd === "image" || kd === "video") && !type.startsWith(kd + "/")) {
      showError("t-error", new Error(`That is not ${kd === "image" ? "an image" : "a video"}. Choose ${kd === "image" ? "an image" : "a video"} file, or use File for anything else.`));
      return;
    }
    F.file = file;
    clearMedia();
    if (!dec && (type.startsWith("image/") || type.startsWith("video/"))) {
      $("#t-media-orig-box").append(mediaEl(blobURL(file), type));
      $("#t-media-orig-cap").textContent = `Original ${type.startsWith("video/") ? "video" : "image"}`;
      $("#t-media-orig").hidden = false; $("#t-media").hidden = false;
    }
    $("#t-file-label").innerHTML = `<b>${file.name.replace(/[<>&]/g, "")}</b>`;
    $("#t-file-sub").textContent = `${fmtBytes(file.size)} · click to choose another`;
    $("#t-drop").classList.add("has-file");
    showError("t-error", null); hideOutput();
  }

  const readB64 = (file) => new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] || "");
    r.onerror = () => fail(new Error("The file could not be read."));
    r.readAsDataURL(file);
  });

  async function runFile(key) {
    const dec = op.get() === "decrypt";
    if (!F.file) { showError("t-error", new Error(dec ? "Choose the .aesm file to decrypt." : "Choose a file to encrypt.")); return; }
    const btn = $("#t-run"); btn.disabled = true; btn.classList.add("busy");
    $("#t-run").innerHTML = `${icon(dec ? "unlock" : "lock")}Working…`;
    try {
      const data = await readB64(F.file);
      const r = dec
        ? await api("/api/file/decrypt", { key, data })
        : await api("/api/file/encrypt", { key, data, mode: S.mode, name: F.file.name,
            counter: S.mode === "CTR" ? $("#t-ctr").value : null });
      F.result = Object.assign(r, { operation: dec ? "decrypt" : "encrypt" });
      if (dec) { setMode(r.mode); if (r.counter) $("#t-ctr").value = r.counter; }
      showFileOut();
      showMediaResult(r, dec);
      App.account && App.account.add({ kind: kind.get(), op: dec ? "decrypt" : "encrypt", mode: r.mode, bits: r.keyBits, key,
        counter: r.counter || null, name: F.file.name, inBytes: r.inBytes || F.file.size, outName: r.name, outBytes: r.outBytes });
    } catch (err) {
      showError("t-error", new Error(err.message + (dec ? " The key must be exactly the one used to encrypt the file." : "")));
      hideOutput();
    } finally {
      btn.disabled = false; btn.classList.remove("busy");
      $("#t-run").innerHTML = `${icon(dec ? "unlock" : "lock")}${dec ? "Decrypt" : "Encrypt"}`;
    }
  }

  function showMediaResult(r, dec) {
    if (dec) {
      const type = mimeOf(r.name);
      $("#t-media-enc").hidden = true;
      if (type.startsWith("image/") || type.startsWith("video/")) {
        $("#t-media-dec-box").innerHTML = "";
        $("#t-media-dec-box").append(mediaEl(blobURL(new Blob([b64Bytes(r.data)], { type })), type));
        $("#t-media-dec-cap").textContent = `Decrypted ${type.startsWith("video/") ? "video" : "image"}: ${r.name}`;
        $("#t-media-dec").hidden = false; $("#t-media").hidden = false;
      }
    } else if (kind.get() !== "file" || mimeOf(r.name.replace(/\.aesm$/, ""))) {
      drawNoise(b64Bytes(r.data));
      $("#t-media-enc").hidden = false; $("#t-media").hidden = false;
    }
  }

  function showFileOut() {
    const r = F.result, dec = r.operation === "decrypt";
    $("#t-fout").hidden = false;
    $("#t-fout-name").textContent = r.name;
    $("#t-fout-info").textContent = dec
      ? ` · ${fmtBytes(r.outBytes)} · decrypted with AES-${r.keyBits} ${r.mode}`
      : ` · ${fmtBytes(r.inBytes)} → ${fmtBytes(r.outBytes)} · AES-${r.keyBits} ${r.mode}`;
    $("#t-fout-note").textContent = dec
      ? "The mode, key size and counter were read from the file, and its tamper check passed."
      : "Keep your key: you need exactly the same key to decrypt this file. The mode and IV/counter are stored inside it.";
    $("#t-fout").classList.remove("pop"); void $("#t-fout").offsetWidth; $("#t-fout").classList.add("pop");
  }

  function saveFile() {
    const r = F.result; if (!r) return;
    const bytes = b64Bytes(r.data);
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
    const a = el("a", { href: url, download: r.name }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function setOp(v) {
    op.set(v);
    const dec = v === "decrypt";
    $("#page-tool").classList.toggle("decrypting", dec);
    $("#t-in-label").textContent = dec ? "Ciphertext to decrypt" : "Message to encrypt";
    $("#t-in").placeholder = dec ? "Paste the ciphertext here (hex or Base64)…" : "Type or paste your message here…";
    $("#t-in").classList.toggle("mono", dec);
    $("#t-in-fmt").innerHTML = dec
      ? '<button data-v="hex" class="on">Hex</button><button data-v="base64">Base64</button>'
      : '<button data-v="text" class="on">Text</button><button data-v="hex">Hex</button>';
    $("#t-run").innerHTML = dec ? `${icon("unlock")}Decrypt` : `${icon("lock")}Encrypt`;
    if (dec) autoDetectCipher();
    F.file = null; $("#t-file").value = ""; $("#t-drop").classList.remove("has-file"); clearMedia(); updateFileLabels();
    hideOutput(); updateInInfo();
  }

  function newKey(bits) {
    const k = $("#t-key");
    k.value = Bytes.randomHex(bits / 8);
    S.key = k.value; store.set("key", S.key);
    updateKey();
    k.classList.add("flash"); setTimeout(() => k.classList.remove("flash"), 600);
    toast(`New random ${bits}-bit key generated. Keep it: you need it to decrypt.`);
  }

  function updateKey() {
    const v = $("#t-key").value, bits = keyBits(v), n = cleanHex(v).length;
    $$("#t-bits button").forEach((b) => b.classList.toggle("on", +b.dataset.v === bits));
    const st = $("#t-key-status");
    st.className = "t-status " + (bits ? "good" : "bad");
    st.innerHTML = bits
      ? `✓ AES-${bits} key · ${KEY_SIZES[bits].nr} rounds`
      : !/^[0-9a-f]*$/.test(cleanHex(v))
        ? "✗ A key may only contain hex digits 0–9 and a–f"
        : `✗ ${n} hex digits — a key needs 32 (AES-128), 48 (AES-192) or 64 (AES-256)`;
  }

  /* Auto paste: opening Decrypt with an empty box takes a ciphertext from the clipboard */
  async function autoPaste() {
    const box = $("#t-in");
    if (!S.auto || box.value.trim()) return;
    let text = "";
    try { text = (await navigator.clipboard.readText()).trim(); } catch (e) { return; }  // no permission: do nothing
    const kind = Bytes.detect(text);
    const n = kind === "hex" ? text.replace(/\s+/g, "").length / 2 : kind === "base64" ? Math.floor(text.replace(/\s+/g, "").length * 3 / 4) : 0;
    if (!kind || n < 16) return;                       // not a ciphertext: leave the box alone
    box.value = text; autoDetectCipher(); updateInInfo();
    toast("Pasted the ciphertext from your clipboard");
  }

  function autoDetectCipher() {
    if (op.get() !== "decrypt") return;
    const f = Bytes.detect($("#t-in").value);
    if (f && f !== inFmt.get()) { inFmt.set(f); toast(`Detected ${f === "hex" ? "hex" : "Base64"} ciphertext`); }
    updateInInfo();
  }

  function updateInInfo() {
    const v = $("#t-in").value, info = $("#t-in-info");
    if (!v) { info.textContent = op.get() === "encrypt" ? "Tip: Ctrl+Enter (⌘↵) encrypts." : ""; return; }
    if (op.get() === "encrypt") {
      let n;
      if (inFmt.get() === "hex") {
        const h = cleanHex(v);
        if (!/^[0-9a-f]*$/.test(h) || h.length % 2) { info.textContent = "✗ Not valid hex (digits 0–9, a–f, even count)"; return; }
        n = h.length / 2;
      } else n = Bytes.utf8Len(v);
      const blocks = Math.floor(n / 16) + 1, pad = blocks * 16 - n;
      info.textContent = `${n} byte${n === 1 ? "" : "s"} → ${blocks} block${blocks > 1 ? "s" : ""} of 16 bytes (${pad} padding byte${pad > 1 ? "s" : ""})`;
    } else {
      const f = inFmt.get(), t = v.replace(/\s+/g, "");
      let n = null;
      try { n = f === "hex" ? (Bytes.detect(t) === "hex" ? t.length / 2 : null) : Bytes.b64ToHex(t).length / 2; } catch (e) { n = null; }
      info.textContent = n === null ? `✗ This doesn't look like ${f === "hex" ? "hex" : "Base64"}`
        : n % 16 ? `✗ ${n} bytes: ciphertext must be a multiple of 16 bytes` : `${n} bytes = ${n / 16} block${n > 16 ? "s" : ""}`;
    }
  }

  /* ---------------------------------------------------------------- run */
  async function run() {
    showError("t-error", null);
    const key = cleanHex($("#t-key").value);
    if (!keyBits(key)) { showError("t-error", new Error("Fix the key first: it needs 32, 48 or 64 hex digits. Or press “Generate”.")); $("#t-key").focus(); return; }
    if (kind.get() !== "text") { await runFile(key); return; }
    const data = $("#t-in").value;
    if (!data.trim()) { showError("t-error", new Error(op.get() === "encrypt" ? "Type a message to encrypt." : "Paste a ciphertext to decrypt.")); $("#t-in").focus(); return; }
    const counter = S.mode === "CTR" ? $("#t-ctr").value : null;
    const btn = $("#t-run"); btn.disabled = true; btn.classList.add("busy");
    try {
      const r = await api("/api/mode", { mode: S.mode, operation: op.get(), key, data, dataFormat: inFmt.get(), counter });
      S.last = Object.assign(r, { key, input: data, inputFormat: inFmt.get() });
      showOutput();
      App.account && App.account.add({ kind: "text", op: r.operation, mode: S.mode, bits: r.keyBits, key, counter,
        input: data, inputFormat: inFmt.get(), output: r.operation === "decrypt" && r.outputText !== null ? r.outputText : r.output });
      if (S.auto) copyText(outputValue(), null, r.operation === "encrypt"
        ? "✓ Ciphertext copied to your clipboard" : "✓ Decrypted message copied to your clipboard");
    } catch (err) {
      const msg = err.message + (op.get() === "decrypt" ? " Check that the mode, key" + (S.mode === "CTR" ? ", initial counter" : "") + " and ciphertext are exactly the ones used to encrypt." : "");
      showError("t-error", new Error(msg)); hideOutput();
    } finally { btn.disabled = false; btn.classList.remove("busy"); }
  }

  function showOutput() {
    const r = S.last, dec = r.operation === "decrypt";
    $("#t-out-wrap").hidden = false;
    $("#t-out-label").textContent = dec ? "Decrypted message" : "Ciphertext";
    $("#t-out-fmt").innerHTML = dec
      ? `<button data-v="text">Text</button><button data-v="hex">Hex</button>`
      : `<button data-v="hex">Hex</button><button data-v="base64">Base64</button>`;
    outFmt.set(dec && r.outputText === null ? "hex" : S.outFmt[r.operation]);
    $("#t-next").innerHTML = dec ? `${icon("lock")}Encrypt it again` : `${icon("unlock")}Decrypt this`;
    renderOutput();
    $("#t-out-wrap").classList.remove("pop"); void $("#t-out-wrap").offsetWidth; $("#t-out-wrap").classList.add("pop");
  }
  function hideOutput() { $("#t-out-wrap").hidden = true; $("#t-fout").hidden = true; }

  function outputValue() {
    const r = S.last, f = outFmt.get();
    if (r.operation === "decrypt") return f === "text" && r.outputText !== null ? r.outputText : r.output;
    return f === "base64" ? Bytes.hexToB64(r.output) : r.output;
  }

  function renderOutput() {
    const r = S.last; if (!r) return;
    $("#t-out").value = outputValue();
    $("#t-out").classList.toggle("mono", !(r.operation === "decrypt" && outFmt.get() === "text"));
    const dec = r.operation === "decrypt", nb = r.output.length / 2;
    const ivTxt = r.mode === "ECB" ? "no IV" : r.mode === "CTR" ? `initial counter ${r.counter}` : "zero IV";
    $("#t-out-info").innerHTML = dec
      ? `✓ Decrypted ${nb} byte${nb === 1 ? "" : "s"} with AES-${r.keyBits} ${r.mode} (${ivTxt}); ${r.padCount} padding byte${r.padCount === 1 ? "" : "s"} removed.` +
        (r.outputText === null ? " <b>The result is not readable text, so it's shown as hex.</b>" : "")
      : `✓ ${r.messageLength}-byte message → ${nb}-byte ciphertext (${nb / 16} block${nb > 16 ? "s" : ""}) with AES-${r.keyBits} ${r.mode} (${ivTxt}).`;
  }

  /* ---------------------------------------------------------------- output actions */
  /* Decrypt this / Encrypt it again: same settings, output becomes the input */
  function useOutput() {
    const r = S.last; if (!r) return;
    const dec = r.operation === "decrypt";
    const value = outputValue(), f = outFmt.get();
    setOp(dec ? "encrypt" : "decrypt");
    $("#t-in").value = value;
    inFmt.set(dec ? (f === "hex" ? "hex" : "text") : f);
    updateInInfo();
    run();
    $("#t-in").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function swap() {
    const r = S.last;
    if (r && !$("#t-out-wrap").hidden) { useOutput(); return; }
    setOp(op.get() === "encrypt" ? "decrypt" : "encrypt");
  }

  function download() {
    const r = S.last; if (!r) return;
    const dec = r.operation === "decrypt";
    const name = dec ? "decrypted-message.txt" : `ciphertext-aes${r.keyBits}-${r.mode.toLowerCase()}.txt`;
    const body = dec ? $("#t-out").value : shareText();
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
    const a = el("a", { href: url, download: name }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  /* everything the receiver needs to decrypt */
  function shareText() {
    const r = S.last;
    const lines = [`AES-${r.keyBits}, ${r.mode} mode`, `Key: ${r.key}`];
    if (r.mode === "CTR") lines.push(`Initial counter: ${r.counter}`);
    else if (r.mode !== "ECB") lines.push("IV: 00000000000000000000000000000000 (zero, as in the project spec)");
    lines.push(`Padding: zero bytes + pad count`);
    if (r.operation === "encrypt") lines.push(`Ciphertext (${outFmt.get() === "base64" ? "Base64" : "hex"}): ${outputValue()}`);
    else lines.push(`Plaintext: ${outputValue()}`);
    return lines.join("\n");
  }

  /* open the same computation on the Learn > Modes page, block by block */
  function explain() {
    const r = S.last; if (!r) return;
    App.setKey(r.key); syncKeyInputs();
    let data = r.input, fmt = r.inputFormat;
    if (r.operation === "decrypt" && fmt === "base64") { data = Bytes.b64ToHex(data); fmt = "hex"; }
    App.pages.modes.load({ mode: r.mode, op: r.operation, data, fmt, counter: r.counter });
    location.hash = "#modes";
  }

  /* ---------------------------------------------------------------- called from elsewhere */
  /* fill the tool from another page or the right-click menu */
  function open({ operation, data, mode, key, counter, format, run: go = true }) {
    location.hash = "#tool";
    if (kind.get() !== "text") setKind("text");
    if (mode) setMode(mode);
    if (key) { $("#t-key").value = cleanHex(key); S.key = cleanHex(key); updateKey(); }
    if (counter && mode === "CTR") $("#t-ctr").value = counter;
    setOp(operation);
    $("#t-in").value = data;
    if (operation === "decrypt") autoDetectCipher(); else inFmt.set(format === "hex" ? "hex" : "text");
    updateInInfo();
    if (go) run();
  }

  return { init, open };
})();

/* ------------------------------------------------------------ right-click menu
   Select any text on any page (or right-click a result box) to get
   "Decrypt this" / "Encrypt this" / "Copy" / "Explain step by step". */
(() => {
  let menu;
  function hide() { if (menu) menu.hidden = true; }

  function selectedText(target) {
    if (target && (target.tagName === "TEXTAREA" || (target.tagName === "INPUT" && target.type === "text"))) {
      const s = target.value.slice(target.selectionStart, target.selectionEnd);
      if (s.trim()) return s;
      return target.id === "t-out" ? target.value : "";       // whole result box
    }
    return (window.getSelection().toString() || "").trim();
  }

  /* where did the text come from? On the Modes page, use that page's settings */
  function context(target) {
    if (target.closest && target.closest("#page-modes") && App.pages.modes.current) {
      const c = App.pages.modes.current();
      return { mode: c.mode, key: App.state.key, counter: c.counter };
    }
    return {};
  }

  document.addEventListener("contextmenu", (e) => {
    const text = selectedText(e.target);
    if (!text) { hide(); return; }                      // nothing selected: normal browser menu
    e.preventDefault();
    if (!menu) {
      menu = el("div", { id: "ctx-menu", role: "menu" });
      document.body.append(menu);
    }
    const kind = Bytes.detect(text);
    const ctx = context(e.target);
    const short = text.length > 28 ? text.slice(0, 26).trim() + "…" : text;
    const item = (ic, label, fn, sub) => el("button", { type: "button", role: "menuitem", onclick: () => { hide(); fn(); } },
      el("span", { class: "ctx-ic", html: icon(ic) }), el("span", {}, label, sub ? el("small", {}, sub) : null));
    menu.innerHTML = "";
    menu.append(el("div", { class: "ctx-head" }, `“${short}”`));
    if (kind) menu.append(item("unlock", "Decrypt this", () => App.pages.tool.open(Object.assign({ operation: "decrypt", data: text }, ctx)),
      ctx.mode ? `${ctx.mode} with this page's key` : `as ${kind === "hex" ? "hex" : "Base64"}, with the tool's key`));
    menu.append(item("lock", "Encrypt this", () => App.pages.tool.open({ operation: "encrypt", data: text })));
    menu.append(item("copy", "Copy", () => copyText(text)));
    if (e.target.id === "t-out" || e.target.id === "t-in") {
      menu.append(item("search", "Explain step by step", () => $("#t-explain").click(), "on the Modes page"));
    }
    menu.hidden = false;
    const w = 260, h = menu.offsetHeight || 160;
    menu.style.left = Math.min(e.clientX, innerWidth - w - 8) + "px";
    menu.style.top = Math.min(e.clientY, innerHeight - h - 8) + "px";
  });
  ["click", "scroll", "resize", "hashchange"].forEach((t) => addEventListener(t, hide, true));
  addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
})();
