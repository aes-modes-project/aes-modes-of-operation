# Changelog

All notable changes to this project are documented here, one entry per development step.

## [0.19.2] – Publishing
### Changed
- The workflow no longer runs every day: it runs on every push and pull request, and can be started by
  hand (*Actions → Run workflow*). The News page is refreshed each time the website is published.
- Publishing retries once when GitHub cannot find the uploaded site yet.
- **How AES works** and **Modes of operation**: the message / ciphertext is typed in a full-width,
  paragraph-sized box (Enter runs it, Shift+Enter adds a line); the IV and counter fields show all 32 digits
  and a larger result line.

## [0.19.1] – Modes: the result at the top
### Changed
- **Modes of operation**: the result now appears right under the controls, before the explanations:
  your message → its ciphertext after encrypting, and the ciphertext → the decrypted message after
  decrypting, with *Copy* and *Decrypt this ciphertext* / *Encrypt it again*.
- Choosing another mode while decrypting now encrypts the same message in the new mode (a ciphertext only
  decrypts correctly in the mode that made it).
- AES Assistant: "not secure" and "unsafe" are understood as "insecure".

## [0.19.0] – Accounts and an encrypted history
### Added
- **Sign in / Create account** (top bar) and a **My history** page. Everything you encrypt or decrypt
  (messages, ciphertexts, keys, modes, CTR counters, the names and sizes of files, images and videos,
  and the blocks run in *How AES works*) is saved to your account.
- The history is **encrypted with AES-256-GCM** under a key derived from your password with PBKDF2-SHA-256
  (250 000 rounds, random salt); the password itself is never stored. Kept on the device (localStorage),
  works offline, nothing is sent anywhere. "Keep me signed in" keeps the key as a non-extractable CryptoKey.
- On the history page: search, Encrypted / Decrypted filter, *Open again* (loads the entry back into
  Encrypt & Decrypt or How AES works), copy result or key, delete one item, clear, export as JSON,
  turn saving off, sign out, delete the account.

## [0.18.1] – Key expansion player
### Added
- **Key expansion → Play**: pressing *Expand key* walks through the words one by one (w4 onward),
  building the schedule while you watch: words not computed yet stay hidden, the g words get more
  time, and the detail panel shows how each word is made. First / previous / play-pause / next /
  last buttons, ← → and space keys, and slow / normal / fast speeds.

## [0.18.0] – AI answers: a real RAG chatbot
### Added
- **AI answers** in the AES Assistant: Qwen3 (1.7B or 0.6B) runs in the browser with WebLLM and
  WebGPU (in a Web Worker, `llm-worker.js`) and writes each answer from the 3 best passages found by
  BM25, with links to the lessons it used and a short conversation memory. Opt-in, one-time download,
  no server or API key; without WebGPU the assistant keeps answering from the lessons.

## [0.17.0] – Cover page, images and videos
### Added
- **Cover page**: an animated background of hex bytes, a live AES-128 example that types a plaintext
  and turns it into its real ciphertext, buttons to Encrypt & Decrypt and Learn AES, feature cards.
- **Encrypt & Decrypt → Image / Video**: preview, the encrypted bytes drawn as pixels, and the
  decrypted image shown / video played on the page (still `.aesm` files, up to 25 MB).
- **Generate** (random key) on every key field of the learning pages.
- **Get the app** in the top bar (install prompt, or step-by-step instructions per device).
### Changed
- Back button on every inner page (to the previous page, or the cover); not on the cover or Learn AES.
- Removed the Previous / Next bar under the lessons and the "Start learning" button.

## [0.16.0] – Decrypt in How AES works
### Added
- **How AES works → Decrypt**: the inverse cipher step by step (InvShiftRows, InvSubBytes with the
  inverse S-box, AddRoundKey with the round keys in reverse order, InvMixColumns with the inverse
  matrix), and *Decrypt this* / *Encrypt this* under each result.
### Changed
- **Videos & courses** moved to the top bar next to News (extra material, not a numbered lesson).
- The Back button no longer appears on the main page (Encrypt & Decrypt).
- Phones: the top bar uses short labels (Encrypt, Videos); logo and theme button share one row.
- Link preview image and description for sharing the site; project metadata (authors, links).

## [0.15.0] – Birthday attack simulator
### Added
- **Birthday attack simulator** (Learn AES → Experiments → 4.4), four experiments:
  the birthday paradox with 8/16/24-bit random values; collisions of truncated AES outputs
  (AES-128/192/256, our own AES); an analysis plotting the empirical collision probability
  against the theoretical birthday probability for all three key sizes (the key size does not
  move the bound, the block size does); and a CBC ciphertext collision with a toy 16-bit
  block cipher built from AES, showing that C_i = C_j reveals P_i XOR P_j.
- `aesmodes/birthday.py` (experiments and theory), `static/js/birthday.js` (controls, SVG chart),
  four `/api/birthday/*` routes, `tests/test_birthday.py`.
- Two quiz questions and two AES Assistant answers about the birthday bound.
- New screenshots of the current website everywhere on GitHub (README and docs), including dark
  theme, your-own-input AES, the assistant and News; docs/web-app.md and docs/encryptor.md rewritten
  for the current pages.

## [0.14.0] – Your own example, new quiz every time
### Changed
- **How AES works**: type a key and plaintext (as text, or hex), press Encrypt and the ciphertext
  appears right away, with Copy and *Jump to the last step*. Every step now uses your own input
  (your characters, their bytes, your round keys) instead of a fixed example; *Official example*
  loads the FIPS-197 one. Input longer than one block uses the first 16 bytes, with a note.
- **Quiz**: ten questions, new ones every time: six from a larger bank and four
  generated with random values (padding, XOR, ShiftRows, rounds, CTR counters, key words,
  bit flips per mode). Answer options are shuffled. The button is now *New questions*.
- README rewritten for the new website.
### Added
- `tests/test_quiz.py`: builds 2000 quizzes with Node and checks every question and answer.

## [0.13.0] – AES Assistant and News
### Added
- **AES Assistant** (chat button on every page): ask a question and get the answer from the
  site's own lessons, with a link to the page that explains it. It is the retrieval part of a
  RAG system, done in the browser (BM25 ranking over `static/js/kb.js`, the mode facts in
  `guide.js` and the quiz explanations): no AI service, no API key, works offline.
- **News** page: recent AES research (IACR ePrint, arXiv) and headlines (Google News).
  `tools/fetch_news.py` collects them when the site is published; the workflow now also runs
  **every day** so the page stays fresh. Titles, sources, dates and links only.
- Tests: the fetcher (offline, with sample feeds) and the assistant's answers to 19 common
  questions (run with Node).

## [0.12.0] – Lighter pages
### Changed
- **Learn AES** comes first in the top bar, then **Encrypt & Decrypt**.
- Every page opens with a small header: a pastel icon, "Lesson N", the title and one short line.
- Much less text: section numbers removed, long paragraphs cut to one line, shorter mode
  descriptions, compact Compare cards (top three pros and cons), a one-line footer.
- The ECB picture is encrypted as soon as Experiments opens (with the fast AES, which gives
  the same bytes; a test checks it).
- Cards fade in gently when a page opens (turned off for people who prefer reduced motion).

## [0.11.0] – A fresh look, files on the same page, installable app
### Changed
- New look: pastel accents on cool greys, softer cards, a gradient title and logo, and a
  **light / dark** switch (follows the device setting until you choose).
- **No emojis**: a small set of line icons is used everywhere instead.
- The course code and project number are no longer shown on the site (it is for everyone).
- **Back** sits under the logo on the left.
- **Files are encrypted on Encrypt & Decrypt** (Message | File switch). The separate Encryptor
  page is gone; its old address forwards to the main page. Same `.aesm` format.
### Added
- **Install as an app** on iPhone, Android and desktop: web app manifest, icons, and a service
  worker so the installed app opens offline. An *Install app* button appears where supported
  (on iPhone it explains *Share → Add to Home Screen*).
- `/api/file/encrypt` and `/api/file/decrypt`; tests for files, the app manifest, and a check
  that the site has no emojis or course code.

## [0.10.0] – Cleaner Learn AES, easier navigation
### Changed
- The Learn AES start page is now **Overview**: a short title, a grid of lessons with icons,
  a drawn figure of the AES rounds, and much less text (no file names, no section symbols).
- "Inside AES" is now **How AES works**.
- Encrypt & Decrypt: a **random key is generated** on the first visit (with an *Example key*
  button for demos); results are **copied automatically**, and opening Decrypt **pastes** a copied
  ciphertext automatically (can be turned off). The tips are one short line.
### Added
- **← Back** button in the top bar (moves back through the site, never out of it), and
  **Previous / Next** buttons at the bottom of every lesson.
- **7 · Videos & courses**: recommended videos, online courses and reading.

## [0.9.0] – One implementation of everything
### Changed
- **One file per mode**: `ecb.py`, `cbc.py` (Christy), `cfb.py`, `ofb.py` (Carla), `ctr.py`.
  What they share (result types, input checks, the CTR counter) is written once in `blocks.py`;
  `modes.py` is only the front door (`encrypt()` / `decrypt()`) and re-exports everything, so
  existing imports keep working. Before, ECB and CBC existed twice (in `modes.py` and in Christy's
  files) and the helper classes three times.
- Andrew's desktop app moved into the package: `python -m aesmodes.desktop` (was `andrew_gui.py`).
- The website and the Encryptor read the list of Python files from one `files.json` written by
  `tools/build_site.py`, instead of three hand-written lists.
- Mode names and summaries live only in `guide.js`; the Modes page and the Encryptor read them from there.
### Added
- `tests/test_package_layout.py`: fails if any function or class is defined in two files.
### Removed
- `docs/images/overview.png` (old design, no longer used).

## [0.8.0] – Step 12: one app for using and learning AES (instructor feedback)
Feedback from the project review: the audience is students and anyone who wants to use AES, so
encrypting must be quick and simple, and learning should be a separate, richer part of the app.
### Added
- **Encrypt & Decrypt** is now the home page of the app: pick a mode, a key and go, with no reading
  needed. Small helpers make it fast: 🎲 key generation for AES-128/192/256, a random initial counter,
  copy and paste buttons, Hex/Base64 output (and Base64 input, auto-detected on paste), live checks of
  the key and message length, **Decrypt this** (the ciphertext moves to the decrypt side with the same
  settings), a **right-click menu** (select any ciphertext on the site → *Decrypt this*), *Copy all
  details* for the receiver, download, and <kbd>Ctrl</kbd>+<kbd>Enter</kbd>.
- **Explain step by step**: opens the same computation on the Learn › Modes page, block by block.
- **Learn AES** is a numbered path (Start here → 1 Inside AES → … → 6 Quiz) with a second menu row and
  "Next" links. New pages: **5 · Compare modes** (advantages and disadvantages of each mode, when to use
  and avoid it, a "which mode fits my needs?" helper, and the beyond-these-modes note on integrity) and
  **6 · Quiz** (12 questions with explanations and links back to the pages).
- The Modes page shows each mode's advantages and disadvantages; the Overview has a glossary.
- Carla's "Use AES" tab (her first version of the quick tool) is merged into the Encrypt & Decrypt
  page; her "How do I encrypt and decrypt a message?" guide is shown there.
- Team work merged into the code: Carla's CFB/OFB helpers, feedback details, 50 tests and
  verification doc (previously in a zip); Andrew's CTR desktop GUI and tests (from his branch);
  tests for Christy's standalone ECB/CBC modules.
- `tests/test_tool_page.py`, `tests/test_christy_ecb_cbc.py`, `tests/test_cfb_ofb.py`,
  `tests/test_andrew_ctr.py` (430 tests in total).
### Changed
- `/api/mode` accepts Base64 ciphertext (`dataFormat: "base64"`) when decrypting.
- Responsive layout for phones and tablets.
### Fixed
- The block details on the Modes page showed the word "null" for modes other than CFB/OFB.

## [0.7.0] – Step 11: the AES Encryptor
### Added
- A separate website, the **AES Encryptor** (https://aes-modes-project.github.io/aes-modes-of-operation/encryptor/):
  encrypt and decrypt real files and messages with any of the five modes and any key size, in the browser.
- `aesmodes/fastaes.py`: a table-based (T-table) AES, built from our own S-box and GF(2⁸) maths and
  checked against the teaching `AES` class. About 7× faster, so files of several MB are practical.
- `aesmodes/filecrypt.py`: streaming modes, password-based keys (PBKDF2-HMAC-SHA256, random salt),
  an HMAC-SHA256 integrity tag, the self-describing `.aesm` format, and a command-line tool.
- `aesmodes/web/encryptor/`: the website (page, design, and a Web Worker running Python with Pyodide).
- `tests/test_filecrypt.py` and site build checks (281 tests in total). The website was also
  tested end to end in a headless browser (every mode and key size, files, wrong passwords).
### Changed
- The learning app's menu links to the Encryptor.

## [0.6.0] – Step 10: the learning app online
### Added
- The learning app is published on GitHub Pages (https://aes-modes-project.github.io/aes-modes-of-operation/). It runs the project's own Python code in
  the browser with Pyodide, so it needs no installation and no server.
- `aesmodes/api.py`: the request handlers, now shared by the Flask server and the browser version.
- `tools/build_site.py`: builds the web version; `.github/workflows/pages.yml` runs the tests and
  publishes the site on every push to `main`.
- `tests/test_api_and_site.py`: handler tests, a standard-library-only check for the browser files,
  and build tests (214 tests in total).
### Changed
- MixColumns uses precomputed GF(2⁸) multiplication tables: about 5× faster (same results).
- The page uses relative paths and shows a loading screen while Python starts in the browser.

## [0.5.0] – Step 9: AES-192 and AES-256
### Added
- `aes_core.py`: the `AES` class now supports 128-, 192- and 256-bit keys (10, 12 or 14 rounds). The key
  expansion handles N<sub>k</sub> = 4, 6 and 8, including AES-256's extra SubWord step. `AES128` remains as
  another name for the class.
- All five modes accept 16-, 24- or 32-byte keys.
- Learning app: an AES-128 / 192 / 256 selector under every key field; the AES page, key expansion
  page (52 / 60 words, AES-256 SubWord step) and explanations adapt to the key size; the FIPS-197
  example button loads Appendix B, C.2 or C.3 depending on the size.
- `tests/test_key_sizes.py`: FIPS-197 A.2/A.3 and C.1–C.3, NIST SP 800-38A first blocks for every mode
  with AES-192/256, pycryptodome cross-checks, server tests (81 new tests, 204 in total).
- CLI: `python -m aesmodes --key <48 or 64 hex digits>`.

## [0.4.0] – Step 8: the learning app
### Added
- `aesmodes/web/`: an interactive learning app (`python -m aesmodes.web`), a Flask server plus a
  LaTeX-style web page with four sections: Inside AES (41 steps with per-operation visuals and
  explanations), Key expansion, Modes of operation (padding view, block diagrams with real values,
  encrypt/decrypt), and Experiments (ECB picture, bit flip, zero-IV leak, comparison table).
- `aesmodes/explain.py`: converts the core's intermediate values into step-by-step data.
- KaTeX 0.16 bundled in `aesmodes/web/static/vendor/katex/`, so formulas and Computer Modern fonts work offline.
- `tests/test_web.py`: server tests against FIPS-197 values and the modes library.
- `docs/web-app.md` and screenshots in `docs/images/`.
### Changed
- Decrypt functions accept `strip_padding=False` to inspect damaged ciphertexts (used by the bit-flip experiment).
- `requirements.txt` now includes Flask.

## [0.3.0] – Steps 4–7: CBC, CFB, OFB and CTR
### Added
- `aesmodes/modes.py`: CBC, CFB (full-block), OFB and CTR, each with encrypt/decrypt and per-block
  `BlockStep` records; `encrypt()` / `decrypt()` entry points for any mode; zero IV by default;
  CTR initial counter accepted as a hex string, int or 16 bytes (wraps mod 2^128).
- `tests/test_modes.py`: NIST SP 800-38A vectors (F.2.1, F.3.13, F.4.1, F.5.1), pycryptodome
  comparison, round trips for every mode, counter handling, and error-propagation tests.
- Docs: `docs/cbc.md`, `docs/cfb.md`, `docs/ofb.md`, `docs/ctr.md`, `docs/modes-comparison.md`.
- CLI: `python -m aesmodes modes "message"` encrypts a message in all five modes, block by block.

## [0.2.0] – Step 2 & 3: padding and ECB
### Added
- `aesmodes/padding.py`: zeros + pad-count padding (ANSI X.923 style), with validation on removal.
- `aesmodes/modes.py`: ECB encryption and decryption, plus the `ModeResult` / `BlockStep` structures
  that record each block for the GUI.
- Tests: `tests/test_padding.py`, `tests/test_ecb.py` (NIST SP 800-38A F.1.1 vectors, ECB-pattern demo).
- Docs: `docs/padding.md`, `docs/ecb.md`.

## [0.1.0] – Step 1: AES-128 core
### Added
- `aesmodes/aes_core.py`: AES-128 from scratch (computed S-box, key expansion, round operations,
  encrypt/decrypt one block, optional step-by-step trace).
- `aesmodes/__main__.py`: command-line demo (`python -m aesmodes`).
- Tests against FIPS-197 vectors and pycryptodome.
- Project setup: README, docs, pyproject, requirements, .gitignore, MIT license.
