"""
build_site.py - build the web version of the learning app (for GitHub Pages).

    python tools/build_site.py --pyodide path/to/pyodide/package [--out _site]

The result is a folder of plain files that any static web host can serve:

    _site/
    ├── index.html                 the learning app (same page as the local version)
    ├── encryptor/                 forwards the old Encryptor link to Encrypt & Decrypt
    ├── sw.js                      service worker: the site installs as an app and opens offline
    ├── static/                    css, js, KaTeX
    │   └── vendor/pyodide/        Python compiled to WebAssembly (Pyodide)
    └── py/aesmodes/*.py           the project's own Python code, run by the browser,
        └── files.json             and the list of those files (the browser reads it)

No server is needed: the page loads Pyodide and runs aesmodes/api.py in the
browser. The GitHub Actions workflow (.github/workflows/pages.yml) runs this
script on every push to main and publishes _site to GitHub Pages.

Pyodide is not stored in the repository (about 14 MB). The workflow downloads it
with `npm pack pyodide@<version>`; pass the extracted "package" folder here.
"""

import argparse
import json
import os
import re
import shutil
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATIC = ROOT / "aesmodes" / "web" / "static"
# Every module of the package goes to the browser, except the two that only make
# sense on a computer: the command-line entry point and the Tkinter desktop app.
NOT_IN_BROWSER = {"__main__.py", "desktop.py"}


def browser_py_files() -> list:
    return sorted(p.name for p in (ROOT / "aesmodes").glob("*.py") if p.name not in NOT_IN_BROWSER)
ENCRYPTOR = ROOT / "aesmodes" / "web" / "encryptor"
PYODIDE_FILES = ["pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip",
                 "pyodide-lock.json"]


def build(out: Path, pyodide: Path) -> None:
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(STATIC, out / "static")
    # Give every css/js link a version tag, so browsers never mix an old cached stylesheet
    # with a new page after an update (GitHub Pages lets browsers cache files for 10 minutes).
    stamp = (os.environ.get("GITHUB_SHA") or str(int(time.time())))[:10]
    html = (STATIC / "index.html").read_text(encoding="utf-8")
    html = re.sub(r'((?:src|href)="static/[^"?]+\.(?:css|js))"', rf'\1?v={stamp}"', html)
    (out / "index.html").write_text(html, encoding="utf-8")
    (out / "static" / "index.html").unlink()
    shutil.copytree(ENCRYPTOR, out / "encryptor")     # old /encryptor/ link -> #tool

    py_out = out / "py" / "aesmodes"
    py_out.mkdir(parents=True)
    files = browser_py_files()
    for f in files:
        shutil.copy(ROOT / "aesmodes" / f, py_out / f)
    (py_out / "files.json").write_text(json.dumps(files))   # read by common.js and worker.js

    vendor = out / "static" / "vendor" / "pyodide"
    vendor.mkdir(parents=True)
    for f in PYODIDE_FILES:
        src = pyodide / f
        if not src.exists():
            raise SystemExit(f"Missing Pyodide file: {src}")
        shutil.copy(src, vendor / f)

    shutil.copy(STATIC / "sw.js", out / "sw.js")     # service worker for the installable app (site root)
    (out / ".nojekyll").write_text("")      # serve files as they are (no Jekyll processing)
    total = sum(p.stat().st_size for p in out.rglob("*") if p.is_file())
    print(f"Built {out} ({total / 1e6:.1f} MB)")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pyodide", required=True, type=Path,
                    help="folder with pyodide.js, pyodide.asm.wasm, python_stdlib.zip, ...")
    ap.add_argument("--out", default=ROOT / "_site", type=Path)
    args = ap.parse_args()
    build(args.out, args.pyodide)


if __name__ == "__main__":
    main()
