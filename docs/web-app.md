# The website

Online at **https://aes-modes-project.github.io/aes-modes-of-operation/** · Locally: `python -m aesmodes.web` ·
Code: [`aesmodes/web/`](../aesmodes/web/) and [`aesmodes/api.py`](../aesmodes/api.py)

The website opens on a **cover page** (an animated background of hex bytes and a live AES example with real
ciphertexts) with two buttons, *Encrypt & Decrypt* and *Learn AES*. The top bar has the parts below; every inner
page except Learn AES has a **Back** button (to the previous page, or the cover).

![The cover page](images/cover.png)

The parts, plus the helpers on every page:

| Part | For | What it does |
|---|---|---|
| **Learn AES** | students | an overview and six numbered lessons: How AES works, Key expansion, Modes of operation, Experiments, Compare modes, Quiz |
| **Encrypt & Decrypt** | everyone | encrypt or decrypt a message or a file with any mode and key size |
| **News** | everyone | recent AES research and headlines, refreshed on every publish |
| **Videos & courses** | everyone | recommended videos, online courses and reading |
| **AES Assistant** | everyone | the chat button: a RAG chatbot; finds the lesson passages and, with AI answers on, Qwen3 writes the answer on your device |
| **Get the app** | everyone | installs the site as an app on iPhone, Android and desktop (instructions or the browser's install prompt) |
| **Light / dark** | everyone | the moon button switches the theme |

**No cryptography is done in JavaScript.** Every number on screen comes from the project's Python code
(`aes_core.py`, `fastaes.py`, the mode files, `explain.py`, `birthday.py`, `filecrypt.py`) through the
request handlers in `api.py`. The JavaScript only draws.

```
 browser (static/)                         Python (aesmodes/)
 ┌─────────────────────────────┐  JSON   ┌──────────────────────────────────────┐
 │ index.html, css, js         │ ──────► │ api.py         (request handlers)    │
 │ draws matrices, diagrams,   │ ◄────── │ explain.py, birthday.py, filecrypt.py│
 │ charts; KaTeX for formulas  │         │ aes_core.py, fastaes.py, modes, …    │
 └─────────────────────────────┘         └──────────────────────────────────────┘
   online: the Python runs in the browser (Pyodide) · locally: in a small Flask server
```

![Learn AES overview](images/home.png)

## Two ways to run it

| | Online (GitHub Pages) | Local |
|---|---|---|
| How to open | https://aes-modes-project.github.io/aes-modes-of-operation/ | `python -m aesmodes.web` → http://127.0.0.1:8455 |
| Where the Python runs | in your browser, with [Pyodide](https://pyodide.org) (Python compiled to WebAssembly) | in the Flask server on your computer |
| Needs installing | nothing | Python + `pip install -r requirements.txt` |
| Works offline | no | yes |
| Updated | automatically after every push to `main` | when you pull the latest code |

Both versions use the **same request handlers** (`aesmodes/api.py`), which call the same AES and
modes code, so they always give identical results. When the page loads, it tries `api/version`. If a
local server answers, it uses the server; otherwise it loads Pyodide and the files
the `aesmodes/*.py` files listed in `py/files.json`, and runs them in the browser. The footer
shows which one is in use.

### How the online version is published

`.github/workflows/pages.yml` runs on every push to `main`:

1. **test**: installs `requirements-dev.txt` and runs all tests. If any test fails, nothing is published.
2. **deploy**: collects the latest AES news (`tools/fetch_news.py`), downloads Pyodide with
   `npm pack pyodide@0.26.4`, runs `python tools/build_site.py --pyodide <folder>`, and publishes the
   resulting `_site/` folder to GitHub Pages.

The workflow also runs on every pull request (tests only), and it can be started by hand from the Actions tab (*Run workflow*) to refresh the News page.

One-time setup (already done for this repo): **Settings → Pages → Build and deployment → Source: GitHub
Actions**.

To build the web version yourself: download Pyodide (`npm pack pyodide@0.26.4 && tar xzf pyodide-*.tgz`),
then run `python tools/build_site.py --pyodide package` and serve `_site/` with any web server, for
example `python -m http.server -d _site`.

## Running it locally

```bash
source .venv/bin/activate
pip install -r requirements.txt       # installs Flask
python -m aesmodes.web                # opens http://127.0.0.1:8455
```

Options: `--port 9000` to use another port, `--no-browser` to not open the browser automatically.
Stop it with **Ctrl+C**. The default port 8455 avoids port 5000, which macOS uses for AirPlay.

## The pages

### Encrypt & Decrypt
Pick a **mode** (with a one-line description and a link to its pros and cons), a **key** (AES-128, 192 or
256; *Generate*, *Example key*, copy and paste buttons), and type a **message** or drop a **file**, an
**image** or a **video**. Images and videos are previewed, the encrypted bytes are drawn as pixels (noise),
and after decrypting the image is shown and the video plays on the page.
CBC, CFB and OFB use the all-zero IV of the specification; CTR has its own initial counter (random button).
Helpers: Hex/Base64 output, *Auto copy & paste*, *Decrypt this* / *Swap*, *Copy all details*, download,
<kbd>Ctrl</kbd>+<kbd>Enter</kbd>, and a **right-click menu** on any selected text (*Decrypt this*,
*Encrypt this*, *Explain step by step*). Files become `name.aesm` (see [encryptor.md](encryptor.md)).

| Light | Dark | An image |
|---|---|---|
| ![Encrypt & Decrypt](images/tool.png) | ![Encrypt & Decrypt, dark theme](images/tool-dark.png) | ![Encrypting an image](images/encrypt-image.png) |

### 1 · How AES works
Type **your own key** (or press **Generate** for a random one; every key field on the learning pages has it) **and plaintext** (16 characters, as text or hex) and press **Encrypt**: the ciphertext
appears at once, with *Copy* and *Jump to the last step*. Then step through every state of the block
(**41, 49 or 57** steps for AES-128/192/256) with the buttons, the timeline, the slider or the ← → keys;
every step uses your own bytes and round keys. *Official example* loads the FIPS-197 one.

Switch to **Decrypt** (or click *Decrypt this* under a result) to run the **inverse cipher** on a 32-hex-digit
ciphertext block: AddRoundKey with the last round key, then per round InvShiftRows (rows slide right),
InvSubBytes (the inverse S-box), AddRoundKey with the round keys in reverse order, and InvMixColumns
(matrix 0e 0b 0d 09); the final round has no InvMixColumns.

| Operation | What you see |
|---|---|
| Input | your characters, their bytes, and how they fill the 4×4 state column by column |
| SubBytes | before/after and the full S-box with the looked-up row, column and result highlighted |
| ShiftRows | an animation of the rows rotating left by 0, 1, 2 and 3 places |
| MixColumns | the matrix multiplication for the chosen column, and the GF(2⁸) products for one byte |
| AddRoundKey | state ⊕ round key, and the XOR of one byte bit by bit |

| Your own input | SubBytes | MixColumns |
|---|---|---|
| ![How AES works with your input](images/aes-yours.png) | ![SubBytes](images/aes-subbytes.png) | ![MixColumns](images/aes-mixcolumns.png) |

### 2 · Key expansion
All 44, 52 or 60 words of the key schedule. *Expand key* plays them one by one (pause, step with ← →, or click any word) and shows how each was made: RotWord → SubWord →
⊕ Rcon every N<sub>k</sub> words, the extra SubWord of AES-256, or the plain XOR with the word
N<sub>k</sub> places back.

![AES-256 key expansion](images/keys-aes256-subword.png)

### 3 · Modes of operation
Pick a mode, type a message, encrypt or decrypt. The page shows the mode's formulas, the **padding**
byte by byte, and a **block diagram with the real values** of every block and the chaining arrows.
Click a block to see its formula with the actual numbers and open its AES encryption in lesson 1.

![CBC chain](images/modes-cbc-chain.png)

### 4 · Experiments
1. **The ECB picture problem.** A picture encrypted with all five modes: ECB keeps the outline, the
   others look like noise. You can use your own image.
2. **Flip one bit.** How many plaintext bits break in each block, for every mode.
3. **What a zero IV gives away.** Two similar messages, identical ciphertext blocks highlighted.
4. **Birthday attack simulator.** The birthday paradox with 8/16/24-bit values, collisions of
   truncated AES outputs, empirical vs theoretical collision probability for AES-128/192/256 (an
   SVG chart: the key size does not move the bound), and a CBC ciphertext collision with a toy
   16-bit block cipher that reveals P<sub>i</sub> ⊕ P<sub>j</sub>. Truncation keeps it fast; it
   simulates the bound, it does not attack AES.

| ECB picture | Birthday analysis | CBC collision |
|---|---|---|
| ![ECB picture](images/lab-ecb-picture.png) | ![Birthday analysis](images/birthday-analysis.png) | ![CBC collision](images/birthday-cbc.png) |

### 5 · Compare modes
A card per mode with **advantages, disadvantages and when to use it**, a "which mode fits my needs?"
helper, and the properties table.

### 6 · Quiz
Ten questions, **new ones every time**: six from a bank and four generated with random numbers
(padding, XOR, ShiftRows, rounds, CTR counters, key words, bit flips). Each answer is explained, with a
link back to the right lesson.

| Compare modes | Quiz |
|---|---|
| ![Compare modes](images/compare.png) | ![Quiz](images/quiz.png) |

### Videos & courses (top bar)
Recommended videos, online courses and reading (NIST standards, textbooks), next to News as extra material.

### News and the AES Assistant
**News** lists recent AES papers (IACR ePrint, arXiv) and headlines (Google News), collected by
`tools/fetch_news.py` every time the site is published.

The **AES Assistant** is a RAG chatbot (retrieval-augmented generation) that runs entirely in the browser:

1. **Retrieval** (`assistant.js`): about 76 passages (`static/js/kb.js`, the mode facts in `guide.js`, the quiz
   explanations) are ranked with **BM25** against the question.
2. **Generation** (optional, *AI answers*): **Qwen3** (1.7B, or 0.6B for older devices), an open language model,
   runs on the visitor's device with [WebLLM](https://github.com/mlc-ai/web-llm) and WebGPU in a background
   thread (`static/js/llm-worker.js`). It gets the 3 best passages as context, a system prompt that keeps it to the
   lessons, and the last two exchanges, and streams its answer, followed by links to the lessons it used.
3. **Fallback**: AI answers off, still loading, or no WebGPU (Safari, Firefox) → the best passage is shown as is.

The model is a one-time download (about 1 GB or 400 MB) kept in the browser's cache; nothing typed leaves the device.

| AES Assistant | News |
|---|---|
| ![AES Assistant](images/assistant.png) | ![News](images/news.png) |

### Accounts and My history (top bar)
*Sign in* opens the account page. Because the site has no server, accounts live in the browser
(`static/js/account.js`):

1. **Create account**: a random 16-byte salt is generated and **PBKDF2-SHA-256** (250 000 rounds) turns the
   password into a 256-bit key. Only the salt and a short check value encrypted with that key are stored;
   the password never is.
2. **Sign in**: the key is derived again; if the check value decrypts (AES-GCM rejects a wrong key), the
   password was right.
3. **History**: every Encrypt / Decrypt (text, file, image, video, and *How AES works*) adds an entry with the
   mode, key size, key, counter, input and result (for files: names and sizes). The list is stored as one
   JSON value encrypted with **AES-256-GCM** (Web Crypto) in `localStorage` (`aes.vault.<user>`), up to 500 entries.
4. **Keep me signed in** stores the key in IndexedDB as a non-extractable `CryptoKey`, so a reload keeps
   you signed in without saving the password.

The history page has search, an Encrypted / Decrypted filter, *Open again*, copy, delete, clear,
export (JSON, not encrypted), a switch to stop saving, sign out and delete account. Each browser has its
own accounts (no sync between devices), and a forgotten password cannot be recovered.

![My history](images/account-history.png)

## Server API

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/api/version` | – | the package version |
| GET | `/api/sbox` | – | S-box and inverse S-box |
| POST | `/api/aes` | `key` (32/48/64 hex digits), `block`, `blockFormat` (`hex`/`text`) | 41/49/57 steps with before/after states, round keys, MixColumns detail, `keyBits`, `rounds` |
| POST | `/api/keys` | `key` | the 44/52/60 words and how each was computed |
| POST | `/api/mode` | `mode`, `operation`, `key`, `data`, `dataFormat`, `counter` | output, padding, one record per block |
| POST | `/api/bitflip` | `key`, `message`, `byte`, `bit`, `counter` | damaged bits per block for each mode |
| POST | `/api/image` | `mode`, `key`, `pixels` (base64), `counter` | encrypted pixels (base64) |
| POST | `/api/file/encrypt` | `mode`, `key`, `counter`, `name`, `data` (base64) | the `.aesm` file (base64) |
| POST | `/api/file/decrypt` | `key`, `data` (base64) | the original file, its name, mode and key size |
| POST | `/api/birthday/paradox` | `bits` (8/16/24) | draws until the first repeat, the values, theory |
| POST | `/api/birthday/aes` | `bits`, `key` or `keyBits` | the two plaintexts and ciphertexts whose truncated outputs match |
| POST | `/api/birthday/analysis` | `bits`, `trials`, `keySizes` | empirical and theoretical probability on a grid of n |
| POST | `/api/birthday/cbc` | `message`, `key` | the colliding pair and the leaked P<sub>i</sub> ⊕ P<sub>j</sub> |

Errors come back as HTTP 400 with `{"error": "..."}`, for example for a wrong key length or bad padding
after decrypting with the wrong key.

## Files

| File | Purpose |
|---|---|
| `aesmodes/api.py` | the request handlers, shared by the Flask server and the in-browser version |
| `aesmodes/explain.py` | step-by-step data for the lessons |
| `aesmodes/birthday.py` | the birthday-bound experiments |
| `aesmodes/filecrypt.py` | the `.aesm` file format |
| `aesmodes/web/server.py`, `__main__.py` | the local server (`python -m aesmodes.web`) |
| `static/index.html` | all pages and their text |
| `static/css/style.css` | the look: pastel and grey, light and dark themes |
| `static/js/common.js` | Python start-up (Pyodide or server), `api()`, drawing helpers |
| `static/js/main.js` | navigation, Back button, theme, install button |
| `static/js/tool.js` | Encrypt & Decrypt |
| `static/js/aes.js`, `keys.js`, `modes.js`, `lab.js`, `birthday.js`, `compare.js`, `quiz.js` | one file per lesson or experiment |
| `static/js/guide.js` | the facts about each mode, used on every page |
| `static/js/assistant.js`, `kb.js` | the AES Assistant and what it knows |
| `static/js/account.js` | sign in / create account and the encrypted history (My history page) |
| `static/js/news.js`, `static/news.json` | the News page and its data |
| `static/manifest.webmanifest`, `static/sw.js`, `static/icons/` | the installable app |
| `static/vendor/katex/` | KaTeX (MIT license), bundled so formulas work offline |
| `tools/build_site.py`, `tools/fetch_news.py` | build the website, collect the news |
| `.github/workflows/pages.yml` | tests, news, and publishing |

Tests: `tests/test_web.py`, `test_api_and_site.py` and `test_tool_page.py` check the pages and the API
against FIPS-197 and the core code; `test_birthday.py`, `test_quiz.py`, `test_assistant.py` and
`test_news.py` cover the newer parts; `test_account.py` checks the account page is wired up and runs
`tests/account_check.js` (Node) to test the encryption of the history.
