"""
cbc.py - CBC, Cipher Block Chaining (written by Christy Khaddaa).

    C_i = E_K(P_i (+) C_{i-1})      P_i = D_K(C_i) (+) C_{i-1}      C_0 = IV

Each plaintext block is XORed with the previous ciphertext block before it is
encrypted, so every ciphertext block depends on all the blocks before it and
repeated blocks are hidden. Encryption is sequential; decryption can run in parallel.
Plaintext can be bytes or text (text is encoded as UTF-8).
"""

from .aes_core import AES
from .blocks import (
    ZERO_IV, BlockStep, ModeResult, as_bytes, check_ciphertext, check_iv, check_key,
    check_strip_padding, finish, split_blocks, xor_bytes,
)
from .padding import pad


def cbc_encrypt(key: bytes, plaintext, iv: bytes = ZERO_IV) -> ModeResult:
    key, iv = as_bytes(key, "Key"), as_bytes(iv, "IV")
    check_key(key)
    check_iv(iv)
    aes = AES(key)
    if isinstance(plaintext, str):
        plaintext = plaintext.encode("utf-8")
    padded = pad(as_bytes(plaintext, "Plaintext"))
    previous_cipher = iv
    steps = []
    for index, plain in enumerate(split_blocks(padded), start=1):
        mixed = xor_bytes(plain, previous_cipher)
        cipher = aes.encrypt_block(mixed)
        steps.append(BlockStep(index, plain, mixed, cipher, cipher,
                               xor_with=previous_cipher, note="C_i = E_K(P_i ⊕ C_{i-1})"))
        previous_cipher = cipher

    ciphertext = b"".join(step.block_out for step in steps)
    return ModeResult("CBC", "encrypt", ciphertext, padded, steps, iv=iv)


def cbc_decrypt(key: bytes, ciphertext: bytes, iv: bytes = ZERO_IV,
                strip_padding: bool = True) -> ModeResult:
    key, iv = as_bytes(key, "Key"), as_bytes(iv, "IV")
    ciphertext = as_bytes(ciphertext, "Ciphertext")
    check_key(key)
    check_iv(iv)
    check_ciphertext(ciphertext)
    check_strip_padding(strip_padding)
    aes = AES(key)
    previous_cipher = iv
    steps = []
    for index, cipher in enumerate(split_blocks(ciphertext), start=1):
        decrypted = aes.decrypt_block(cipher)
        plain = xor_bytes(decrypted, previous_cipher)
        steps.append(BlockStep(index, cipher, cipher, decrypted, plain,
                               xor_with=previous_cipher, note="P_i = D_K(C_i) ⊕ C_{i-1}"))
        previous_cipher = cipher

    padded = b"".join(step.block_out for step in steps)
    return ModeResult("CBC", "decrypt", finish(padded, strip_padding), padded, steps, iv=iv)
