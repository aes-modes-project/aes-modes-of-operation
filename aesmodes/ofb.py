"""
ofb.py - OFB, Output Feedback (written by Carla Doumit).

    O_i = E_K(O_{i-1}), O_0 = IV      C_i = P_i (+) O_i      P_i = C_i (+) O_i

AES keeps encrypting its own output to make a keystream that does not depend on the
message, so it can be computed in advance and bit errors do not spread. Encryption
and decryption are the same operation and share one loop, _ofb().
"""

from typing import List

from .aes_core import AES
from .blocks import (
    ZERO_IV, BlockStep, ModeResult, check_ciphertext, check_iv, check_key, finish,
    split_blocks, xor_bytes,
)
from .padding import pad


def _ofb(key: bytes, data: bytes, iv: bytes, decrypting: bool) -> List[BlockStep]:
    """Process full blocks using AES output as feedback, regardless of direction."""
    aes = AES(key)
    steps, prev = [], iv
    for i, blk in enumerate(split_blocks(data), start=1):
        o = aes.encrypt_block(prev)
        out = xor_bytes(blk, o)
        note = "P_i = C_i ⊕ O_i,  O_i = E_K(O_{i-1})" if decrypting \
            else "C_i = P_i ⊕ O_i,  O_i = E_K(O_{i-1})"
        steps.append(BlockStep(i, blk, prev, o, out, xor_with=o, note=note))
        # Unlike CFB, neither the plaintext nor ciphertext is fed back.
        prev = o
    return steps


def ofb_encrypt(key: bytes, plaintext: bytes, iv: bytes = ZERO_IV) -> ModeResult:
    check_key(key)
    check_iv(iv)
    padded = pad(plaintext)
    steps = _ofb(key, padded, iv, decrypting=False)
    out = b"".join(s.block_out for s in steps)
    return ModeResult("OFB", "encrypt", out, padded, steps, iv=iv)


def ofb_decrypt(key: bytes, ciphertext: bytes, iv: bytes = ZERO_IV,
                strip_padding: bool = True) -> ModeResult:
    check_key(key)
    check_iv(iv)
    check_ciphertext(ciphertext)
    steps = _ofb(key, ciphertext, iv, decrypting=True)
    padded = b"".join(s.block_out for s in steps)
    return ModeResult("OFB", "decrypt", finish(padded, strip_padding), padded, steps, iv=iv)
