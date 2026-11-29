"""
ecb.py - ECB, Electronic Codebook (written by Christy Khaddaa).

    C_i = E_K(P_i)          P_i = D_K(C_i)

Every block is encrypted on its own with the same key: simple and fully parallel,
but identical plaintext blocks give identical ciphertext blocks, so patterns leak.
Plaintext can be bytes or text (text is encoded as UTF-8).
"""

from .aes_core import AES
from .blocks import (
    BlockStep, ModeResult, as_bytes, check_ciphertext, check_key, check_strip_padding,
    finish, split_blocks,
)
from .padding import pad


def ecb_encrypt(key: bytes, plaintext) -> ModeResult:
    key = as_bytes(key, "Key")
    check_key(key)
    aes = AES(key)
    if isinstance(plaintext, str):
        plaintext = plaintext.encode("utf-8")
    padded = pad(as_bytes(plaintext, "Plaintext"))
    steps = []
    for index, plain in enumerate(split_blocks(padded), start=1):
        cipher = aes.encrypt_block(plain)
        steps.append(BlockStep(index, plain, plain, cipher, cipher, note="C_i = E_K(P_i)"))

    ciphertext = b"".join(step.block_out for step in steps)
    return ModeResult("ECB", "encrypt", ciphertext, padded, steps)


def ecb_decrypt(key: bytes, ciphertext: bytes, strip_padding: bool = True) -> ModeResult:
    key = as_bytes(key, "Key")
    ciphertext = as_bytes(ciphertext, "Ciphertext")
    check_key(key)
    check_ciphertext(ciphertext)
    check_strip_padding(strip_padding)
    aes = AES(key)
    steps = []
    for index, cipher in enumerate(split_blocks(ciphertext), start=1):
        plain = aes.decrypt_block(cipher)
        steps.append(BlockStep(index, cipher, cipher, plain, plain, note="P_i = D_K(C_i)"))

    padded = b"".join(step.block_out for step in steps)
    return ModeResult("ECB", "decrypt", finish(padded, strip_padding), padded, steps)
