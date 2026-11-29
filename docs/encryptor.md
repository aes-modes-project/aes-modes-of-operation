# File encryption (.aesm)

File encryption is part of the main page: **Encrypt & Decrypt → File**. (The old separate
Encryptor address now forwards there.) The page sends the file to the request handlers in
`aesmodes/api.py` (`/api/file/encrypt`, `/api/file/decrypt`), which use `aesmodes/filecrypt.py`.
On the website this Python runs **inside your browser** (Pyodide), so the file is never uploaded.

| Encrypting a file | Decrypting the .aesm file |
|---|---|
| ![Encrypt a file](images/encryptor-file.png) | ![Decrypt a file](images/encryptor-decrypt.png) |

## Using it

1. Open **Encrypt & Decrypt**, keep **Encrypt**, and switch from *Message* to **File**.
2. Pick the **mode** (ECB, CBC, CFB, OFB or CTR) and the **key**: AES-128, 192 or 256, typed or made
   with **Generate**. CBC, CFB and OFB use the all-zero IV of the project specification; CTR uses the
   initial counter on the page.
3. Drop any file (up to 25 MB) and press **Encrypt**, then **Save file**: you get `name.aesm`.
4. To get it back: choose **Decrypt**, drop the `.aesm` file, use the **same key**, press **Decrypt**
   and save the original file. The mode, key size, counter and file name are read from the file.

A wrong key or a changed byte is detected (HMAC tag) and reported instead of giving a broken file.

## How it works

```
 Encrypt & Decrypt page (tool.js)          aesmodes/api.py  →  aesmodes/filecrypt.py
   file drop, key, mode, Save file  ─────►   /api/file/encrypt     ├─ fastaes.py  (AES rounds)
                                    ◄─────   /api/file/decrypt     ├─ blocks.py   (counters, modes)
                                                                   └─ padding.py  (zeros + pad count)
 (on the website the Python runs in the browser with Pyodide; locally in the Flask server)
```

* **Same Python code.** The website, the local server, the command line and the tests all run the
  same `aesmodes/*.py` files.
* **FastAES** (`fastaes.py`). The teaching `AES` class computes every step separately so the learning
  app can display it. It takes about 7 s per MB. `FastAES` merges SubBytes, ShiftRows and MixColumns
  into four 256-entry lookup tables (*T-tables*). The tables are built from our own S-box and GF(2⁸)
  multiplication, so the AES itself is still ours. The tests check that it gives exactly the same
  output as `AES` (FIPS-197 vectors plus thousands of random blocks).
* **Streaming modes** (`filecrypt.ModeStream`). They work like `modes.py` but keep only the chaining
  value (previous ciphertext block, OFB register or counter), so data can be processed in chunks.
  The tests check that the output is byte-for-byte equal to `modes.py`.
* **Passwords → keys** (command line). PBKDF2-HMAC-SHA256 with 200,000 iterations and a random 16-byte salt gives the
  AES key plus a separate 32-byte MAC key. Because the salt is random, the same password gives a
  different key every time.
* **Integrity.** None of the five modes notices a wrong key or a changed ciphertext on its own: they
  just output garbage. An HMAC-SHA256 tag over the whole container (*encrypt-then-MAC*) is checked
  before decrypting, so the page can say "wrong key, or the file was changed".

## The `.aesm` format

All integers are big-endian.

| Offset | Size | Field |
|---|---|---|
| 0 | 4 | magic `AESM` |
| 4 | 1 | version (1) |
| 5 | 1 | mode: 0 ECB, 1 CBC, 2 CFB, 3 OFB, 4 CTR |
| 6 | 1 | key length in bytes (16, 24, 32) |
| 7 | 1 | key source: 0 hex key, 1 password |
| 8 | 1 | flags: bit 0 = IV/counter chosen by the user or zero |
| 9 | 4 | PBKDF2 iterations (0 for a hex key) |
| 13 | 16 | salt |
| 29 | 16 | IV (CBC/CFB/OFB) or initial counter (CTR) |
| 45 | 2 | file-name length *n* |
| 47 | *n* | original file name (UTF-8) |
| 47+*n* | … | ciphertext, padded with zeros + pad-count byte |
| end−32 | 32 | HMAC-SHA256 of everything before it |

The library can also write a message as a text token: `AESM1:` followed by the base64 of the same container.

## Command line

```bash
python -m aesmodes.filecrypt encrypt photo.jpg --mode CBC --bits 256          # password prompt
python -m aesmodes.filecrypt encrypt photo.jpg --mode CTR --key 000102…1f --counter 00…01
python -m aesmodes.filecrypt decrypt photo.jpg.aesm -o photo-copy.jpg
```

Files encrypted on the website decrypt on the command line and the other way round (tested).

## Limits

This is educational software. It is correct and tested, but it is not audited and it is written in
pure Python. For truly sensitive data, use an established tool (age, GnuPG, your OS disk encryption).
The zero-IV option is there because the specification asks for it. With a zero IV, the same message
and key always give the same ciphertext.
