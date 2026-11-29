"""The quiz is different every time: 6 questions from a bank + 4 generated with random numbers.
Runs the real JavaScript with Node (2000 quizzes) and checks every question is well formed and
that the generated answers are right. Skipped if Node is not installed."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js not installed")
def test_generated_quizzes_are_well_formed_and_varied():
    script = Path(__file__).with_name("quiz_check.js")
    res = subprocess.run(["node", str(script)], capture_output=True, text=True, check=True, timeout=60)
    out = json.loads(res.stdout)
    assert out["count"] == 0, out["problems"]
    assert out["distinct"] > 200          # thousands of different questions, not the same twelve
