// Run by tests/test_assistant.py with Node: checks the AES Assistant finds the right answer.
const fs = require("fs"), path = require("path"), vm = require("vm");
const dir = path.join(__dirname, "..", "aesmodes", "web", "static", "js");
const ctx = { console, App: { pages: {} }, document: { addEventListener() {} }, setTimeout };
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ["guide.js", "kb.js", "quiz.js", "assistant.js"]) {
  // top-level const/let are not shared across scripts in vm, so expose them on the context
  const src = fs.readFileSync(path.join(dir, f), "utf8")
    .replace(/^const (MODE_GUIDE|MODE_LIST|KB|Assistant) =/m, "var $1 =");
  vm.runInContext(src, ctx, { filename: f });
}
const cases = JSON.parse(process.argv[2]);
const out = cases.map(([q, expect]) => {
  const r = ctx.Assistant.search(q);
  return { q, got: r[0] ? r[0].e.t : null, ok: !!(r[0] && r[0].e.t.toLowerCase().includes(expect.toLowerCase())) };
});
console.log(JSON.stringify(out));
