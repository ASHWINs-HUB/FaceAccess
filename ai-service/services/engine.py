"""CPU-only YuNet detection and ArcFace inference on normalized JPEGs."""
import hashlib
import os
import threading
from pathlib import Path

os.environ["OPENCV_IO_MAX_IMAGE_PIXELS"] = "20000000"
import cv2
import numpy as np
import onnxruntime as ort

HASHES = {
    "yunet.onnx": "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4",
    "w600k_mbf.onnx": "9cc6e4a75f0e2bf0b1aed94578f144d15175f357bdc05e815e5c4a02b319eb4f",
}
VERSION = "yunet-202303-arcface-mbf-9cc6e4a7-v1"
TARGET = np.array([[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366],
                   [41.5493, 92.3655], [70.7299, 92.2041]], dtype=np.float32)


def unit(vector):
    v = np.asarray(vector, dtype=np.float32)
    norm = np.linalg.norm(v)
    if v.shape != (512,) or not np.isfinite(norm) or norm < 1e-8:
        raise ValueError("invalid embedding")
    return v / norm


def cosine(a, b):
    return float(np.clip(unit(a) @ unit(b), -1, 1))


def align(image, points):
    matrix, inliers = cv2.estimateAffinePartial2D(points, TARGET, method=cv2.LMEDS)
    if matrix is None or inliers.sum() < 4 or not np.isfinite(matrix).all():
        raise ValueError("unusable landmarks")
    return cv2.warpAffine(image, matrix, (112, 112))


class Engine:
    def __init__(self, root: Path):
        for name, expected in HASHES.items():
            if hashlib.sha256((root / name).read_bytes()).hexdigest() != expected:
                raise RuntimeError("model checksum mismatch")
        self.lock = threading.Lock()
        self.detector = cv2.FaceDetectorYN.create(
            str(root / "yunet.onnx"), "", (320, 320), 0.85, 0.3, 5000)
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        self.model = ort.InferenceSession(str(root / "w600k_mbf.onnx"),
                                          options, providers=["CPUExecutionProvider"])
        self.input_name = self.model.get_inputs()[0].name

    def embed(self, crop):
        blob = cv2.dnn.blobFromImage(crop, 1 / 127.5, (112, 112),
                                     (127.5, 127.5, 127.5), swapRB=True)
        return unit(self.model.run(None, {self.input_name: blob})[0][0])

    def extract(self, raw):
        return [vector.tolist() for vector, _ in self.observations(raw)]

    def observations(self, raw):
        if not raw.startswith(b"\xff\xd8\xff"):
            raise ValueError("expected JPEG")
        with self.lock:
            image = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
            if image is None:
                raise ValueError("invalid image")
            h, w = image.shape[:2]
            if min(h, w) < 32:
                return []
            scale = min(1, 1600 / max(h, w))
            small = cv2.resize(image, (max(1, round(w * scale)), max(1, round(h * scale))))
            self.detector.setInputSize((small.shape[1], small.shape[0]))
            _, rows = self.detector.detect(small)
            if rows is None:
                return []
            if len(rows) > 64:
                raise ValueError("too many faces")
            result = []
            for row in rows:
                points = row[4:14].reshape(5, 2) / scale
                dx, dy = points[1] - points[0]
                roll = float(np.degrees(np.arctan2(dy, dx)))
                result.append((self.embed(align(image, points)), roll))
            return result


def check_motion(engine, frames, direction, minimum):
    """Basic research motion heuristic on unmirrored front-camera images."""
    if len(frames) != 3 or direction not in ("left", "right") or not 0 < minimum <= 1:
        raise ValueError()
    sequence = []
    for image in frames:
        observations = engine.observations(image)
        if len(observations) != 1:
            raise ValueError()
        sequence.append(observations[0])
    (first, start), (second, tilt), (third, end) = sequence
    signed = tilt if direction == "left" else -tilt
    if not (abs(start) <= 7 and 15 <= signed <= 40 and abs(end) <= 7):
        raise ValueError()
    if min(cosine(first, second), cosine(first, third), cosine(second, third)) < minimum:
        raise ValueError()
    return unit(first + second + third).tolist()
