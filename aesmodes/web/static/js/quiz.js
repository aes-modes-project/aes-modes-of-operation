/* quiz.js - Learn page 6: check what you learned.
   Each answer is explained right away, with a link to the page that covers it. */
"use strict";

App.pages.quiz = (() => {
  const Q = [
    { q: "How big is one AES block?", a: ["It depends on the key size", "128 bits (16 bytes)", "256 bits (32 bytes)", "64 bits (8 bytes)"], c: 1,
      why: "The block is always 128 bits. Only the key (128/192/256 bits) and the number of rounds change.", link: "#home" },
    { q: "How many rounds does AES-256 use?", a: ["10", "12", "14", "16"], c: 2,
      why: "AES-128 uses 10 rounds, AES-192 uses 12 and AES-256 uses 14.", link: "#keys" },
    { q: "Which AES step is non-linear and provides confusion?", a: ["ShiftRows", "MixColumns", "AddRoundKey", "SubBytes"], c: 3,
      why: "SubBytes replaces every byte using the S-box, which is the only non-linear step. ShiftRows and MixColumns provide diffusion.", link: "#aes" },
    { q: "Which step is left out of the final round?", a: ["SubBytes", "ShiftRows", "MixColumns", "AddRoundKey"], c: 2,
      why: "The last round has SubBytes, ShiftRows and AddRoundKey only. Leaving out MixColumns makes decryption symmetric.", link: "#aes" },
    { q: "In which mode do identical plaintext blocks always give identical ciphertext blocks?", a: ["ECB", "CBC", "CTR", "OFB"], c: 0,
      why: "ECB encrypts every block on its own, so patterns survive. The ECB picture experiment shows this.", link: "#lab" },
    { q: "Which modes never need the AES inverse cipher (decryption function)?", a: ["ECB and CBC", "CFB, OFB and CTR", "Only CTR", "All five"], c: 1,
      why: "CFB, OFB and CTR only XOR the data with AES outputs, so the receiver also runs AES encryption.", link: "#compare" },
    { q: "In CBC, one bit of ciphertext block Cᵢ is flipped. What happens after decryption?", a: ["Only that bit is wrong", "Pᵢ is garbled and the same bit flips in Pᵢ₊₁", "Every block after it is garbled", "Nothing: CBC corrects it"], c: 1,
      why: "Cᵢ goes through D_K (garbling Pᵢ) and is also XORed into Pᵢ₊₁, flipping exactly one bit there. Try it in the bit-flip experiment.", link: "#lab" },
    { q: "Which mode allows fully parallel encryption and still hides patterns?", a: ["ECB", "CBC", "OFB", "CTR"], c: 3,
      why: "Each CTR block only needs its own counter value, so all blocks are independent. ECB is parallel too, but leaks patterns.", link: "#compare" },
    { q: "Why is reusing the same IV or counter dangerous in OFB and CTR?", a: ["Encryption becomes slower", "The same keystream is reused, so C₁ ⊕ C₂ = P₁ ⊕ P₂", "The key becomes shorter", "It isn't dangerous"], c: 1,
      why: "The keystream depends only on the key and IV/counter. XORing two ciphertexts cancels it and leaks the XOR of the two messages.", link: "#lab" },
    { q: "With this project's padding, what is added to a message that is exactly 16 bytes long?", a: ["Nothing", "One byte 0x01", "A whole block: 15 zero bytes and 0x10", "16 bytes of 0xFF"], c: 2,
      why: "The last byte always holds the pad count, so a full extra block (15 zeros + 0x10 = 16) is added. Then the receiver can always remove the padding.", link: "#modes" },
    { q: "Besides the key, what must the receiver know to decrypt CTR mode?", a: ["The initial counter T₁", "The plaintext length", "The S-box", "Nothing else"], c: 0,
      why: "The receiver regenerates the same counter sequence T₁, T₁+1, … so it needs the same starting value.", link: "#modes" },
    { q: "In CFB decryption, what goes into AES for block i?", a: ["The plaintext block Pᵢ", "The ciphertext block Cᵢ", "The previous ciphertext block Cᵢ₋₁", "The counter Tᵢ"], c: 2,
      why: "Pᵢ = Cᵢ ⊕ E_K(Cᵢ₋₁): the previous ciphertext block (or the IV for the first block) is encrypted.", link: "#modes" },
    { q: "What is the IV used for in CBC?", a: ["It is XORed into the first block so equal messages encrypt differently", "It replaces the key for the first block", "It sets the number of rounds", "It is the padding byte"], c: 0,
      why: "CBC XORs the first plaintext block with the IV (C₀). With a fresh random IV, the same message gives a different ciphertext every time.", link: "#modes" },
    { q: "Which mode is the core of AES-GCM, used in TLS 1.3?", a: ["ECB", "CBC", "OFB", "CTR"], c: 3,
      why: "GCM = CTR mode for encryption + a GHASH authentication tag.", link: "#compare" },
    { q: "What does the ECB picture experiment show?", a: ["The outline of the image is still visible", "The image is perfectly hidden", "The file gets twice as large", "Colours are inverted"], c: 0,
      why: "Equal blocks of pixels give equal ciphertext blocks in ECB, so shapes stay visible.", link: "#lab" },
    { q: "Which step mixes the key into the state?", a: ["SubBytes", "ShiftRows", "MixColumns", "AddRoundKey"], c: 3,
      why: "AddRoundKey XORs the state with the round key; it is the only step that uses the key.", link: "#aes" },
    { q: "What table does SubBytes use?", a: ["The S-box", "The round constants Rcon", "The MixColumns matrix", "The key schedule"], c: 0,
      why: "Each byte is replaced by its entry in the S-box (inverse in GF(2⁸) followed by an affine map).", link: "#aes" },
    { q: "Which mode is self-synchronising: it recovers by itself after a damaged block?", a: ["CFB", "ECB", "OFB", "CTR"], c: 0,
      why: "In CFB the ciphertext is fed back, so once the damaged block has passed, decryption is correct again.", link: "#compare" },
    { q: "What do the five classic modes NOT protect against?", a: ["Someone changing the ciphertext (tampering)", "Someone reading the message", "Repeated blocks (except ECB)", "Long messages"], c: 0,
      why: "They give confidentiality only. Authenticated modes such as GCM, or a MAC, detect tampering.", link: "#compare" },
    { q: "In the key expansion, what does RotWord do?", a: ["Rotates a 4-byte word one byte to the left", "Reverses the key", "Adds the round number", "Swaps two round keys"], c: 0,
      why: "RotWord turns [a0, a1, a2, a3] into [a1, a2, a3, a0] before SubWord and the Rcon XOR.", link: "#keys" },
    { q: "Why does AES-256 have an extra SubWord step in its key schedule?", a: ["Its 8-word key needs more non-linearity halfway through each group", "To make it slower on purpose", "Because its block is bigger", "It doesn't have one"], c: 0,
      why: "For Nk = 8, words with i mod 8 = 4 go through SubWord too, so every part of the long key gets mixed.", link: "#keys" },
    { q: "Which two steps provide diffusion?", a: ["ShiftRows and MixColumns", "SubBytes and AddRoundKey", "Only SubBytes", "Only AddRoundKey"], c: 0,
      why: "ShiftRows moves bytes between columns and MixColumns mixes each column, so every byte soon depends on all the others.", link: "#home" },
    { q: "About how many blocks can AES encrypt under one key before two ciphertext blocks are likely to collide?", a: ["2^32", "2^64", "2^128", "2^256 for AES-256"], c: 1,
      why: "The birthday bound is about the square root of the number of possible blocks: √(2^128) = 2^64, for every key size.", link: "#lab" },
    { q: "Why does AES-256 not raise the birthday bound compared to AES-128?", a: ["It does: 2^128 blocks", "The bound depends on the block size, which is 128 bits for both", "AES-256 uses fewer rounds", "Because the IV is zero"], c: 1,
      why: "Collisions are between ciphertext blocks, so only the 128-bit block size matters, not the key.", link: "#lab" },
  ];
  /* ---------------------------------------------------------------- questions made fresh each time */
  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (arr) => arr[rnd(arr.length)];
  const hex2 = (v) => v.toString(16).padStart(2, "0");
  /* 4 different options, the answer first; `more` makes extra wrong answers if the
     given ones are not enough (it is called with 1, 2, 3, … and must not return the answer) */
  const uniq = (correct, others, more) => {
    const out = [String(correct)];
    for (const o of others) if (out.length < 4 && !out.includes(String(o))) out.push(String(o));
    const extra = more || ((k) => Number(correct) + 16 * k);
    for (let k = 1; out.length < 4 && k < 200; k++) { const v = String(extra(k)); if (!out.includes(v)) out.push(v); }
    return out;
  };
  const GEN = [
    () => { const b = pick([128, 192, 256]), r = { 128: 10, 192: 12, 256: 14 }[b];
      return { q: `How many rounds does AES-${b} use?`, a: uniq(r, [10, 12, 14, 16]), c: 0,
        why: `AES-128 uses 10 rounds, AES-192 uses 12 and AES-256 uses 14.`, link: "#aes" }; },
    () => { const n = 1 + rnd(47), pad = 16 - (n % 16);
      return { q: `With this project's padding, how many bytes are added to a ${n}-byte message?`,
        a: uniq(pad, [pad === 16 ? 0 : pad - 1, n % 16, pad + 1, 16]), c: 0,
        why: `${n} = ${Math.floor(n / 16)}×16 + ${n % 16}, so ${pad} byte${pad > 1 ? "s" : ""} fill${pad > 1 ? "" : "s"} the block: ${pad - 1} zero${pad === 2 ? "" : "s"} and a last byte holding ${pad}.${n % 16 === 0 ? " A full extra block is added when the message already fits exactly." : ""}`, link: "#modes" }; },
    () => { const n = 1 + rnd(60), len = (Math.floor(n / 16) + 1) * 16;
      return { q: `How long is the ciphertext of a ${n}-byte message (any of the five modes here)?`,
        a: uniq(len, [n, len - 16 || len + 32, Math.ceil(n / 16) * 16 === len ? len + 16 : Math.ceil(n / 16) * 16]).map((x) => `${x} bytes`), c: 0,
        why: `Padding always adds 1 to 16 bytes, so the length is rounded up to the next multiple of 16: ${len} bytes.`, link: "#modes" }; },
    () => { const x = 1 + rnd(255); let y = 1 + rnd(255); if (y === x) y = (y % 255) + 1; const r = x ^ y;
      return { q: `What is 0x${hex2(x)} ⊕ 0x${hex2(y)} (XOR)?`,
        a: uniq(hex2(r), [hex2((x + y) & 255), hex2(x & y), hex2(x | y), hex2((x - y) & 255)], (k) => hex2(r ^ (1 << (k % 8)) ^ (k >> 3))).map((v) => "0x" + v), c: 0,
        why: `XOR compares bits: ${x.toString(2).padStart(8, "0")} ⊕ ${y.toString(2).padStart(8, "0")} = ${r.toString(2).padStart(8, "0")} = 0x${hex2(r)}.`, link: "#aes" }; },
    () => { const r = rnd(4);
      return { q: `In ShiftRows, how many positions does row ${r} of the state move to the left?`, a: uniq(r, [0, 1, 2, 3]), c: 0,
        why: "Row r moves r places to the left: row 0 stays, row 1 moves 1, row 2 moves 2, row 3 moves 3.", link: "#aes" }; },
    () => { const t = 1 + rnd(250), k = 2 + rnd(5), v = t + k - 1;
      return { q: `In CTR mode the initial counter is T₁ = 0x${hex2(t)}. Which counter value encrypts block ${k}?`,
        a: uniq(hex2(v & 255), [hex2((t + k) & 255), hex2(t), hex2((t + k - 2) & 255)], (j) => hex2((v + 1 + j) & 255)).map((x) => "0x…" + x), c: 0,
        why: `The counter goes up by one per block: Tᵢ = T₁ + i − 1, so block ${k} uses 0x${hex2(t)} + ${k - 1} = 0x…${hex2(v & 255)}.`, link: "#modes" }; },
    () => { const b = pick([128, 192, 256]), w = { 128: 44, 192: 52, 256: 60 }[b];
      return { q: `How many 4-byte words does the key expansion produce for AES-${b}?`, a: uniq(w, [44, 52, 60, 64]), c: 0,
        why: `One 4-word round key per round plus one at the start: 4 × (rounds + 1) = ${w}.`, link: "#keys" }; },
    () => { const b = pick([128, 192, 256]);
      return { q: `How many hex digits does an AES-${b} key have?`, a: uniq(b / 4, [32, 48, 64, b / 8]), c: 0,
        why: `Each hex digit is 4 bits, so ${b} bits = ${b / 4} digits.`, link: "#keys" }; },
    () => { const m = pick(["ECB", "CBC", "CFB", "OFB", "CTR"]);
      const A = { ECB: "Block 2 is garbled; nothing else", CBC: "Block 2 is garbled and one bit flips in block 3",
        CFB: "One bit flips in block 2 and block 3 is garbled", OFB: "Only the same bit in block 2", CTR: "Only the same bit in block 2" };
      const opts = [...new Set(Object.values(A))].filter((x) => x !== A[m]);
      return { q: `In ${m}, one bit of ciphertext block 2 is flipped. What happens after decryption?`, a: [A[m], ...opts.slice(0, 3)], c: 0,
        why: `${m}: ${A[m].toLowerCase()}. Try it in the bit-flip experiment.`, link: "#lab" }; },
    () => { const F = { ECB: "Cᵢ = E_K(Pᵢ)", CBC: "Cᵢ = E_K(Pᵢ ⊕ Cᵢ₋₁)", CFB: "Cᵢ = Pᵢ ⊕ E_K(Cᵢ₋₁)", OFB: "Cᵢ = Pᵢ ⊕ Oᵢ, Oᵢ = E_K(Oᵢ₋₁)", CTR: "Cᵢ = Pᵢ ⊕ E_K(Tᵢ)" };
      const m = pick(Object.keys(F));
      return { q: `Which mode encrypts with ${F[m]}?`, a: uniq(m, Object.keys(F)), c: 0,
        why: `That is ${m}. Each mode's formula is on the Modes page.`, link: "#modes" }; },
  ];

  const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = rnd(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  /* 10 questions: 6 from the bank + 4 generated, answers in a random order */
  function newQuiz() {
    const fromBank = shuffle(Q.slice()).slice(0, 6);
    const fresh = shuffle(GEN.slice()).slice(0, 4).map((g) => g());
    return shuffle(fromBank.concat(fresh)).map((x) => {
      const order = shuffle(x.a.map((_, i) => i));
      return Object.assign({}, x, { a: order.map((i) => x.a[i]), c: order.indexOf(x.c) });
    });
  }
  let QZ = [];

  const answered = new Map();

  function init() {
    $("#quiz-reset").addEventListener("click", reset);
    build();
  }

  function build() {
    QZ = newQuiz();
    const list = $("#quiz-list");
    QZ.forEach((item, qi) => {
      const fb = el("div", { class: "q-fb", hidden: true });
      const opts = el("div", { class: "q-opts" }, item.a.map((txt, ai) =>
        el("button", { type: "button", class: "q-opt", onclick: (e) => answer(qi, ai, opts, fb) }, el("span", { class: "q-letter" }, "ABCD"[ai]), txt)));
      list.append(el("li", { class: "q" }, el("p", { class: "q-text" }, item.q), opts, fb));
    });
    score();
  }

  function answer(qi, ai, opts, fb) {
    if (answered.has(qi)) return;
    const item = QZ[qi], right = ai === item.c;
    answered.set(qi, right);
    $$(".q-opt", opts).forEach((b, i) => {
      b.disabled = true;
      if (i === item.c) b.classList.add("right");
      else if (i === ai) b.classList.add("wrong");
    });
    fb.hidden = false;
    fb.className = "q-fb " + (right ? "right" : "wrong");
    fb.innerHTML = `<b>${right ? "Correct." : "Not quite."}</b> ${item.why} `;
    fb.append(el("a", { href: item.link }, "Review this →"));
    score();
  }

  function score() {
    const n = answered.size, ok = [...answered.values()].filter(Boolean).length;
    $("#quiz-score").innerHTML = n === QZ.length
      ? `<b>${ok} / ${QZ.length}</b> ${ok === QZ.length ? "— perfect!" : ok >= QZ.length * 0.7 ? "— well done." : "— have another look at the linked pages and try again."}`
      : `${n} of ${QZ.length} answered · ${ok} correct`;
    $("#quiz-bar").style.width = `${(100 * n) / QZ.length}%`;
  }

  function reset() {
    answered.clear();
    $("#quiz-list").innerHTML = "";
    build();
    $("#page-quiz").scrollIntoView({ behavior: "smooth" });
  }

  return { init, questions: Q, newQuiz };
})();
