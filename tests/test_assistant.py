"""The AES Assistant (static/js/assistant.js) finds the right lesson for common questions.
Runs the real JavaScript with Node; skipped if Node is not installed."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

CASES = [
    ("why is ECB insecure?", "ECB"),
    ("what's wrong with electronic codebook mode", "ECB"),
    ("which mode should I use for my app", "Which mode"),
    ("how many rounds does AES-256 have", "rounds"),
    ("what is an initialization vector", "IV"),
    ("what happens if I reuse a nonce", "Reusing"),
    ("how does padding work here", "Padding"),
    ("how do I encrypt a pdf file", "files"),
    ("what does MixColumns do", "MixColumns"),
    ("explain the key schedule", "Key expansion"),
    ("is aes secure against brute force", "secure"),
    ("cbc advantages and disadvantages", "CBC"),
    ("what is GCM", "GCM"),
    ("can I install it on my iphone", "Install"),
    ("I got an invalid padding error when decrypting", "decrypt"),
    ("difference between ofb and ctr", "OFB vs CTR"),
    ("why do we need modes", "Modes of operation"),
    ("how big is the key", "Key sizes"),
    ("what is the state", "state"),
]


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js not installed")
def test_assistant_says_when_it_does_not_know():
    script = Path(__file__).with_name("assistant_check.js")
    res = subprocess.run(["node", str(script), json.dumps([["tell me a joke about cats", "x"]])],
                         capture_output=True, text=True, check=True)
    assert json.loads(res.stdout)[0]["got"] is None


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js not installed")
def test_assistant_answers_common_questions():
    script = Path(__file__).with_name("assistant_check.js")
    res = subprocess.run(["node", str(script), json.dumps(CASES)], capture_output=True, text=True, check=True)
    results = json.loads(res.stdout)
    wrong = [(r["q"], r["got"]) for r in results if not r["ok"]]
    assert not wrong, wrong


def test_ai_answers_use_one_pinned_webllm_version_and_qwen3():
    """AI answers: Qwen3 through WebLLM, the same pinned version in the page and the worker."""
    import re
    from pathlib import Path
    js = Path(__file__).resolve().parents[1] / "aesmodes" / "web" / "static" / "js"
    page, worker = (js / "assistant.js").read_text(), (js / "llm-worker.js").read_text()
    v1 = re.search(r"@mlc-ai/web-llm@([\d.]+)", page).group(1)
    v2 = re.search(r"@mlc-ai/web-llm@([\d.]+)", worker).group(1)
    assert v1 == v2
    assert "Qwen3-1.7B-q4f16_1-MLC" in page and "Qwen3-0.6B-q4f16_1-MLC" in page
    assert "enable_thinking: false" in page                       # short answers, no hidden reasoning text
    assert "CONTEXT" in page and "search(q)" in page               # generation is grounded on the retrieved passages
