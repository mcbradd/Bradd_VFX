"""Stable gzip bodies for the currently approved lab payloads."""
from hashlib import sha256
from pathlib import Path
import gzip
import shutil
import subprocess
import tempfile
import zlib

RECIPES = {
    "c68e893f13a38a737b217fedf0796f51c5b58e8ca352573bed0ed343d6587c2f": [
        "7zip15",
        "6d9a6d43a87f069817d8d588610c208463e86016e700c30bae35d246ca53b425"
    ],
    "7977714e92c854a11faf6cf9e22f04fc1a1d845aff8388abb2f3574ae94d24ff": [
        "7zip15",
        "a57c04603293f1fb72d35963fb4bccc71a9662413350c2e305439dd5e9d57b4f"
    ],
    "995815b6bd31127475d59ba22f19eacd6c89c891241af2b197a69f28153a9e0e": [
        "zopfli3",
        "79c1ecd91598a0c4b6b92f368e571a504b44438119b34cc3766ba69fc04e1252"
    ],
    "77ac7c6ff47ccdadf18053670c7acb05cf4da10a871c95de6b87fbbeb4e4f1da": [
        "7zip15",
        "324d8bfd579aa5d48aa155be95fc858d7403e20576f61aecd969ebc6a8624f6d"
    ],
    "c0c3666e15dfcdcc79598bbdbdf079e5921497cc4fccbdbb82f53ccc98c6dd9c": [
        "7zip15",
        "eab066c24afba6cebc9c475f485c57524ec65348fa581478c2eab2033e1fe5c1"
    ],
    "a4e91d5150f558a5c2dc0e464ee18990bb0770154fa1a3de39d1e755ae0a58cd": [
        "7zip15",
        "6c3c3d2882a24eddce09c6b8a7e910b718cb47a75e9e30f78eae373810973cee"
    ],
    "d9fed16229a33cc54866cebadbc37e5f225a607ebe775c5288fdb2660731d438": [
        "7zip15",
        "42ddf122eb9f27d85d4a03aa39792fce304433d59bbbc0aca1362bd18b4faabc"
    ],
    "68f0dc5a78ba7b9d5151bb01727e364e6e3801bec66ed39edc66c65725ac5f19": [
        "7zip15",
        "a574b5f2d625f84d1a6e1ed27872bdd3a508032f9de8abd28548b7dbd8b2605d"
    ]
}
HEADER = bytes.fromhex("1f8b08000000000002ff")


def lab_gzip(raw, path, check, default):
    recipe = RECIPES.get(sha256(raw).hexdigest())
    if not recipe:
        return default(raw)
    encoder, expected = recipe
    # Retain verified existing members when rebuilding an unchanged scene.
    # New raw payloads above continue to use the original local encoder.
    if check or (path.is_file() and sha256(path.read_bytes()).hexdigest()==expected):
        encoded = path.read_bytes()
    else:
        with tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent) as folder:
            source = Path(folder) / "payload.bin"
            source.write_bytes(raw)
            if encoder == "7zip15":
                exe = shutil.which("7z") or r"C:\Program Files\7-Zip\7z.exe"
                result = subprocess.run([exe, "a", "-tgzip", "-mx=9", "-mfb=258",
                                         "-mpass=15", "-mmt=1", "-an", "-si", "-so"],
                                        input=raw, capture_output=True, check=True)
            elif encoder == "libdeflate12":
                result = subprocess.run(["libdeflate-gzip", "-12", "-c", str(source)],
                                        capture_output=True, check=True)
            elif encoder.startswith("zopfli"):
                result = subprocess.run(["zopfli", "-c", "--gzip", "--i" + encoder[6:], str(source)],
                                        capture_output=True, check=True)
            elif encoder == "zlib9":
                encoded = gzip.compress(raw, 9, mtime=0)
                result = None
            else:
                raise ValueError("Unknown lab encoder " + encoder)
            if result is not None:
                encoded = result.stdout
        if encoded[:4] != HEADER[:4]:
            raise ValueError("Unexpected gzip member")
        encoded = HEADER + encoded[10:]
    reader = zlib.decompressobj(31)
    if (encoded[:10] != HEADER or sha256(encoded).hexdigest() != expected or
            reader.decompress(encoded) + reader.flush() != raw or reader.unused_data or not reader.eof):
        raise ValueError("Compressed stream mismatch for " + str(path))
    return encoded
