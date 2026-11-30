// Run by tests/test_account.py with Node: accounts and the encrypted history (static/js/account.js).
const fs = require("fs"), path = require("path"), vm = require("vm");
const file = path.join(__dirname, "..", "aesmodes", "web", "static", "js", "account.js");
const mem = {};
const localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
const indexedDB = { open() { const r = {}; setTimeout(() => r.onerror && r.onerror(), 0); return r; } };  // no IndexedDB in Node
const ctx = { console, App: { pages: {} }, localStorage, indexedDB, crypto: globalThis.crypto, TextEncoder, TextDecoder,
  atob, btoa, setTimeout, toast() {}, addEventListener() {} };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: "account.js" });
const A = ctx.App.account;
const fails = async (p) => { try { await p; return false; } catch (e) { return e.message; } };

(async () => {
  const r = {};
  r.shortPassword = await fails(A.signUp("nour", "short"));
  r.badName = await fails(A.signUp("a", "longenough1"));
  await A.signUp("Nour", "secret123", false);
  r.user = A.user().name;
  await A.add({ kind: "text", op: "encrypt", mode: "CBC", bits: 128, key: "2b7e151628aed2a6abf7158809cf4f3c",
    input: "Meet me at 5pm!!", output: "70441ff2fd745f547f5b88525a592645" });
  await A.add({ kind: "file", op: "encrypt", mode: "CTR", bits: 256, key: "00", name: "cat.png", inBytes: 1234 });
  r.count = A.entries().length;
  r.newestFirst = A.entries()[0].kind;
  const vault = mem["aes.vault.nour"] || "";
  r.vaultEncrypted = vault.length > 0 && !vault.includes("Meet me") && !vault.includes("cat.png");
  r.passwordStored = JSON.stringify(mem).includes("secret123");
  r.duplicate = await fails(A.signUp("nour", "another123"));
  await A.signOut();
  r.afterSignOut = A.user();
  r.wrongPassword = await fails(A.signIn("nour", "secret124"));
  r.unknownUser = await fails(A.signIn("nobody", "secret123"));
  await A.signIn("NOUR", "secret123");
  r.restored = A.entries().map((e) => e.input || e.name);
  await A.remove(A.entries()[0].id);
  r.afterRemove = A.entries().length;
  await A.setSaving(false);
  await A.add({ kind: "text", op: "decrypt", input: "x", output: "y" });
  r.savingOff = A.entries().length;
  await A.deleteAccount();
  r.deleted = [A.user(), "aes.vault.nour" in mem, A.count()];
  console.log(JSON.stringify(r));
})().catch((e) => { console.error(e); process.exit(1); });
