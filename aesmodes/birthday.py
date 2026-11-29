"""
birthday.py - the birthday bound, shown by experiment.

The birthday paradox: among only 23 people, two share a birthday with probability > 1/2.
In general, drawing random values from N = 2^b possibilities, a repeat (a "collision")
is expected after about sqrt(pi/2 * N) draws, i.e. about 2^(b/2), not 2^b.

For a block cipher this matters because of the BLOCK size, not the key size: AES has
128-bit blocks, so after about 2^64 blocks under one key, two ciphertext blocks are
likely to be equal, and in CBC mode an equal pair leaks the XOR of two plaintext blocks.
2^64 blocks is far too many to try here, so the experiments truncate AES outputs to
8, 16 or 24 bits. That is a simulation of the bound, not an attack on AES.

Experiments (all used by the web page through api.py):

    paradox(bits)              random b-bit values until one repeats
    aes_collision(bits, key)   AES_K(T), AES_K(T+1), ... truncated to b bits until two match
    analysis(bits, trials)     repeat the AES experiment, empirical vs theoretical probability,
                               for AES-128, AES-192 and AES-256
    cbc_collision(message)     CBC with a toy 16-bit block cipher built from AES: find two
                               equal ciphertext blocks and recover P_i XOR P_j from them

AES itself is the project's own implementation (fastaes.FastAES, which the tests check
against aes_core.AES and the FIPS-197 vectors).
"""

import math
import random
from typing import Dict, List, Optional

from .fastaes import FastAES

BITS = (8, 16, 24)
KEY_SIZES = (128, 192, 256)
MAX_TRIALS = 1000


def _check_bits(bits) -> int:
    bits = int(bits)
    if bits not in BITS:
        raise ValueError("Output size must be 8, 16 or 24 bits.")
    return bits


def _rng(seed) -> random.Random:
    return random.Random(seed) if seed is not None else random.SystemRandom()


# ------------------------------------------------------------------ theory
def expected_samples(bits: int) -> float:
    """Average number of draws until the first repeat, ~ sqrt(pi/2 * N) (+ 2/3)."""
    n = 2 ** bits
    return math.sqrt(math.pi * n / 2) + 2 / 3


def theory_probability(n: int, bits: int) -> float:
    """Exact probability of at least one repeat among n draws from 2^bits values."""
    big = 2 ** bits
    if n > big:
        return 1.0
    p_none = 1.0
    for i in range(1, n):
        p_none *= 1 - i / big
    return 1 - p_none


def theory_curve(grid: List[int], bits: int) -> List[float]:
    """theory_probability for every n of an increasing grid, in one pass."""
    big = 2 ** bits
    out, p_none, i = [], 1.0, 1
    for n in grid:
        while i < n:
            p_none *= max(0.0, 1 - i / big)
            i += 1
        out.append(1 - p_none)
    return out


def half_point(bits: int) -> int:
    """Smallest n with a collision probability of at least 1/2 (~ 1.1774 * 2^(b/2))."""
    big, p_none, n = 2 ** bits, 1.0, 1
    while 1 - p_none < 0.5:
        p_none *= 1 - n / big
        n += 1
    return n


def _summary(bits: int) -> dict:
    return {"bits": bits, "space": 2 ** bits, "expected": round(expected_samples(bits), 1),
            "half": half_point(bits), "sqrt": round(2 ** (bits / 2), 1)}


# ------------------------------------------------------------------ 1. random values
def paradox(bits, seed=None) -> dict:
    """Draw random b-bit values until one repeats."""
    bits = _check_bits(bits)
    rng = _rng(seed)
    seen: Dict[int, int] = {}
    values: List[int] = []
    while True:
        v = rng.getrandbits(bits)
        if v in seen:
            first = seen[v]
            values.append(v)
            break
        seen[v] = len(values)
        values.append(v)
    samples = len(values)
    width = (bits + 3) // 4
    return {
        **_summary(bits),
        "samples": samples,
        "first": first,                          # 0-based indexes of the matching pair
        "second": samples - 1,
        "value": format(v, f"0{width}x"),
        "values": [format(x, f"0{width}x") for x in values[-400:]],
        "offset": max(0, samples - 400),         # index of values[0]
        "probabilityAtSamples": round(theory_probability(samples, bits), 4),
    }


# ------------------------------------------------------------------ 2. AES outputs
def _truncate(block: bytes, bits: int) -> int:
    return int.from_bytes(block, "big") >> (128 - bits)


def _first_collision(aes: FastAES, start: int, bits: int):
    """Encrypt start, start+1, ... (all different plaintexts) until two truncated outputs match."""
    seen: Dict[int, int] = {}
    i = 0
    while True:
        t = _truncate(aes.encrypt_block(((start + i) % (1 << 128)).to_bytes(16, "big")), bits)
        if t in seen:
            return seen[t], i, t
        seen[t] = i
        i += 1


def aes_collision(bits, key: bytes, start: Optional[int] = None, seed=None) -> dict:
    """Encrypt different plaintext blocks with one key; truncate to `bits`; stop at the first match."""
    bits = _check_bits(bits)
    aes = FastAES(bytes(key))
    if start is None:
        start = _rng(seed).getrandbits(128)
    i, j, t = _first_collision(aes, start, bits)
    p_i = ((start + i) % (1 << 128)).to_bytes(16, "big")
    p_j = ((start + j) % (1 << 128)).to_bytes(16, "big")
    c_i, c_j = aes.encrypt_block(p_i), aes.encrypt_block(p_j)
    width = (bits + 3) // 4
    return {
        **_summary(bits),
        "keyBits": len(key) * 8,
        "samples": j + 1,
        "first": i, "second": j,
        "plaintexts": [p_i.hex(), p_j.hex()],
        "ciphertexts": [c_i.hex(), c_j.hex()],
        "truncated": format(t, f"0{width}x"),
        "fullEqual": c_i == c_j,                 # always False: AES is a permutation
        "probabilityAtSamples": round(theory_probability(j + 1, bits), 4),
    }


# ------------------------------------------------------------------ 3. analysis
def default_trials(bits: int) -> int:
    return {8: 400, 16: 100, 24: 20}[bits]


def analysis(bits, trials=None, key_sizes=KEY_SIZES, seed=None, points: int = 48) -> dict:
    """Repeat aes_collision `trials` times per key size (fresh random key and start each time).

    Returns the empirical probability "a collision within n blocks" next to the theoretical
    birthday probability, on the same grid of n."""
    bits = _check_bits(bits)
    trials = default_trials(bits) if trials in (None, "", 0) else int(trials)
    if not 1 <= trials <= MAX_TRIALS:
        raise ValueError(f"Trials must be between 1 and {MAX_TRIALS}.")
    key_sizes = [int(k) for k in key_sizes]
    if any(k not in KEY_SIZES for k in key_sizes):
        raise ValueError("Key sizes must be 128, 192 or 256.")
    rng = _rng(seed)
    top = max(4, int(3.2 * 2 ** (bits / 2)))
    step = max(1, top // points)
    grid = list(range(0, top + 1, step))
    series = []
    for kb in key_sizes:
        counts = []
        for _ in range(trials):
            aes = FastAES(rng.getrandbits(kb).to_bytes(kb // 8, "big"))
            counts.append(_first_collision(aes, rng.getrandbits(128), bits)[1] + 1)
        counts.sort()
        empirical, k = [], 0
        for n in grid:
            while k < len(counts) and counts[k] <= n:
                k += 1
            empirical.append(round(k / trials, 4))
        series.append({"keyBits": kb, "counts": counts, "mean": round(sum(counts) / trials, 1),
                       "median": counts[trials // 2], "empirical": empirical})
    return {**_summary(bits), "trials": trials, "grid": grid,
            "theory": [round(p, 4) for p in theory_curve(grid, bits)], "series": series}


# ------------------------------------------------------------------ 4. CBC collision
class ToyCipher:
    """A 16-bit block cipher built from AES: a 4-round Feistel network whose round
    function is one byte of AES_K(round, x). Being a Feistel network it is a true
    permutation (invertible), like a real block cipher, just with tiny blocks."""

    ROUNDS = 4

    def __init__(self, key: bytes):
        aes = FastAES(bytes(key))
        self.f = [[aes.encrypt_block(bytes([r, x]) + bytes(14))[0] for x in range(256)]
                  for r in range(self.ROUNDS)]

    def encrypt(self, v: int) -> int:
        left, right = v >> 8, v & 255
        for r in range(self.ROUNDS):
            left, right = right, left ^ self.f[r][right]
        return (left << 8) | right

    def decrypt(self, v: int) -> int:
        left, right = v >> 8, v & 255
        for r in reversed(range(self.ROUNDS)):
            left, right = right ^ self.f[r][left], left
        return (left << 8) | right


DEFAULT_SECRET = (
    "Meeting notes, strictly confidential. The new access code for the lab is 4471 and the "
    "backup server password will change on Friday. Payroll moves to the second bank account "
    "from next month. Do not forward this message. "
)


def _two(b: bytes) -> str:
    return "".join(chr(c) if 32 <= c < 127 else "." for c in b)


def cbc_collision(message: str = "", key: bytes = b"", min_blocks: int = 700, seed=None) -> dict:
    """CBC-encrypt a long message with the 16-bit toy cipher and a random IV; look for
    C_i = C_j. Then E(P_i xor C_{i-1}) = E(P_j xor C_{j-1}) and, E being a permutation,
    P_i xor P_j = C_{i-1} xor C_{j-1}: the attacker learns it from the ciphertext alone."""
    rng = _rng(seed)
    text = (message or DEFAULT_SECRET).encode("utf-8")
    if not text:
        raise ValueError("Type a message.")
    data = text
    while len(data) < 2 * min_blocks:              # repeat the message to get enough blocks
        data += b" " + text
    data = data[: 2 * max(min_blocks, len(text) // 2)]
    if len(data) % 2:
        data += b" "
    key = bytes(key) or bytes(16)
    toy = ToyCipher(key)
    blocks = [int.from_bytes(data[k:k + 2], "big") for k in range(0, len(data), 2)]
    for attempt in range(1, 21):
        iv = rng.getrandbits(16)
        prev, cts = iv, []
        for p in blocks:
            prev = toy.encrypt(p ^ prev)
            cts.append(prev)
        seen: Dict[int, int] = {}
        hit = None
        for j, c in enumerate(cts):
            if c in seen:
                hit = (seen[c], j)
                break
            seen[c] = j
        if hit:
            break
    if not hit:
        raise ValueError("No collision found; try a longer message.")
    i, j = hit
    chain = [iv] + cts                             # chain[k] is C_{k-1} for block k (0-based)
    leak = chain[i] ^ chain[j]
    p_i, p_j = blocks[i], blocks[j]
    assert p_i ^ p_j == leak                       # the identity the page explains
    assert all(toy.decrypt(c) ^ q == p for c, q, p in zip(cts, [iv] + cts, blocks))
    h = lambda v: format(v, "04x")                 # noqa: E731
    pb = lambda v: v.to_bytes(2, "big")            # noqa: E731
    return {
        "blocks": len(blocks), "attempts": attempt, "iv": h(iv),
        "i": i, "j": j,
        "c": h(cts[i]),
        "prevI": h(chain[i]), "prevJ": h(chain[j]),
        "leak": h(leak),
        "pI": h(p_i), "pJ": h(p_j), "pIText": _two(pb(p_i)), "pJText": _two(pb(p_j)),
        "recoveredJ": _two(pb(leak ^ p_i)),
        "expected": round(expected_samples(16), 1),
        "probability": round(theory_probability(len(blocks), 16), 4),
    }
