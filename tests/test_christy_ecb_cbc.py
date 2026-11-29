"""Tests for Christy's standalone ECB and CBC modules (aesmodes/ecb.py, aesmodes/cbc.py).

They are an independent second implementation of the two block-chaining modes, so
here they are checked against the official NIST SP 800-38A vectors and against the
main implementation in aesmodes/modes.py for every key size.
"""
import pytest

from aesmodes import cbc as christy_cbc
from aesmodes import ecb as christy_ecb
from aesmodes import modes

KEYS = {
    128: bytes.fromhex("2b7e151628aed2a6abf7158809cf4f3c"),
    192: bytes.fromhex("8e73b0f7da0e6452c810f32b809079e562f8ead2522c6b7b"),
    256: bytes.fromhex("603deb1015ca71be2b73aef0857d77811f352c073b6108d72d9810a30914dff4"),
}
NIST_P1 = bytes.fromhex("6bc1bee22e409f96e93d7e117393172a")
NIST_IV = bytes.fromhex("000102030405060708090a0b0c0d0e0f")

MESSAGES = [b"", b"a", b"Hello, AES!", b"x" * 15, b"y" * 16, b"z" * 17, bytes(range(100)),
            "Unicode text: café ☕".encode("utf-8")]


# ------------------------------------------------------------ NIST SP 800-38A (F.1.1 / F.2.1)
def test_ecb_nist_first_block():
    out = christy_ecb.ecb_encrypt(KEYS[128], NIST_P1)
    assert out.steps[0].block_out.hex() == "3ad77bb40d7a3660a89ecaf32466ef97"


def test_cbc_nist_first_block():
    out = christy_cbc.cbc_encrypt(KEYS[128], NIST_P1, iv=NIST_IV)
    assert out.steps[0].block_out.hex() == "7649abac8119b246cee98e9b12e9197d"


# ------------------------------------------------------------ same answers as modes.py
@pytest.mark.parametrize("bits", [128, 192, 256])
@pytest.mark.parametrize("msg", MESSAGES)
def test_ecb_matches_main_implementation(bits, msg):
    key = KEYS[bits]
    assert christy_ecb.ecb_encrypt(key, msg).output == modes.ecb_encrypt(key, msg).output


@pytest.mark.parametrize("bits", [128, 192, 256])
@pytest.mark.parametrize("msg", MESSAGES)
def test_cbc_matches_main_implementation(bits, msg):
    key = KEYS[bits]
    assert christy_cbc.cbc_encrypt(key, msg).output == modes.cbc_encrypt(key, msg).output


@pytest.mark.parametrize("bits", [128, 192, 256])
@pytest.mark.parametrize("msg", MESSAGES)
def test_round_trips(bits, msg):
    key = KEYS[bits]
    assert christy_ecb.ecb_decrypt(key, christy_ecb.ecb_encrypt(key, msg).output).output == msg
    assert christy_cbc.cbc_decrypt(key, christy_cbc.cbc_encrypt(key, msg).output).output == msg


def test_text_input_is_utf8_encoded():
    key = KEYS[128]
    assert christy_ecb.ecb_encrypt(key, "hi").output == christy_ecb.ecb_encrypt(key, b"hi").output


def test_ecb_leaks_repeated_blocks_but_cbc_does_not():
    key, msg = KEYS[128], b"SAME BLOCK 16 B!" * 3
    ecb_blocks = [s.block_out for s in christy_ecb.ecb_encrypt(key, msg).steps]
    cbc_blocks = [s.block_out for s in christy_cbc.cbc_encrypt(key, msg).steps]
    assert ecb_blocks[0] == ecb_blocks[1] == ecb_blocks[2]
    assert len(set(cbc_blocks[:3])) == 3


@pytest.mark.parametrize("bad", [b"", b"short", b"x" * 17])
def test_rejects_bad_ciphertext_length(bad):
    with pytest.raises(ValueError):
        christy_ecb.ecb_decrypt(KEYS[128], bad)
    with pytest.raises(ValueError):
        christy_cbc.cbc_decrypt(KEYS[128], bad)
