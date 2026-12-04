"""
modes.py - the five AES modes of operation behind one front door.

    encrypt(mode, key, data, counter=None)
    decrypt(mode, key, data, counter=None, strip_padding=True)

Each mode lives in its own file:

    ecb.py  ECB  Electronic Codebook        (Christy Khaddaa)
    cbc.py  CBC  Cipher Block Chaining      (Christy Khaddaa)
    cfb.py  CFB  Cipher Feedback            (Carla Doumit)
    ofb.py  OFB  Output Feedback            (Carla Doumit)
    ctr.py  CTR  Counter                    (Nour Al Khatib)

and what they share (result types, checks, the CTR counter) is in blocks.py.
Everything is re-exported here, so `from aesmodes.modes import cbc_encrypt` works.
"""

from typing import Callable, Dict

from .aes_core import AES  # noqa: F401  (re-exported for tests that inspect the AES calls)
from .blocks import (  # noqa: F401  (re-exported)
    MODE_NAMES, ZERO_IV, BlockStep, ModeResult, counter_block, counter_to_int,
    split_blocks, xor_bytes,
)
from .cbc import cbc_decrypt, cbc_encrypt
from .cfb import cfb_decrypt, cfb_encrypt
from .ctr import ctr_decrypt, ctr_encrypt
from .ecb import ecb_decrypt, ecb_encrypt
from .ofb import ofb_decrypt, ofb_encrypt

# --------------------------------------------------------------------------
# One entry point for all modes (used by the CLI and the GUI)
# --------------------------------------------------------------------------
_ENCRYPT: Dict[str, Callable[..., ModeResult]] = {
    "ECB": ecb_encrypt, "CBC": cbc_encrypt, "CFB": cfb_encrypt,
    "OFB": ofb_encrypt, "CTR": ctr_encrypt,
}
_DECRYPT: Dict[str, Callable[..., ModeResult]] = {
    "ECB": ecb_decrypt, "CBC": cbc_decrypt, "CFB": cfb_decrypt,
    "OFB": ofb_decrypt, "CTR": ctr_decrypt,
}


def _dispatch(table, mode: str, key: bytes, data: bytes, counter, **kw) -> ModeResult:
    mode = mode.upper()
    if mode not in table:
        raise ValueError(f"Unknown mode '{mode}'. Choose one of {', '.join(MODE_NAMES)}.")
    if mode == "CTR":
        if counter is None:
            raise ValueError("CTR mode needs an initial counter value.")
        return table[mode](key, data, counter, **kw)
    return table[mode](key, data, **kw)    # ECB, or CBC/CFB/OFB with the zero IV


def encrypt(mode: str, key: bytes, plaintext: bytes, counter=None) -> ModeResult:
    """Encrypt with any mode. `counter` is required for CTR only."""
    return _dispatch(_ENCRYPT, mode, key, plaintext, counter)


def decrypt(mode: str, key: bytes, ciphertext: bytes, counter=None,
            strip_padding: bool = True) -> ModeResult:
    """Decrypt with any mode. `counter` is required for CTR only.
    With strip_padding=False the padding is kept (used to inspect damaged ciphertexts)."""
    return _dispatch(_DECRYPT, mode, key, ciphertext, counter, strip_padding=strip_padding)
