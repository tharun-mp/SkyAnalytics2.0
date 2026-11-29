"""
Flight delay category prediction with scikit-learn.

Classes:
    On Time     (departure_delay <= 15 and not cancelled)
    Short Delay (16-45 min)
    Long Delay  (>45 min or cancelled)

Usage:
    python backend/ml/train_model.py [--csv PATH] [--out-dir DIR]

Outputs (in --out-dir, default backend/ml):
    model.pkl                pickled {model, scaler, columns, classes}
    metrics.json             accuracy, macro/weighted F1, per-class metrics, confusion matrix
    feature_importance.json  mean |coefficient| across classes per feature
"""
import argparse
import json
import os
import pickle

import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_recall_fscore_support,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

DEFAULT_CSV = "backend/data/airline_flights.csv"
DEFAULT_OUT = "backend/ml"
CLASSES = ["On Time", "Short Delay", "Long Delay"]
REQUIRED_COLS = [
    "flight_id",
    "airline",
    "source_airport",
    "destination_airport",
    "departure_date",
    "departure_time",
    "departure_delay",
    "distance",
    "flight_status",
]


def label_for(row):
    if row.flight_status == "Cancelled":
        return "Long Delay"
    if row.departure_delay <= 15:
        return "On Time"
    if row.departure_delay <= 45:
        return "Short Delay"
    return "Long Delay"


def clean_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    missing_cols = [c for c in REQUIRED_COLS if c not in df.columns]
    if missing_cols:
        raise ValueError(f"CSV is missing required columns: {missing_cols}")

    cleaned = df.copy()
    cleaned = cleaned.drop_duplicates(subset=["flight_id"])
    if "cancellation_reason" in cleaned.columns:
        cleaned["cancellation_reason"] = cleaned["cancellation_reason"].fillna("None")
    cleaned = cleaned.dropna(subset=REQUIRED_COLS)
    return cleaned


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["hour"] = df["departure_time"].astype(str).str.slice(0, 2).astype(int)
    df["month"] = df["departure_date"].astype(str).str.slice(5, 7).astype(int)
    df["is_evening"] = (df["hour"] >= 17).astype(int)
    df["is_peak_season"] = ((df["month"] <= 3) | (df["month"] >= 11)).astype(int)
    features = pd.get_dummies(
        df[
            [
                "airline",
                "source_airport",
                "destination_airport",
                "hour",
                "month",
                "is_evening",
                "is_peak_season",
                "distance",
            ]
        ],
        columns=["airline", "source_airport", "destination_airport"],
    )
    return features


def train_and_evaluate(
    csv_path: str = DEFAULT_CSV,
    out_dir: str = DEFAULT_OUT,
    test_size: float = 0.2,
    seed: int = 42,
) -> dict:
    if not os.path.exists(csv_path):
        raise SystemExit(
            f"CSV not found: {csv_path}\nRun: node backend/data/generate_csv.mjs"
        )

    os.makedirs(out_dir, exist_ok=True)

    raw_df = pd.read_csv(csv_path)
    df = clean_dataframe(raw_df)
    y = df.apply(label_for, axis=1)
    X = build_features(df)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=test_size, random_state=seed, stratify=y
    )

    scaler = StandardScaler(with_mean=False)
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    model = LogisticRegression(max_iter=1000, random_state=seed)
    model.fit(X_train_s, y_train)
    preds = model.predict(X_test_s)

    acc = float(accuracy_score(y_test, preds))
    print("Accuracy:", round(acc, 4))
    print(classification_report(y_test, preds, labels=CLASSES, zero_division=0))

    p, r, f1, s = precision_recall_fscore_support(
        y_test, preds, average=None, zero_division=0, labels=CLASSES
    )
    metrics = {
        "accuracy": acc,
        "macro_f1": float(f1_score(y_test, preds, average="macro", zero_division=0)),
        "weighted_f1": float(f1_score(y_test, preds, average="weighted", zero_division=0)),
        "precision": p.tolist(),
        "recall": r.tolist(),
        "f1": f1.tolist(),
        "support": s.tolist(),
        "confusion": confusion_matrix(y_test, preds, labels=CLASSES).tolist(),
        "classes": CLASSES,
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
    }
    metrics_path = os.path.join(out_dir, "metrics.json")
    with open(metrics_path, "w", encoding="utf-8") as fh:
        json.dump(metrics, fh, indent=2)

    # Feature importance = mean absolute coefficient across all classes.
    importance = {
        col: float(abs(model.coef_[:, j]).mean())
        for j, col in enumerate(X.columns)
    }
    importance = dict(sorted(importance.items(), key=lambda kv: kv[1], reverse=True))
    imp_path = os.path.join(out_dir, "feature_importance.json")
    with open(imp_path, "w", encoding="utf-8") as fh:
        json.dump(importance, fh, indent=2)

    model_path = os.path.join(out_dir, "model.pkl")
    with open(model_path, "wb") as fh:
        pickle.dump(
            {
                "model": model,
                "scaler": scaler,
                "columns": list(X.columns),
                "classes": list(model.classes_),
            },
            fh,
        )

    print(f"Saved {metrics_path}, {imp_path}, {model_path}")
    return metrics


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--csv", default=DEFAULT_CSV, help="Path to airline_flights.csv")
    ap.add_argument("--out-dir", default=DEFAULT_OUT, help="Where to write model/metrics")
    ap.add_argument("--test-size", type=float, default=0.2, help="Test split fraction")
    ap.add_argument("--seed", type=int, default=42, help="Random seed")
    args = ap.parse_args()
    train_and_evaluate(args.csv, args.out_dir, args.test_size, args.seed)


if __name__ == "__main__":
    main()
