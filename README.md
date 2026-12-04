# AES Modes of Operation

[![Tests and web version](https://github.com/aes-modes-project/aes-modes-of-operation/actions/workflows/pages.yml/badge.svg)](https://github.com/aes-modes-project/aes-modes-of-operation/actions/workflows/pages.yml)

### Open the website: **[aes-modes-project.github.io/aes-modes-of-operation](https://aes-modes-project.github.io/aes-modes-of-operation/)**

A free website that lets anyone **encrypt and decrypt with AES** in one click, and teaches **how AES
and its five modes of operation work**, step by step, with your own key and text.

| **Learn AES** | **Encrypt & Decrypt** | **News** and **Videos & courses** |
|---|---|---|
| A numbered path: how AES works (with *your* key and plaintext, every step), key expansion, the five modes block by block, experiments, advantages and disadvantages of each mode, and a quiz with **new questions every time**. | Pick a mode, generate or paste a key, get the ciphertext. **Messages, files, images and videos** (up to 25 MB; images and videos are previewed and play back after decrypting), copy/paste buttons, Hex/Base64, *Decrypt this*, right-click to decrypt, Ctrl+Enter. | Recent AES research (IACR ePrint, arXiv) and headlines, refreshed on every publish; recommended videos, courses and reading. |

Also on every page:

- **AES Assistant** (RAG): ask a question in plain words. It finds the right passages in the site's lessons (BM25) and, with **AI answers** turned on, **Qwen3** (a small open language model) writes the answer from them, running **on your device** with WebLLM + WebGPU: no server, no API key. Without WebGPU it shows the best passage.
- **Light and dark theme**, and **Get the app** in the top bar: install it on iPhone, Android or desktop (opens full screen, works offline).
- A **cover page** with a live AES animation (real ciphertexts), and a **Back** button on every inner page.

Nothing to install: the website runs the project's own Python code directly in your browser.

An educational implementation of **AES** (with **128-, 192- and 256-bit keys**) written from scratch in Python, together with its five
classic **modes of operation**: ECB, CBC, CFB, OFB and Counter (CTR).

![The cover page](docs/images/cover.png)

| Encrypt & Decrypt: messages, files, images, videos | Learn AES |
|---|---|
| ![Encrypting an image](docs/images/encrypt-image.png) | ![Learn AES overview](docs/images/home.png) |

> **Educational use only.** This project follows the course specification (for example, an
> all-zero IV), which is deliberately predictable so results can be checked by hand. Do not use it to
> protect real data; use a vetted library such as `cryptography` or `pycryptodome` instead.

---

## Project specification

> *Implement AES in 5 modes: ECB, CBC, CFB, OFB, and Counter mode where the user will set the initial
> counter value (padding of last block should be done with zeroes along with count of pad size;
> Initial vectors should be set to zeroes).*

| Requirement | How it is implemented |
|---|---|
| Block cipher | AES-128, AES-192 and AES-256 (FIPS-197), implemented from scratch: no crypto library is used for encryption |
| Modes | ECB, CBC, CFB, OFB, CTR |
| Initial vector | 16 zero bytes (`00…00`) for CBC, CFB and OFB |
| Counter | 128-bit initial value entered by the user, incremented by 1 per block (mod 2¹²⁸) |
| Padding | Zero bytes, last byte = number of padding bytes (ANSI X.923 style), see [docs/padding.md](docs/padding.md) |

## Roadmap

- [x] **Step 1 – AES-128 core**: key expansion, round operations, encrypt/decrypt one block, step trace
- [x] **Step 2 – Padding**: zeros + pad-count byte
- [x] **Step 3 – ECB mode**
- [x] **Step 4 – CBC mode**
- [x] **Step 5 – CFB mode** (full-block, CFB-128)
- [x] **Step 6 – OFB mode**
- [x] **Step 7 – CTR mode** (user-defined initial counter)
- [x] **Step 8 – Learning app**: AES step-by-step visualizer, key expansion, mode diagrams, experiments ([docs](docs/web-app.md))
- [x] **Step 9 – AES-192 and AES-256**: all three key sizes in the core, all five modes and the learning app
- [x] **Step 10 – Web version**: the learning app online on GitHub Pages, with tests run on every push
- [x] **Step 11 – File encryption**: real files in any mode and key size, now part of Encrypt & Decrypt ([docs](docs/encryptor.md))
- [x] **Step 12 – Instructor feedback**: one app with *Encrypt & Decrypt* (quick use) and *Learn AES* (pros and cons of each mode, quiz), usability helpers, all team members' work merged
- [x] **Step 13 – Going further**: your own input in *How AES works*, a quiz that changes every time, the AES Assistant, a News page and the **Birthday attack simulator**
- [ ] **Step 14 – Report and presentation**: written report, live demo ([demo script](#live-demo-script)), video

## Team & contributions

| Member | Code they own | Tests and docs |
|---|---|---|
| **Nour Al Khatib** | AES core (`aes_core.py`, `fastaes.py`), padding, CTR (`ctr.py`), `modes.py`, the web app (Encrypt & Decrypt + Learn AES), file encryption, the installable app, integration | FIPS-197 / NIST tests, site tests, most of `docs/` |
| **Christy Khaddaa** | ECB and CBC (`ecb.py`, `cbc.py`), with text input and all key sizes | `tests/test_christy_ecb_cbc.py` |
| **Carla Doumit** | CFB and OFB (`cfb.py`, `ofb.py`, one shared loop per mode), the feedback values in the block diagrams, the first "Use AES" page and its how-to guide | `tests/test_cfb_ofb.py` (50 tests), `docs/cfb-ofb-verification.md` |
| **Andrew Sleiman** | The desktop app (`desktop.py`, Tkinter, all five modes) | `tests/test_andrew_ctr.py` |

The commit history shows each person's own commits (see *Insights → Contributors* on GitHub).
To add or change something, follow [CONTRIBUTING.md](CONTRIBUTING.md): every change goes through a pull request.

## Repository structure

```
aes-modes-of-operation/
├── aesmodes/                  # the Python package
│   ├── aes_core.py            # AES block cipher, 128/192/256-bit keys (one 16-byte block)
│   ├── fastaes.py             # table-based AES (same results, ~7x faster) for real files
│   ├── padding.py             # zeros + pad-count padding
│   ├── blocks.py              # what all modes share: result types, checks, CTR counter
│   ├── ecb.py                 # ECB  ┐
│   ├── cbc.py                 # CBC  │ one file per mode
│   ├── cfb.py                 # CFB  │
│   ├── ofb.py                 # OFB  │
│   ├── ctr.py                 # CTR  ┘
│   ├── modes.py               # the front door: encrypt() / decrypt() for any mode
│   ├── explain.py             # step-by-step data for the web app
│   ├── api.py                 # request handlers, shared by the local server and the web version
│   ├── filecrypt.py           # file encryptor: streaming modes, passwords, HMAC, .aesm format
│   ├── birthday.py            # birthday-bound experiments (paradox, truncated AES, CBC collision)
│   ├── desktop.py             # desktop app (python -m aesmodes.desktop)
│   ├── __main__.py            # command-line demo (python -m aesmodes)
│   └── web/
│       ├── server.py          # local server (python -m aesmodes.web)
│       ├── static/            # the web app: index.html, css/, js/, vendor/katex/
│       │   └── js/            # guide.js (facts about each mode, used everywhere), tool.js,
│       │                      # aes.js, keys.js, modes.js, lab.js, birthday.js, compare.js,
│       │                      # quiz.js, assistant.js + kb.js + llm-worker.js (Qwen3), news.js,
│       │                      # account.js (sign in + encrypted history), main.js, common.js
│       ├── static/sw.js, static/manifest.webmanifest, static/icons/   # installable app
│       └── encryptor/         # forwards the old Encryptor link to the main page
├── tests/                     # 470+ tests, run on every push and pull request
│   ├── test_aes_core.py       # FIPS-197 vectors + random cross-checks
│   ├── test_padding.py
│   ├── test_ecb.py            # ECB: NIST SP 800-38A F.1.1
│   ├── test_christy_ecb_cbc.py  # ECB/CBC vs NIST and the definitions, all key sizes
│   ├── test_cfb_ofb.py        # CFB/OFB feedback, error propagation, keystream reuse
│   ├── test_andrew_ctr.py     # CTR round trips and counters
│   ├── test_modes.py          # all modes: NIST vectors, error propagation
│   ├── test_key_sizes.py      # AES-192/256 in every mode
│   ├── test_package_layout.py # one file per mode, nothing defined twice
│   ├── test_web.py, test_api_and_site.py, test_tool_page.py   # web app and site build
│   ├── test_birthday.py, test_quiz.py, test_assistant.py, test_news.py  # newer features
│   └── test_filecrypt.py      # FastAES, streaming modes, .aesm files, command line
├── docs/                      # one page per topic and per mode, plus screenshots
├── tools/build_site.py        # builds the web version for GitHub Pages
├── tools/fetch_news.py        # collects the AES news (run by the workflow on every publish)
├── .github/
│   ├── workflows/pages.yml    # tests on every push and pull request; publishes from main, with fresh news
│   └── pull_request_template.md
├── CONTRIBUTING.md            # team workflow: upload → pull request → review
├── CHANGELOG.md               # what changed in each step
├── requirements.txt, requirements-dev.txt, pyproject.toml
├── LICENSE
└── README.md
```

## Getting started

Requires **Python 3.10+**.

```bash
# 1. Create and activate a virtual environment
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate

# 2. Install dependencies (Flask for the app, pytest + pycryptodome for the tests)
pip install -r requirements-dev.txt

# 3. Run the tests
python -m pytest -v

# 4. Start the learning app (opens http://127.0.0.1:8455 in your browser)
python -m aesmodes.web

# 5. Or use the command line: AES key schedule + round-by-round trace
python -m aesmodes

# 6. Encrypt a message in all five modes, block by block
python -m aesmodes modes "Hello, AES modes!"
python -m aesmodes modes "Hello" --key 000102030405060708090a0b0c0d0e0f --counter ff

# 7. Or the desktop app (Tkinter)
python -m aesmodes.desktop
```

In VS Code: open the folder, press `⇧⌘P` → **Python: Select Interpreter** → choose `.venv`, then
use the **Testing** sidebar to run the tests.

## The app

There are two ways to open it, and both run the same code:

- **Online:** **https://aes-modes-project.github.io/aes-modes-of-operation/**. GitHub publishes it automatically after every push to `main`, once the
  tests pass. The browser loads Python (Pyodide) and runs the project's own `aesmodes/*.py` files,
  so no server is needed. The first visit takes a few seconds to load.
- **On your computer:** `python -m aesmodes.web` starts a local Python server at
  http://127.0.0.1:8455. This also works offline, for example during a presentation.

| Section | What it teaches |
|---|---|
| **1 · How AES works** | Type your own key and plaintext, press Encrypt: the ciphertext appears at once, and every step uses your input. **Decrypt** runs the inverse cipher step by step (InvShiftRows, InvSubBytes, InvMixColumns, round keys in reverse). Step through every state of the block (41, 49 or 57 for AES-128/192/256): S-box lookup, animated ShiftRows, MixColumns matrix maths in GF(2⁸), bit-level AddRoundKey |
| **2 · Key expansion** | How each of the 44, 52 or 60 key words is built (RotWord, SubWord, Rcon, and AES-256's extra SubWord) |
| **3 · Modes of operation** | Encrypt or decrypt any message; see the padding byte by byte and a block diagram with every real value |
| **4 · Experiments** | The ECB picture, flipping one ciphertext bit, what a zero IV leaks, and the **Birthday attack simulator** (see below) |
| **5 · Compare modes** | Advantages and disadvantages of each mode, when to use it, a "which mode fits my needs?" helper, the properties table |
| **6 · Quiz** | Ten questions, **different every time** (a question bank plus questions generated with random numbers: padding, XOR, rounds, counters, bit flips), each explained with a link back to the right page |
| **Videos & courses** (top bar) | Recommended videos (Computerphile, Christof Paar), Coursera courses (Stanford, Colorado) and reading (NIST standards, textbooks) |

Two more parts of the site:

- **AES Assistant**: the chat button on every page answers questions from the site's own lessons
  and links to the right page (in-browser retrieval, no AI service or API key).
- **Accounts** (*Sign in* in the top bar): create an account and everything you encrypt or decrypt
  (message, ciphertext, key, mode, files used) is saved on the **My history** page, where you can search
  it, open an item again, export it or delete it. The history is **encrypted with AES-256** using a key
  made from your password (PBKDF2), and stays on your device: there is no server and nothing is uploaded.
- **News**: recent AES research and headlines, refreshed each time the website is published
  (`tools/fetch_news.py`).

| How AES works, with your own input | Birthday attack simulator |
|---|---|
| ![How AES works](docs/images/aes-yours.png) | ![Birthday analysis](docs/images/birthday-analysis.png) |
| ![SubBytes](docs/images/aes-subbytes.png) | ![MixColumns](docs/images/aes-mixcolumns.png) |
| ![Compare modes](docs/images/compare.png) | ![Quiz](docs/images/quiz.png) |
| ![AES Assistant](docs/images/assistant.png) | ![News](docs/images/news.png) |
| ![AES-256 key expansion](docs/images/keys-aes256-subword.png) | ![Dark theme](docs/images/tool-dark.png) |

![CBC block diagram with real values](docs/images/modes-cbc-chain.png)

![My history: the encrypted history of a signed-in user](docs/images/account-history.png)

![The ECB picture](docs/images/lab-ecb-picture.png)

Every value is computed by the Python code in `aesmodes/`. The browser only draws. See
[docs/web-app.md](docs/web-app.md) for how it works.

## Birthday attack simulator

*Learn AES → Experiments → 4.4.* It shows **by experiment** that collisions in a block cipher appear after
about 2<sup>b/2</sup> blocks (the *birthday bound*), and that this depends on the **block size**, not the key size.
Full AES blocks would need about 2<sup>64</sup> blocks, so the outputs are **truncated to 8, 16 or 24 bits**:
a simulation of the bound, not an attack on AES.

| Experiment | What you do and see |
|---|---|
| **1 · Birthday paradox** | Draw random 8/16/24-bit values until one repeats; your runs are compared with the expected √(π/2 · 2<sup>b</sup>) |
| **2 · AES collisions** | Encrypt different blocks with one random AES-128/192/256 key (our own AES), truncate, stop at the first match; the full ciphertexts still differ |
| **3 · Analysis** | Repeat many times with fresh keys and plot the empirical collision probability against the theory, for AES-128, AES-192 and AES-256: the three curves coincide |
| **4 · CBC collision** | CBC with a toy 16-bit block cipher (a Feistel network built from AES): two equal ciphertext blocks reveal P<sub>i</sub> ⊕ P<sub>j</sub> = C<sub>i−1</sub> ⊕ C<sub>j−1</sub>, the idea behind Sweet32 |

The code is in [`aesmodes/birthday.py`](aesmodes/birthday.py) (experiments, theory) and
[`aesmodes/web/static/js/birthday.js`](aesmodes/web/static/js/birthday.js) (controls and chart); it runs in the
browser through Pyodide like the rest of the site. Tests: `tests/test_birthday.py`.

| | |
|---|---|
| ![Empirical vs theoretical collision probability](docs/images/birthday-analysis.png) | ![CBC collision](docs/images/birthday-cbc.png) |

## Encrypting files

On **Encrypt & Decrypt**, switch from *Message* to **File**, drop any file (up to 25 MB) and click
Encrypt: you get `name.aesm`. To open it, choose *Decrypt*, drop the `.aesm` file and use the same key.

- Any of **ECB, CBC, CFB, OFB or CTR**, and **AES-128, 192 or 256** (the key on the page).
- The `.aesm` file stores the mode, key size, IV or counter and the original file name, so decrypting
  needs only the key; an **HMAC-SHA256 tag** detects a wrong key or any changed byte.

The same format works on the command line (with a password or a hex key):

```bash
python -m aesmodes.filecrypt encrypt report.pdf --mode CTR --bits 256      # asks for a password
python -m aesmodes.filecrypt decrypt report.pdf.aesm
```

See [docs/encryptor.md](docs/encryptor.md) for the file format and how it works.

## Usage (library)

Every key field in the app has an **AES-128 / AES-192 / AES-256** selector.

```python
from aesmodes import AES, format_state

aes = AES(bytes.fromhex("000102030405060708090a0b0c0d0e0f"))   # 16, 24 or 32 bytes

trace = []                                     # optional: collect every intermediate state
ct = aes.encrypt_block(bytes.fromhex("00112233445566778899aabbccddeeff"), trace)
print(ct.hex())                                # 69c4e0d86a7b0430d8cdb78070b4c55a

for step in trace[:3]:
    print(step["round"], step["step"])
    print(format_state(step["state"]))
```

### Encrypting a message with a mode

```python
from aesmodes import encrypt, decrypt

key = bytes.fromhex("2b7e151628aed2a6abf7158809cf4f3c")   # or a 24- / 32-byte key for AES-192 / AES-256

res = encrypt("CBC", key, b"Hello, AES modes!")         # zero IV, zero+count padding
print(res.hex())                                        # 32 bytes: 17 + 15 padding
for s in res.steps:                                     # what happened to each block
    print(s.index, s.note)
    print("   in ", s.block_in.hex(), " xor ", s.xor_with.hex())
    print("   AES", s.aes_input.hex(), "->", s.aes_output.hex())
    print("   out", s.block_out.hex())

print(decrypt("CBC", key, res.output).output)           # b'Hello, AES modes!'

# CTR mode: the user chooses the initial counter (hex string, int or 16 bytes)
ct = encrypt("CTR", key, b"Hello", counter="f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff").output
print(decrypt("CTR", key, ct, counter="f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff").output)
```

Each mode also has its own functions (`cbc_encrypt`, `ctr_decrypt`, …). `ModeResult` holds the
output, the padded data, the IV or counter used, and one `BlockStep` per block.

## Verification

The AES core is checked against the official **FIPS-197** test vectors for all three key sizes (key
expansion A.1–A.3, Appendix B, and C.1–C.3) and against `pycryptodome` on hundreds of random keys
and blocks.

All five modes are checked against the **NIST SP 800-38A** test vectors (F.1.1, F.2.1, F.3.13, F.4.1,
F.5.1), against `pycryptodome` with the zero IV, with round trips for many message lengths, and with
error-propagation tests that confirm the behaviour described in
[docs/modes-comparison.md](docs/modes-comparison.md). AES-192 and AES-256 are also checked against the NIST SP 800-38A vectors in every mode.
Run `python -m pytest -v` to see all 470+ tests. GitHub runs them too, on every push.

## Live demo script

For the presentation (about 4 minutes). Start the app with `python -m aesmodes.web` so it works offline.

1. **Encrypt & Decrypt page.** Pick **CBC**, click **Generate** for an AES-256 key, click **Example**, press **Encrypt**.
2. Switch the output to **Base64**, then click **Decrypt this**: the message comes back with the same settings.
3. Click **Generate** again and decrypt: show the clear error with a wrong key.
4. Select the ciphertext, **right-click → Decrypt this**.
5. Switch to **CTR**, set the initial counter with the shuffle button, encrypt, and show that the receiver needs the same counter.
6. Click **Explain step by step**: the same message on *Learn › Modes*, block by block.
7. **How AES works:** type your own key and a 16-character plaintext, press **Encrypt**: the ciphertext appears, then step through the rounds with your own bytes.
8. **Experiments:** the ECB picture, flip one bit, then the **Birthday attack simulator**: run *Analysis* at 16 bits and show the three key sizes on one curve, then the *CBC collision*.
9. **Compare modes:** tick "parallel" and "no error spread" in the helper; CTR is the answer.
10. Finish with two quiz questions (they change every time).

## References

- NIST **FIPS-197**, *Advanced Encryption Standard (AES)*
- NIST **SP 800-38A**, *Recommendation for Block Cipher Modes of Operation*
- W. Stallings, *Cryptography and Network Security: Principles and Practice*

## License

MIT, see [LICENSE](LICENSE).
