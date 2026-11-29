"""
Predict the delay category for a single flight using the trained model.

Usage:
    python backend/ml/predict_delay.py \
        --airline "SkyJet Airways" \
        --source JFK \
        --dest LAX \
        --time 08:30 \
        [--month 1] [--distance 2475] [--model backend/ml/model.pkl] [--json]
"""
import argparse
import json
import os
import pickle
import re
import sys

import pandas as pd

DEFAULT_MODEL = "backend/ml/model.pkl"
TIME_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")


def parse_hour(time_str: str) -> int:
    match = TIME_RE.match(time_str.strip())
    if not match:
        raise ValueError(f"Invalid --time {time_str!r}; expected HH:MM in 24-hour format")
    return int(match.group(1))


def predict_single(
    airline: str,
    source: str,
    dest: str,
    time_str: str,
    month: int = 1,
    distance: int = 800,
    model_path: str = DEFAULT_MODEL,
) -> dict:
    if not (1 <= month <= 12):
        raise ValueError(f"Invalid --month {month}; expected 1..12")
    if distance <= 0:
        raise ValueError(f"Invalid --distance {distance}; must be > 0")
    if source == dest:
        raise ValueError(f"Source and destination airports must differ ({source})")

    hour = parse_hour(time_str)

    if not os.path.exists(model_path):
        raise FileNotFoundError(
            f"Model not found: {model_path}. Run: python backend/ml/train_model.py"
        )

    with open(model_path, "rb") as fh:
        bundle = pickle.load(fh)
    model = bundle["model"]
    scaler = bundle["scaler"]
    columns = bundle["columns"]

    if f"airline_{airline}" not in columns:
        print(f"WARN: Unknown airline {airline!r}; treating as zero-encoded.", file=sys.stderr)
    if f"source_airport_{source}" not in columns:
        print(f"WARN: Unknown source airport {source!r}; treating as zero-encoded.", file=sys.stderr)
    if f"destination_airport_{dest}" not in columns:
        print(f"WARN: Unknown destination airport {dest!r}; treating as zero-encoded.", file=sys.stderr)

    row = {
        "airline": airline,
        "source_airport": source,
        "destination_airport": dest,
        "hour": hour,
        "month": month,
        "is_evening": int(hour >= 17),
        "is_peak_season": int(month <= 3 or month >= 11),
        "distance": distance,
    }
    X = pd.DataFrame([row])
    X = pd.get_dummies(X, columns=["airline", "source_airport", "destination_airport"])
    X = X.reindex(columns=columns, fill_value=0)
    Xs = scaler.transform(X)

    pred = str(model.predict(Xs)[0])
    probs = model.predict_proba(Xs)[0]
    probabilities = {str(cls): float(p) for cls, p in zip(model.classes_, probs)}
    return {"predicted": pred, "probabilities": probabilities}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--airline", required=True)
    ap.add_argument("--source", required=True, help="Source airport code, e.g. JFK")
    ap.add_argument("--dest", required=True, help="Destination airport code, e.g. LAX")
    ap.add_argument("--time", required=True, help="Scheduled departure time HH:MM")
    ap.add_argument("--month", type=int, default=1, help="Month number 1-12 (default 1)")
    ap.add_argument("--distance", type=int, default=800, help="Flight distance in miles")
    ap.add_argument("--model", default=DEFAULT_MODEL, help="Path to model.pkl")
    ap.add_argument("--json", action="store_true", help="Print JSON output")
    args = ap.parse_args()

    result = predict_single(
        airline=args.airline,
        source=args.source,
        dest=args.dest,
        time_str=args.time,
        month=args.month,
        distance=args.distance,
        model_path=args.model,
    )
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print("Predicted:", result["predicted"])
        for cls, p in result["probabilities"].items():
            print(f"  {cls}: {p:.2%}")


if __name__ == "__main__":
    main()
