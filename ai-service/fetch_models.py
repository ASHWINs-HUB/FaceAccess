"""Fetch research assets only on explicit opt-in. Never import unverified ONNX files."""
import hashlib
import os
from pathlib import Path
import urllib.request
import io
import zipfile
from services.engine import HASHES

if os.getenv("RESEARCH_ONLY") != "yes":
    raise SystemExit("Review docs/recognition.md before opting into research use.")


def fetch(url):
    with urllib.request.urlopen(url, timeout=90) as response:
        return response.read(32 * 1024 * 1024)


def save(name, data):
    if hashlib.sha256(data).hexdigest() != HASHES[name]:
        raise SystemExit("Unexpected model checksum")
    root = Path(os.getenv("MODEL_DIR", "models"))
    root.mkdir(parents=True, exist_ok=True)
    (root / name).write_bytes(data)


save("yunet.onnx", fetch("https://media.githubusercontent.com/media/opencv/opencv_zoo/main/"
                         "models/face_detection_yunet/face_detection_yunet_2023mar.onnx"))
archive = fetch("https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_sc.zip")
if hashlib.sha256(archive).hexdigest() != "57d31b56b6ffa911c8a73cfc1707c73cab76efe7f13b675a05223bf42de47c72":
    raise SystemExit("Unexpected archive checksum")
with zipfile.ZipFile(io.BytesIO(archive)) as source:
    save("w600k_mbf.onnx", source.read("w600k_mbf.onnx"))
