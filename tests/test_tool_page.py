"""Tests for the Encrypt & Decrypt tool (v0.8): Base64 ciphertext in the API and the
new pages of the web app (tool, compare, quiz) being present and wired up."""
import base64
import re
from pathlib import Path

import pytest

from aesmodes.api import handle

STATIC = Path(__file__).resolve().parent.parent / "aesmodes" / "web" / "static"
KEY = "2b7e151628aed2a6abf7158809cf4f3c"


def _mode(**body):
    status, data = handle("POST", "/api/mode", dict(key=KEY, **body))
    return status, data


@pytest.mark.parametrize("mode", ["ECB", "CBC", "CFB", "OFB", "CTR"])
def test_decrypt_accepts_base64(mode):
    _, enc = _mode(mode=mode, operation="encrypt", data="Meet me at 5pm", dataFormat="text", counter="7")
    b64 = base64.b64encode(bytes.fromhex(enc["output"])).decode()
    status, dec = _mode(mode=mode, operation="decrypt", data=b64, dataFormat="base64", counter="7")
    assert status == 200 and dec["outputText"] == "Meet me at 5pm"


def test_decrypt_base64_without_padding_and_with_spaces():
    _, enc = _mode(mode="CBC", operation="encrypt", data="x" * 20, dataFormat="text")
    b64 = base64.b64encode(bytes.fromhex(enc["output"])).decode().rstrip("=")
    spaced = " ".join(b64[i:i + 8] for i in range(0, len(b64), 8))
    status, dec = _mode(mode="CBC", operation="decrypt", data=spaced, dataFormat="base64")
    assert status == 200 and dec["outputText"] == "x" * 20


def test_decrypt_still_defaults_to_hex():
    _, enc = _mode(mode="ECB", operation="encrypt", data="hi", dataFormat="text")
    # the Learn > Modes page sends dataFormat "text" even when decrypting: treated as hex
    status, dec = _mode(mode="ECB", operation="decrypt", data=enc["output"], dataFormat="text")
    assert status == 200 and dec["outputText"] == "hi"


def test_invalid_base64_gives_a_clear_error():
    status, data = _mode(mode="ECB", operation="decrypt", data="not base64!!", dataFormat="base64")
    assert status == 400 and "Base64" in data["error"]


def test_index_has_use_and_learn_parts():
    html = (STATIC / "index.html").read_text(encoding="utf-8")
    for page in ["tool", "home", "aes", "keys", "modes", "lab", "compare", "quiz", "resources"]:
        assert f'id="page-{page}"' in html
    for js in re.findall(r'src="static/js/([\w.]+)"', html):
        assert (STATIC / "js" / js).exists(), js
    for needed in ["guide.js", "tool.js", "compare.js", "quiz.js"]:
        assert f"static/js/{needed}" in html


def test_every_tool_element_used_by_tool_js_exists():
    html = (STATIC / "index.html").read_text(encoding="utf-8")
    js = (STATIC / "js" / "tool.js").read_text(encoding="utf-8")
    ids = set(re.findall(r'\$\("#(t-[\w-]+)', js))
    missing = [i for i in ids if f'id="{i}"' not in html]
    assert not missing, missing


def test_mode_guide_covers_all_modes_with_pros_and_cons():
    guide = (STATIC / "js" / "guide.js").read_text(encoding="utf-8")
    for m in ["ECB", "CBC", "CFB", "OFB", "CTR"]:
        block = guide.split(f"  {m}: {{", 1)[1].split("\n  },", 1)[0]
        assert "pros:" in block and "cons:" in block and "use:" in block


# ------------------------------------------------------------ File mode (merged Encryptor)
@pytest.mark.parametrize("mode", ["ECB", "CBC", "CFB", "OFB", "CTR"])
def test_file_round_trip_through_the_api(mode):
    data = base64.b64encode(bytes(range(256)) * 41 + b"tail").decode()
    s1, enc = handle("POST", "/api/file/encrypt", {"mode": mode, "key": KEY, "counter": "ff", "name": "notes.pdf", "data": data})
    assert s1 == 200 and enc["name"] == "notes.pdf.aesm" and enc["mode"] == mode
    s2, dec = handle("POST", "/api/file/decrypt", {"key": KEY, "data": enc["data"]})
    assert s2 == 200 and dec["data"] == data and dec["name"] == "notes.pdf" and dec["mode"] == mode


def test_file_with_wrong_key_is_refused():
    _, enc = handle("POST", "/api/file/encrypt", {"mode": "CBC", "key": KEY, "name": "a.txt",
                                                    "data": base64.b64encode(b"secret").decode()})
    status, err = handle("POST", "/api/file/decrypt", {"key": "00" * 16, "data": enc["data"]})
    assert status == 400 and "key" in err["error"]


def test_installable_app_files():
    import json
    m = json.loads((STATIC / "manifest.webmanifest").read_text())
    assert m["display"] == "standalone"
    for icon in m["icons"]:
        assert (STATIC / icon["src"]).exists()
    assert (STATIC / "sw.js").exists() and (STATIC / "icons" / "apple-touch-icon.png").exists()
    html = (STATIC / "index.html").read_text(encoding="utf-8")
    assert 'rel="manifest"' in html and "apple-touch-icon" in html


def test_site_has_no_emoji_and_no_course_code():
    import re
    emoji = re.compile("[\U0001F300-\U0001FAFF☀-⛿️]")
    files = [STATIC / "index.html"] + sorted((STATIC / "js").glob("*.js"))
    for f in files:
        text = f.read_text(encoding="utf-8")
        assert not emoji.search(text), f"emoji in {f.name}"
        assert "EECE" not in text and "Project 8" not in text, f"course code in {f.name}"


@pytest.mark.parametrize("mode", ["ECB", "CBC", "CFB", "OFB", "CTR"])
def test_picture_experiment_matches_the_teaching_code(mode):
    """The ECB-picture experiment uses the fast AES; it must give the same bytes as the modes."""
    import os
    from aesmodes import encrypt
    from aesmodes.explain import encrypt_image
    key, pixels = bytes.fromhex(KEY), os.urandom(3000)
    assert encrypt_image(mode, key, pixels, "1") == encrypt(mode, key, pixels, counter="1").output[:3000]


def test_cover_page_navigation_and_media_kinds():
    html = (Path(__file__).resolve().parents[1] / "aesmodes/web/static/index.html").read_text(encoding="utf-8")
    js = (Path(__file__).resolve().parents[1] / "aesmodes/web/static/js/main.js").read_text(encoding="utf-8")
    assert 'id="page-welcome"' in html and 'id="cover-bg"' in html          # cover page with the animated background
    assert 'class="brand" href="#welcome"' in html                         # the logo goes home
    for kind in ("text", "file", "image", "video"):                        # what can be encrypted
        assert f'data-v="{kind}"' in html
    assert 'id="install-btn"' in html and "Get the app" in html            # app button in the top bar
    assert "Start learning" not in html and "pagers()" not in js           # no extra buttons
    assert 'current === "welcome" || current === "home"' in js             # Back hidden on the cover and Learn AES
