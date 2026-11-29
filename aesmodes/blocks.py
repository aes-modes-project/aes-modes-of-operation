"""
blocks.py - what every mode of operation shares, written once.

    BlockStep, ModeResult    the result types (one BlockStep per block, so the web app
                             can show each mode step by step)
    xor_bytes, split_blocks  byte helpers
    check_* , finish         input checks and padding removal used by all five modes
    counter_to_int/block     the CTR counter

The modes themselves live in one file each: ecb.py, cbc.py, cfb.py, ofb.py, ctr.py.
modes.py puts them together behind encrypt() / decrypt().

Conventions (from the project specification):
    * key       : 16, 24 or 32 bytes (AES-128 / AES-192 / AES-256)
    * padding   : zeros + pad-count byte (see padding.py), applied in ALL modes
    * IV        : 16 zero bytes for CBC / CFB / OFB
    * CTR       : initial counter chosen by the user, +1 per block (mod 2^128)

Notation used in the comments:
    P_i plaintext block, C_i ciphertext block, E_K / D_K AES encrypt / decrypt,
    (+) XOR, IV = C_0 = O_0 = 00..00
"""

from dataclasses import dataclass, field
from typing import List, Optional, Union

from .aes_core import key_params
from .padding import BLOCK_SIZE, unpad

ZERO_IV = bytes(BLOCK_SIZE)
MODE_NAMES = ("ECB", "CBC", "CFB", "OFB", "CTR")


# --------------------------------------------------------------------------
# Result types
# --------------------------------------------------------------------------
@dataclass
class BlockStep:
    """What happened to one block."""
    index: int                        # block number, starting at 1
    block_in: bytes                   # plaintext block (encrypt) / ciphertext block (decrypt)
    aes_input: bytes                  # what was fed into AES
    aes_output: bytes                 # what AES produced
    block_out: bytes                  # resulting ciphertext / plaintext block
    xor_with: Optional[bytes] = None  # value XORed with the data (None for ECB)
    note: str = ""                    # the formula used for this block


@dataclass
class ModeResult:
    mode: str                         # "ECB", "CBC", ...
    operation: str                    # "encrypt" or "decrypt"
    output: bytes                     # ciphertext, or plaintext with padding removed
    padded: bytes                     # padded plaintext (encrypt) / decrypted text before unpadding
    steps: List[BlockStep] = field(default_factory=list)
    iv: Optional[bytes] = None        # IV used (CBC/CFB/OFB)
    counter: Optional[int] = None     # initial counter used (CTR)

    def hex(self) -> str:
        return self.output.hex()


# --------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------
def xor_bytes(a: bytes, b: bytes) -> bytes:
    return bytes(x ^ y for x, y in zip(a, b))


def split_blocks(data: bytes) -> List[bytes]:
    return [data[i:i + BLOCK_SIZE] for i in range(0, len(data), BLOCK_SIZE)]


def check_key(key: bytes) -> None:
    key_params(key)          # raises ValueError unless the key is 16, 24 or 32 bytes


def check_iv(iv: bytes) -> None:
    if len(iv) != BLOCK_SIZE:
        raise ValueError("IV must be exactly 16 bytes.")


def check_ciphertext(ct: bytes) -> None:
    if len(ct) == 0 or len(ct) % BLOCK_SIZE != 0:
        raise ValueError(
            f"Ciphertext length must be a positive multiple of {BLOCK_SIZE} bytes "
            f"(got {len(ct)})."
        )


def finish(padded: bytes, strip_padding: bool) -> bytes:
    """Remove the padding after decryption (or keep it, e.g. to inspect damaged data)."""
    return unpad(padded) if strip_padding else padded


def counter_to_int(counter: Union[int, bytes, str]) -> int:
    """Accept the initial counter as an int, 16 bytes, or a hex string (up to 32 digits)."""
    if isinstance(counter, int):
        value = counter
    elif isinstance(counter, (bytes, bytearray)):
        if len(counter) != BLOCK_SIZE:
            raise ValueError("Counter given as bytes must be exactly 16 bytes.")
        value = int.from_bytes(counter, "big")
    elif isinstance(counter, str):
        h = counter.strip().replace(" ", "")
        if h.lower().startswith("0x"):
            h = h[2:]
        if not h or len(h) > 32 or any(c not in "0123456789abcdefABCDEF" for c in h):
            raise ValueError("Counter must be 1 to 32 hex digits.")
        value = int(h, 16)
    else:
        raise TypeError("Counter must be an int, 16 bytes, or a hex string.")
    if not 0 <= value < 2 ** 128:
        raise ValueError("Counter must be between 0 and 2^128 - 1.")
    return value


def counter_block(initial: int, i: int) -> bytes:
    """T_i = (initial + i) mod 2^128, as a 16-byte big-endian block (i starts at 0)."""
    return ((initial + i) % (1 << 128)).to_bytes(BLOCK_SIZE, "big")


def check_strip_padding(strip_padding: bool) -> None:
    if not isinstance(strip_padding, bool):
        raise ValueError("strip_padding must be True or False.")


def as_bytes(value, field: str) -> bytes:
    """Accept any bytes-like value (bytes, bytearray, memoryview) for a key, IV or data."""
    if not isinstance(value, (bytes, bytearray, memoryview)):
        raise ValueError(f"{field} must be bytes.")
    return bytes(value)
