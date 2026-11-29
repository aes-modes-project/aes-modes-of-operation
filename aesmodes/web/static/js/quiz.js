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
  ];
  const answered = new Map();

  function init() {
    $("#quiz-reset").addEventListener("click", reset);
    build();
  }

  function build() {
    const list = $("#quiz-list");
    Q.forEach((item, qi) => {
      const fb = el("div", { class: "q-fb", hidden: true });
      const opts = el("div", { class: "q-opts" }, item.a.map((txt, ai) =>
        el("button", { type: "button", class: "q-opt", onclick: (e) => answer(qi, ai, opts, fb) }, el("span", { class: "q-letter" }, "ABCD"[ai]), txt)));
      list.append(el("li", { class: "q" }, el("p", { class: "q-text" }, item.q), opts, fb));
    });
    score();
  }

  function answer(qi, ai, opts, fb) {
    if (answered.has(qi)) return;
    const item = Q[qi], right = ai === item.c;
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
    $("#quiz-score").innerHTML = n === Q.length
      ? `<b>${ok} / ${Q.length}</b> ${ok === Q.length ? "— perfect!" : ok >= Q.length * 0.7 ? "— well done." : "— have another look at the linked pages and try again."}`
      : `${n} of ${Q.length} answered · ${ok} correct`;
    $("#quiz-bar").style.width = `${(100 * n) / Q.length}%`;
  }

  function reset() {
    answered.clear();
    $("#quiz-list").innerHTML = "";
    build();
    $("#page-quiz").scrollIntoView({ behavior: "smooth" });
  }

  return { init, questions: Q };
})();
