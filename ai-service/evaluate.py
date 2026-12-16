"""Offline pair evaluation. No image paths or templates are written to results."""
import argparse
import csv
import json
import os
from pathlib import Path
from services.engine import Engine, VERSION, cosine


def wilson(events, trials):
    """Approximate 95% interval for independent Bernoulli trials."""
    z = 1.959963984540054
    rate = events / trials
    center = rate + z*z / (2*trials)
    margin = z * ((rate*(1-rate) + z*z / (4*trials)) / trials)**0.5
    scale = 1 + z*z / trials
    return [max(0.0, (center-margin)/scale), min(1.0, (center+margin)/scale)]


def evaluate(engine, manifest, threshold):
    if not -1 <= threshold <= 1:
        raise ValueError("Invalid cosine threshold")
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
    trials = sum(totals.values())
    correct = trials - sum(errors.values())
    return dict(accuracy=correct/trials,
                wilson95={"accuracy": wilson(correct, trials),
                          "FAR": wilson(errors["different"], totals["different"]),
                          "FRR": wilson(errors["same"], totals["same"])},
                version=VERSION, threshold=threshold, trials=totals, errors=errors,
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
