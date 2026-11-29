"""Birthday-bound experiments (aesmodes/birthday.py) and their API routes."""
import math

import pytest

from aesmodes import birthday as bd
from aesmodes.aes_core import AES
from aesmodes.api import handle

KEY = bytes(range(16))


def test_theory_matches_the_classic_birthday_numbers():
    # 23 people, 365 days: just over one half (checked with the same formula)
    p = 1 - math.prod(1 - i / 365 for i in range(23))
    assert p == pytest.approx(0.5073, abs=1e-4)
    assert bd.theory_probability(1, 16) == 0
    assert bd.theory_probability(2, 8) == pytest.approx(1 / 256)
    assert bd.theory_probability(257, 8) == 1.0
    assert bd.half_point(16) == 302                   # ~1.1774 * 2^8
    assert bd.expected_samples(16) == pytest.approx(321.5, abs=0.1)


def test_theory_curve_equals_pointwise_formula():
    grid = [0, 1, 5, 40, 300, 900]
    assert bd.theory_curve(grid, 16) == pytest.approx([bd.theory_probability(n, 16) for n in grid])


def test_paradox_finds_a_real_repeat():
    r = bd.paradox(16, seed=1)
    assert r["first"] < r["second"] == r["samples"] - 1
    assert r["values"][r["second"] - r["offset"]] == r["value"]
    assert len(set(r["values"][:-1])) == len(r["values"]) - 1 or r["offset"] > 0


@pytest.mark.parametrize("bits", bd.BITS)
@pytest.mark.parametrize("key", [bytes(16), bytes(range(24)), bytes(range(32))])
def test_aes_collision_uses_our_aes_and_truncates(bits, key):
    r = bd.aes_collision(bits, key, seed=7)
    aes = AES(key)
    p_i, p_j = (bytes.fromhex(p) for p in r["plaintexts"])
    c_i, c_j = (bytes.fromhex(c) for c in r["ciphertexts"])
    assert p_i != p_j and c_i != c_j and not r["fullEqual"]       # different blocks, AES is a permutation
    assert aes.encrypt_block(p_i) == c_i and aes.encrypt_block(p_j) == c_j
    t = lambda c: int.from_bytes(c, "big") >> (128 - bits)        # noqa: E731
    assert t(c_i) == t(c_j) == int(r["truncated"], 16)


def test_analysis_agrees_with_theory_for_every_key_size():
    r = bd.analysis(8, trials=300, seed=3)
    assert [s["keyBits"] for s in r["series"]] == [128, 192, 256]
    assert len(r["grid"]) == len(r["theory"]) == len(r["series"][0]["empirical"])
    for s in r["series"]:
        # the key size does not change the bound: every mean is close to sqrt(pi/2 * 256) ~ 20.7
        assert abs(s["mean"] - r["expected"]) < 4
        gap = max(abs(a - b) for a, b in zip(s["empirical"], r["theory"]))
        assert gap < 0.12
        assert s["empirical"] == sorted(s["empirical"])


def test_toy_cipher_is_a_permutation():
    toy = bd.ToyCipher(KEY)
    out = [toy.encrypt(v) for v in range(1 << 16)]
    assert len(set(out)) == 1 << 16
    assert all(toy.decrypt(c) == v for v, c in list(enumerate(out))[::97])


def test_cbc_collision_leaks_the_xor_of_two_plaintext_blocks():
    r = bd.cbc_collision(key=KEY, seed=5)
    assert r["i"] < r["j"]
    assert int(r["pI"], 16) ^ int(r["pJ"], 16) == int(r["leak"], 16) == int(r["prevI"], 16) ^ int(r["prevJ"], 16)
    assert r["recoveredJ"] == r["pJText"]


def test_api_routes_and_errors():
    s, d = handle("POST", "/api/birthday/paradox", {"bits": 8})
    assert s == 200 and d["bits"] == 8
    s, d = handle("POST", "/api/birthday/aes", {"bits": 8, "keyBits": 192})
    assert s == 200 and d["keyBits"] == 192 and len(d["key"]) == 48
    s, d = handle("POST", "/api/birthday/aes", {"bits": 8, "key": KEY.hex()})
    assert s == 200 and d["key"] == KEY.hex()
    s, d = handle("POST", "/api/birthday/analysis", {"bits": 8, "trials": 20, "keySizes": [256]})
    assert s == 200 and len(d["series"]) == 1
    s, d = handle("POST", "/api/birthday/cbc", {"message": "hello world " * 10})
    assert s == 200 and d["blocks"] >= 700
    for path, body in [("paradox", {"bits": 12}), ("aes", {"bits": 8, "keyBits": 100}),
                       ("analysis", {"bits": 8, "trials": 5000}), ("analysis", {"bits": 8, "keySizes": [64]})]:
        s, d = handle("POST", f"/api/birthday/{path}", body)
        assert s == 400 and d["error"]
