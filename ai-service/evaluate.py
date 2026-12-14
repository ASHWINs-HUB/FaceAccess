"""Offline pair evaluation. No image paths or templates are written to results."""
import argparse
import csv
import json
import os
from pathlib import Path
from services.engine import Engine, VERSION, cosine


def evaluate(engine, manifest, threshold):
    totals = {"same": 0, "different": 0}
    errors = {"same": 0, "different": 0}
    rejected = {"same": 0, "different": 0}
    with manifest.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            label = row["label"]
            if label not in totals or row["consent"] != "yes":
                raise ValueError("Every pair needs consent and a same/different label")
            totals[label] += 1
            pair = [engine.extract((manifest.parent / row[key]).read_bytes())
                    for key in ("a", "b")]
            accepted = False
            if all(len(faces) == 1 for faces in pair):
                accepted = cosine(pair[0][0], pair[1][0]) >= threshold
            else:
                rejected[label] += 1
            errors[label] += int(accepted != (label == "same"))
    if not all(totals.values()):
        raise ValueError("Need both genuine and impostor pairs")
    return dict(version=VERSION, threshold=threshold, trials=totals, errors=errors,
                detection_rejections=rejected,
                FAR=errors["different"]/totals["different"],
                FRR=errors["same"]/totals["same"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--threshold", type=float, required=True)
    args = parser.parse_args()
    if os.getenv("RESEARCH_ONLY") != "yes" or not -1 <= args.threshold <= 1:
        parser.error("Research acknowledgement and a threshold from -1 to 1 required")
    print(json.dumps(evaluate(Engine(Path(os.getenv("MODEL_DIR", "models"))),
                              args.manifest, args.threshold), indent=2))
