"""Install the exact weights used for Səda, verifying all file digests."""

import hashlib
import shutil
import time
import urllib.request
from pathlib import Path

folder = Path(__file__).resolve().parent / "models"
base = "https://huggingface.co/hasan0v/whisper-turbo-az-ct2/resolve/e41a2b4e276d27f3416ae975dbf0d90ca352a6d2/"
asr = {
    "config.json": "b0253ea6c0d3bea6b1e19e91a02acfd3b53f4467362efcb5a3e6b16c9b3a9b7e",
    "tokenizer.json": "5c1bf30c9e716e1477bedef846b01be0013daecb89e9e3ef7ab89b23c178df1b",
    "vocabulary.json": "c69260f2ab26d659b7c398f9a2b2b48ed0df16c3b47d7326782fd9cba71690c1",
    "preprocessor_config.json": "fa8e8b5b36b1f6eedab73a97f32ce945bac01f2f7fe8996c6bbb4d032c870e34",
    "model.bin": "129f0251402a9f02c937f127d14ed29f95281e434e0477d1e94dd049de14f10b",
}


def valid(file, expected):
    if not file.is_file():
        return False
    with file.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest() == expected


def install(file, url, expected):
    if valid(file, expected):
        return
    tmp = file.with_suffix(".part")
    for i in range(3):
        try:
            print("Endirilir ·", file.name, flush=True)
            with (
                urllib.request.urlopen(url, timeout=180) as stream,
                tmp.open("wb") as out,
            ):
                shutil.copyfileobj(stream, out, 1024 * 1024)
            if not valid(tmp, expected):
                raise ValueError("SHA-256 yoxlaması uğursuz oldu · " + file.name)
            tmp.replace(file)
            return
        except (OSError, ValueError):
            if i == 2:
                raise
            time.sleep(3)


if __name__ == "__main__":
    (folder / "az").mkdir(parents=True, exist_ok=True)
    install(
        folder / "voice.onnx",
        "https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/wespeaker_en_voxceleb_resnet34_LM.onnx",
        "ce2c5db3fb2c438f1d58de35577c951bc27ea0d41ef74968de4a480a1a59e39b",
    )
    for name, sha in asr.items():
        install(folder / "az" / name, base + name, sha)
    (folder / "az" / "ready").touch()
    print("Səs modelləri hazırdır.")
