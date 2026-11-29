"""
cfb.py - CFB, Cipher Feedback, full-block CFB-128 (written by Carla Doumit).

    C_i = P_i (+) E_K(C_{i-1})      P_i = C_i (+) E_K(C_{i-1})      C_0 = IV

AES encrypts the previous ciphertext block and the result is XORed with the data,
which turns AES into a self-synchronising stream cipher. Decryption also uses AES
*encryption*: the inverse cipher is never needed. Encryption and decryption share
one loop, _cfb(); the only difference is which block is fed back.
"""

from typing import List

from .aes_core import AES
from .blocks import (
    ZERO_IV, BlockStep, ModeResult, check_ciphertext, check_iv, check_key, finish,
    split_blocks, xor_bytes,
)
from .padding import pad


def _cfb(key: bytes, data: bytes, iv: bytes, decrypting: bool) -> List[BlockStep]:
    """Process full blocks; in both directions the feedback is ciphertext."""
    aes = AES(key)
    steps, prev = [], iv
    for i, blk in enumerate(split_blocks(data), start=1):
        o = aes.encrypt_block(prev)
        out = xor_bytes(blk, o)
        note = "P_i = C_i ⊕ E_K(C_{i-1})" if decrypting \
            else "C_i = P_i ⊕ E_K(C_{i-1})"
        steps.append(BlockStep(i, blk, prev, o, out, xor_with=o, note=note))
        # Encryption produces ciphertext; decryption receives it as input.
        prev = blk if decrypting else out
    return steps


def cfb_encrypt(key: bytes, plaintext: bytes, iv: bytes = ZERO_IV) -> ModeResult:
    check_key(key)
    check_iv(iv)
    padded = pad(plaintext)
    steps = _cfb(key, padded, iv, decrypting=False)
    out = b"".join(s.block_out for s in steps)
    return ModeResult("CFB", "encrypt", out, padded, steps, iv=iv)


def cfb_decrypt(key: bytes, ciphertext: bytes, iv: bytes = ZERO_IV,
                strip_padding: bool = True) -> ModeResult:
    check_key(key)
    check_iv(iv)
    check_ciphertext(ciphertext)
    steps = _cfb(key, ciphertext, iv, decrypting=True)
    padded = b"".join(s.block_out for s in steps)
    return ModeResult("CFB", "decrypt", finish(padded, strip_padding), padded, steps, iv=iv)
