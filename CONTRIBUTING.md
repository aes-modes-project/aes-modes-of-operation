# How to contribute (team workflow)

`main` is protected: nobody uploads straight into it. Every change goes through a
**pull request** that Nour reviews and merges. This keeps the live website working and
shows each person's work under their own name.

## Uploading files from the GitHub website (no setup needed)

1. Open the repository on GitHub and go to the folder where your file belongs
   (for example `aesmodes/`, `tests/` or `docs/`).
2. Click **Add file → Upload files** (or open a file and click the ✏️ pencil to edit it).
3. At the bottom, write a short message saying what you changed, for example
   *"CTR: allow a 16-byte counter"*.
4. Choose **"Create a new branch for this commit and start a pull request"** and click
   **Propose changes**, then **Create pull request**.
5. GitHub runs all the tests on your change automatically. Nour reviews it and merges it.

Always start from the **current** version of a file on GitHub. If you upload an old copy
from your laptop, it replaces everyone else's newer changes to that file.

## Working from VS Code or GitHub Desktop

1. **Pull first** (VS Code: *Sync Changes*; GitHub Desktop: *Fetch origin → Pull*).
2. Create a branch, make your changes, run `python -m pytest -q`.
3. Push the branch and open a pull request on GitHub.

## Where things live

| Folder | What goes there |
|---|---|
| `aesmodes/` | Python code: AES core, padding, **one file per mode** (`ecb.py` … `ctr.py`), shared pieces in `blocks.py` |
| `aesmodes/web/static/` | the website (Encrypt & Decrypt + Learn AES) |
| `aesmodes/web/encryptor/` | forwards the old Encryptor link to Encrypt & Decrypt |
| `tests/` | tests (`test_<topic>.py`) |
| `docs/` | explanations and screenshots |
