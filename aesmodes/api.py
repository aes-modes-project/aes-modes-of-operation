"""
api.py - the request handlers of the learning app, in plain Python.

The same handlers are used in two places:

  * the Flask server (aesmodes/web/server.py), when you run
        python -m aesmodes.web
  * the web version on GitHub Pages, where the browser runs this Python code
    itself with Pyodide (Python compiled to WebAssembly), so no server is needed.

Every handler takes the request body as a dict and returns (status, data).
Only the Python standard library is used here, so it runs in both places.

Routes:
    GET  /api/version     package version
    GET  /api/sbox        S-box and inverse S-box
    POST /api/aes         one-block AES walkthrough       {key, block, blockFormat, operation}
    POST /api/keys        key expansion details           {key}
    POST /api/mode        encrypt/decrypt in any mode     {mode, operation, key, data, dataFormat, counter}
                          (dataFormat: text|hex to encrypt, hex|base64 to decrypt)
    POST /api/bitflip     error-propagation experiment    {key, message, messageFormat, counter, byte, bit}
    POST /api/image       encrypt image pixels            {mode, key, counter, pixels (base64)}
    POST /api/file/encrypt  a whole file -> .aesm file    {mode, key, counter, name, data (base64)}
    POST /api/file/decrypt  .aesm file -> the original    {key, data (base64)}
    POST /api/birthday/paradox   random values until a repeat   {bits}
    POST /api/birthday/aes       truncated AES outputs until a match  {bits, key | keyBits}
    POST /api/birthday/analysis  empirical vs theoretical probability  {bits, trials, keySizes}
    POST /api/birthday/cbc       CBC ciphertext collision (16-bit toy cipher)  {message, key}
"""

import base64
from typing import Callable, Dict, Tuple

from . import __version__
from . import birthday as bd
from . import explain as ex
from . import filecrypt as fc
from .padding import PaddingError, pad

Response = Tuple[int, dict]


def _version(_: dict) -> dict:
    return {"version": __version__}


def _sbox(_: dict) -> dict:
    return ex.sbox_tables()


def _aes(b: dict) -> dict:
    key = ex.parse_key(b.get("key", ""))
    if b.get("operation", "encrypt") == "decrypt":
        block = ex.parse_bytes(b.get("block", ""), b.get("blockFormat", "hex"), "Ciphertext block")
        if len(block) != 16:
            raise ValueError(f"A ciphertext block is exactly 16 bytes (32 hex digits); yours is {len(block)}.")
        result = ex.aes_walkthrough(key, block, decrypt=True)
        result["note"] = None
        return result
    block = ex.parse_bytes(b.get("block", ""), b.get("blockFormat", "hex"), "Plaintext block")
    note = None
    if len(block) > 16:
        note = (f"AES encrypts one 16-byte block at a time. Your input is {len(block)} bytes, so the "
                "first 16 are shown here; the Modes page encrypts whole messages.")
        block = block[:16]
    elif len(block) < 16:
        note = (f"Your input is {len(block)} bytes, so it was padded to 16 bytes with the "
                "project's padding (zeros + pad count).")
        block = pad(block)
    result = ex.aes_walkthrough(key, block)
    result["note"] = note
    return result


def _keys(b: dict) -> dict:
    return {"keyExpansion": ex.key_expansion_details(ex.parse_key(b.get("key", "")))}


def _mode(b: dict) -> dict:
    key = ex.parse_key(b.get("key", ""))
    op = b.get("operation", "encrypt")
    fmt = b.get("dataFormat", "text")
    if op == "decrypt":                       # ciphertext is hex (default) or Base64
        fmt = "base64" if fmt == "base64" else "hex"
    data = ex.parse_bytes(b.get("data", ""), fmt, "Ciphertext" if op == "decrypt" else "Message")
    counter = b.get("counter") or None
    return ex.run_mode(b.get("mode", "ECB"), op, key, data, counter)


def _bitflip(b: dict) -> dict:
    key = ex.parse_key(b.get("key", ""))
    msg = ex.parse_bytes(b.get("message", ""), b.get("messageFormat", "text"), "Message")
    counter = b.get("counter") or "1"
    return ex.bitflip_experiment(key, msg, counter, int(b.get("byte", 0)), int(b.get("bit", 0)))


def _image(b: dict) -> dict:
    key = ex.parse_key(b.get("key", ""))
    pixels = base64.b64decode(b.get("pixels", ""))
    out = ex.encrypt_image(b.get("mode", "ECB"), key, pixels, b.get("counter") or "1")
    return {"pixels": base64.b64encode(out).decode("ascii")}


MAX_FILE = 25 * 1024 * 1024        # 25 MB, the same limit as the page


def _b64(b: dict, field: str = "data") -> bytes:
    try:
        return base64.b64decode(b.get(field, ""), validate=True)
    except (ValueError, TypeError):
        raise ValueError("The file could not be read.") from None


def _file_encrypt(b: dict) -> dict:
    """Encrypt a file into the self-describing .aesm format (filecrypt.py): it stores the
    mode, key size, IV or counter and the file name, plus an HMAC tag against tampering."""
    key = ex.parse_key(b.get("key", ""))
    data = _b64(b)
    if len(data) > MAX_FILE:
        raise ValueError("Files up to 25 MB can be encrypted here.")
    mode = b.get("mode", "CBC").upper()
    counter = (b.get("counter") or "1") if mode == "CTR" else None
    name = str(b.get("name", ""))[:200]
    blob = fc.encrypt_container(data, mode=mode, hex_key=key.hex(), counter=counter, name=name)
    return {"data": base64.b64encode(blob).decode("ascii"), "name": (name or "file") + ".aesm",
            "inBytes": len(data), "outBytes": len(blob), "mode": mode, "keyBits": 8 * len(key)}


def _file_decrypt(b: dict) -> dict:
    key = ex.parse_key(b.get("key", ""))
    blob = _b64(b)
    if len(blob) > MAX_FILE + 4096:
        raise ValueError("Files up to 25 MB can be decrypted here.")
    plain, info = fc.decrypt_container(blob, hex_key=key.hex())
    out = {"data": base64.b64encode(plain).decode("ascii"), "name": info["name"] or "decrypted-file",
           "outBytes": len(plain), "mode": info["mode"], "keyBits": info["keyBits"]}
    if info["mode"] == "CTR":
        out["counter"] = info["iv"].hex()
    return out


def _bd_paradox(b: dict) -> dict:
    return bd.paradox(b.get("bits", 16))


def _bd_key(b: dict) -> bytes:
    if b.get("key"):
        return ex.parse_key(b["key"])
    kb = int(b.get("keyBits", 128))
    if kb not in bd.KEY_SIZES:
        raise ValueError("Key size must be 128, 192 or 256 bits.")
    import secrets
    return secrets.token_bytes(kb // 8)


def _bd_aes(b: dict) -> dict:
    key = _bd_key(b)
    out = bd.aes_collision(b.get("bits", 16), key)
    out["key"] = key.hex()
    return out


def _bd_analysis(b: dict) -> dict:
    return bd.analysis(b.get("bits", 16), b.get("trials"), b.get("keySizes") or bd.KEY_SIZES)


def _bd_cbc(b: dict) -> dict:
    key = ex.parse_key(b["key"]) if b.get("key") else b""
    return bd.cbc_collision(b.get("message", ""), key)


ROUTES: Dict[Tuple[str, str], Callable[[dict], dict]] = {
    ("GET", "/api/version"): _version,
    ("GET", "/api/sbox"): _sbox,
    ("POST", "/api/aes"): _aes,
    ("POST", "/api/keys"): _keys,
    ("POST", "/api/mode"): _mode,
    ("POST", "/api/bitflip"): _bitflip,
    ("POST", "/api/image"): _image,
    ("POST", "/api/file/encrypt"): _file_encrypt,
    ("POST", "/api/file/decrypt"): _file_decrypt,
    ("POST", "/api/birthday/paradox"): _bd_paradox,
    ("POST", "/api/birthday/aes"): _bd_aes,
    ("POST", "/api/birthday/analysis"): _bd_analysis,
    ("POST", "/api/birthday/cbc"): _bd_cbc,
}

PADDING_MESSAGE = ("The padding is invalid after decryption. This usually means a wrong key, wrong "
                   "mode, wrong counter, or a damaged ciphertext. ({})")


def handle(method: str, path: str, body: dict = None) -> Response:
    """Run one request. Returns (HTTP status, JSON-ready dict)."""
    fn = ROUTES.get((method.upper(), "/" + path.lstrip("/")))
    if fn is None:
        return 404, {"error": f"Unknown request {method} {path}"}
    try:
        return 200, fn(body or {})
    except PaddingError as err:
        return 400, {"error": PADDING_MESSAGE.format(err)}
    except (ValueError, TypeError) as err:
        return 400, {"error": str(err)}
