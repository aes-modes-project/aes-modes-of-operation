"""
ctr.py - CTR, Counter mode.

    T_i = (initial counter + i - 1) mod 2^128
    C_i = P_i (+) E_K(T_i)        P_i = C_i (+) E_K(T_i)

As the project specification asks, the user chooses the initial counter T_1.
Every block is independent, so CTR is fully parallel and allows random access.
(Andrew Sleiman's desktop interface, aesmodes/desktop.py, and his tests in
tests/test_andrew_ctr.py exercise this mode.)
"""

from typing import List, Union

from .aes_core import AES
from .blocks import (
    BlockStep, ModeResult, check_ciphertext, check_key, counter_block, counter_to_int,
    finish, split_blocks, xor_bytes,
)
from .padding import pad


def _ctr(key: bytes, data: bytes, initial: int, decrypting: bool) -> List[BlockStep]:
    aes = AES(key)
    steps = []
    for i, blk in enumerate(split_blocks(data), start=1):
        t = counter_block(initial, i - 1)
        o = aes.encrypt_block(t)
        out = xor_bytes(blk, o)
        note = "P_i = C_i ⊕ E_K(T_i)" if decrypting else "C_i = P_i ⊕ E_K(T_i)"
        steps.append(BlockStep(i, blk, t, o, out, xor_with=o, note=note))
    return steps


def ctr_encrypt(key: bytes, plaintext: bytes, counter: Union[int, bytes, str]) -> ModeResult:
    check_key(key)
    initial = counter_to_int(counter)
    padded = pad(plaintext)
    steps = _ctr(key, padded, initial, decrypting=False)
    out = b"".join(s.block_out for s in steps)
    return ModeResult("CTR", "encrypt", out, padded, steps, counter=initial)


def ctr_decrypt(key: bytes, ciphertext: bytes, counter: Union[int, bytes, str],
                strip_padding: bool = True) -> ModeResult:
    check_key(key)
    check_ciphertext(ciphertext)
    initial = counter_to_int(counter)
    steps = _ctr(key, ciphertext, initial, decrypting=True)
    padded = b"".join(s.block_out for s in steps)
    return ModeResult("CTR", "decrypt", finish(padded, strip_padding), padded, steps, counter=initial)
