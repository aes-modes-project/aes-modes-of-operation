"""Accounts and the encrypted history (static/js/account.js, v0.19)."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
STATIC = ROOT / "aesmodes" / "web" / "static"


def test_account_page_is_wired_up():
    html = (STATIC / "index.html").read_text()
    assert 'id="page-account"' in html and 'id="acct-root"' in html
    assert 'href="#account" id="acct-btn"' in html
    assert 'src="static/js/account.js"' in html
    main = (STATIC / "js" / "main.js").read_text()
    assert '"account"' in main
    # the pages save to the history
    assert "App.account.add" in (STATIC / "js" / "tool.js").read_text()
    assert "App.account.add" in (STATIC / "js" / "aes.js").read_text()


def test_history_is_encrypted_with_a_password_key():
    js = (STATIC / "js" / "account.js").read_text()
    assert '"PBKDF2"' in js and "AES-GCM" in js and "length: 256" in js
    assert "ITER = 250000" in js


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js not installed")
def test_accounts_in_node():
    res = subprocess.run(["node", str(ROOT / "tests" / "account_check.js")], capture_output=True, text=True, check=True)
    r = json.loads(res.stdout)
    assert "8 characters" in r["shortPassword"]
    assert "3 to 24" in r["badName"]
    assert r["user"] == "Nour"
    assert r["count"] == 2 and r["newestFirst"] == "file"
    assert r["vaultEncrypted"] is True
    assert r["passwordStored"] is False
    assert "already used" in r["duplicate"]
    assert r["afterSignOut"] is None
    assert r["wrongPassword"] == r["unknownUser"] == "Wrong username or password."
    assert r["restored"] == ["cat.png", "Meet me at 5pm!!"]
    assert r["afterRemove"] == 1
    assert r["savingOff"] == 1
    assert r["deleted"] == [None, False, 0]
