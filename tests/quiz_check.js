// Run by tests/test_quiz.py with Node: every generated quiz must be well formed.
const fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "aesmodes", "web", "static", "js", "quiz.js"), "utf8");
const ctx = { App: { pages: {} }, console, Math };
vm.createContext(ctx); vm.runInContext(src, ctx);
const problems = [], seen = new Set();
for (let n = 0; n < 2000; n++) {
  const quiz = ctx.App.pages.quiz.newQuiz();
  if (quiz.length !== 10) problems.push("size " + quiz.length);
  for (const x of quiz) {
    seen.add(x.q);
    if (x.a.length !== 4 || new Set(x.a).size !== 4) problems.push("options: " + x.q + " " + JSON.stringify(x.a));
    if (!(x.c >= 0 && x.c < 4)) problems.push("answer index: " + x.q);
    if (/NaN|undefined/.test(x.a.join() + x.why)) problems.push("bad text: " + x.q + " " + JSON.stringify(x.a));
    let m;
    if ((m = x.q.match(/^What is 0x(..) ⊕ 0x(..)/))) {
      const r = (parseInt(m[1], 16) ^ parseInt(m[2], 16)).toString(16).padStart(2, "0");
      if (x.a[x.c] !== "0x" + r) problems.push("xor " + x.q);
    }
    if ((m = x.q.match(/added to a (\d+)-byte message/))) {
      const pad = 16 - (+m[1] % 16);
      if (x.a[x.c] !== String(pad)) problems.push("pad " + x.q + " " + x.a[x.c]);
    }
    if ((m = x.q.match(/ciphertext of a (\d+)-byte message/))) {
      const len = (Math.floor(+m[1] / 16) + 1) * 16;
      if (x.a[x.c] !== `${len} bytes`) problems.push("len " + x.q);
    }
  }
}
console.log(JSON.stringify({ problems: problems.slice(0, 10), count: problems.length, distinct: seen.size }));
