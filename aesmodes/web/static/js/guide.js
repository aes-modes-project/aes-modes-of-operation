/* guide.js - the teaching facts about each mode, in one place.
   Used by the Encrypt & Decrypt tool (short hint), the Modes page (pros and cons)
   and the Compare modes page (cards, mode picker). Every property listed here is
   also checked by a test in tests/test_modes.py or tests/test_cfb_ofb.py. */
"use strict";

const MODE_GUIDE = {
  ECB: {
    tag: "block by block",
    name: "Electronic Codebook",
    short: "Each block encrypted on its own",
    hint: "Simplest mode, but identical blocks give identical ciphertext, so patterns leak. Fine for learning; never for real messages.",
    warn: true,
    needsIV: "No IV",
    pros: [
      "Simplest mode: no IV, no chaining",
      "Encryption and decryption are fully parallel",
      "A bit error only damages its own block",
      "Random access: any block can be decrypted alone",
    ],
    cons: [
      "Identical plaintext blocks give identical ciphertext blocks, so patterns leak (see the ECB picture experiment)",
      "Attackers can reorder, delete or replay blocks without detection",
      "Same message + same key always gives the same ciphertext",
      "Needs padding and the AES inverse cipher",
    ],
    use: "Only for encrypting a single random block, such as another key.",
    avoid: "Any real message, file or image.",
  },
  CBC: {
    tag: "chained blocks",
    name: "Cipher Block Chaining",
    short: "XOR with the previous ciphertext",
    hint: "Each block depends on every block before it, so repeated blocks are hidden. Needs a fresh random IV in real use (the project spec fixes it to zero).",
    needsIV: "IV (zero in this project)",
    pros: [
      "Hides repeated plaintext blocks",
      "Decryption can run in parallel",
      "A bit error is limited: one block garbled + one bit flipped in the next",
      "Widely supported and well studied",
    ],
    cons: [
      "Encryption is sequential (each block waits for the previous one)",
      "Needs an unpredictable IV; with a fixed IV, equal message starts give equal ciphertext starts",
      "Needs padding, which enabled padding-oracle attacks (e.g. on old TLS)",
      "An attacker can flip chosen bits in the next plaintext block",
    ],
    use: "Legacy file and disk formats, older TLS versions.",
    avoid: "New designs: prefer CTR-based authenticated modes such as AES-GCM.",
  },
  CFB: {
    tag: "cipher feedback",
    name: "Cipher Feedback",
    short: "Encrypt the previous ciphertext",
    hint: "Turns AES into a self-synchronising stream cipher. Decryption also uses AES encryption.",
    needsIV: "IV (zero in this project)",
    pros: [
      "Only needs AES encryption, never the inverse cipher",
      "Self-synchronising: recovers by itself after a lost or damaged block",
      "Decryption can run in parallel",
      "Hides repeated plaintext blocks",
    ],
    cons: [
      "Encryption is sequential",
      "A bit error flips that bit and garbles the whole next block",
      "With a fixed IV, the first keystream block repeats for every message under the same key",
      "Slower for small segment sizes (CFB-8 calls AES once per byte)",
    ],
    use: "Character-oriented links and channels where resynchronisation matters.",
    avoid: "When you need parallel encryption or speed.",
  },
  OFB: {
    tag: "output feedback",
    name: "Output Feedback",
    short: "Keystream from repeated encryption",
    hint: "AES keeps encrypting its own output to make a keystream. Bit errors don't spread, but the IV must never repeat with the same key.",
    needsIV: "IV (zero in this project)",
    pros: [
      "Bit errors don't spread: one flipped bit = one wrong bit",
      "The keystream can be computed before the message arrives",
      "Only needs AES encryption",
      "Hides repeated plaintext blocks",
    ],
    cons: [
      "Neither encryption nor decryption can run in parallel",
      "Reusing an IV reuses the keystream: C₁ ⊕ C₂ = P₁ ⊕ P₂ leaks both messages",
      "Easy to tamper with: flipping a ciphertext bit flips the same plaintext bit",
      "Loses sync completely if a block is lost",
    ],
    use: "Noisy channels (e.g. satellite links) where error propagation is unacceptable.",
    avoid: "Whenever the IV could repeat, or integrity matters.",
  },
  CTR: {
    tag: "counter",
    name: "Counter",
    short: "Encrypt a counter",
    hint: "AES encrypts a counter that goes up by one per block. Fully parallel and the basis of AES-GCM. You choose the starting counter.",
    needsIV: "Initial counter (you choose)",
    pros: [
      "Encryption and decryption are fully parallel",
      "Random access: jump straight to any block",
      "Only needs AES encryption; keystream can be precomputed",
      "Bit errors don't spread",
    ],
    cons: [
      "A counter value must never be reused with the same key, or the keystream repeats",
      "Easy to tamper with without a MAC (bit flips go straight through)",
      "Sender and receiver must agree on the initial counter",
    ],
    use: "Modern systems: CTR is inside AES-GCM (TLS 1.3 / HTTPS) and AES-CCM (Wi-Fi WPA2/WPA3).",
    avoid: "If you can't guarantee unique counters.",
  },
};
const MODE_LIST = Object.keys(MODE_GUIDE);
