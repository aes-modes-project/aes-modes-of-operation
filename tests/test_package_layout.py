"""The package keeps one implementation of everything: one file per mode, shared
pieces in blocks.py, and no function or class defined twice."""
import ast
import importlib
from collections import defaultdict
from pathlib import Path

import pytest

from aesmodes import modes

PKG = Path(__file__).resolve().parent.parent / "aesmodes"
# names that may legitimately appear in more than one module
ALLOWED = {
    "main",      # the entry point of `python -m aesmodes` and `python -m aesmodes.web`
}


def test_no_function_or_class_is_defined_twice():
    where = defaultdict(list)
    for f in PKG.rglob("*.py"):
        for node in ast.parse(f.read_text(encoding="utf-8")).body:
            if isinstance(node, (ast.FunctionDef, ast.ClassDef)):
                where[node.name].append(str(f.relative_to(PKG)))
    dup = {n: fs for n, fs in where.items() if len(fs) > 1 and n not in ALLOWED}
    assert not dup, f"defined in more than one file: {dup}"


@pytest.mark.parametrize("mode", ["ecb", "cbc", "cfb", "ofb", "ctr"])
def test_each_mode_lives_in_its_own_module(mode):
    mod = importlib.import_module(f"aesmodes.{mode}")
    for op in ("encrypt", "decrypt"):
        fn = getattr(mod, f"{mode}_{op}")
        assert getattr(modes, f"{mode}_{op}") is fn          # modes.py re-exports, never redefines


def test_result_types_are_shared():
    from aesmodes import blocks, cbc, ecb
    assert ecb.ModeResult is cbc.ModeResult is modes.ModeResult is blocks.ModeResult
    assert ecb.BlockStep is blocks.BlockStep


def test_desktop_app_imports():
    pytest.importorskip("tkinter")
    desktop = importlib.import_module("aesmodes.desktop")
    assert hasattr(desktop, "AESModesGUI")
