#!/usr/bin/env python3
"""
Validate and verify backend/data/airline_flights.csv:
- Confirms >= 5,200 records
- Validates all 14 required columns and data types
- Checks for duplicates (flight_id) and missing/null values
- Cleans & writes a verified report summary (or optional --clean-out CSV)
"""
import argparse
import csv
import datetime as dt
import os
import re
import sys

REQUIRED_COLUMNS = [
    "flight_id",
    "airline",
    "flight_number",
    "source_airport",
    "destination_airport",
    "departure_date",
    "departure_time",
    "arrival_time",
    "departure_delay",
    "arrival_delay",
    "flight_duration",
    "distance",
    "flight_status",
    "cancellation_reason",
]

VALID_STATUSES = {"Completed", "Delayed", "Cancelled"}
TIME_RE = re.compile(r"^\d{2}:\d{2}$")


def validate_csv(csv_path: str, clean_out: str | None = None) -> dict:
    if not os.path.exists(csv_path):
        raise FileNotFoundError(f"Dataset CSV not found: {csv_path}")

    with open(csv_path, "r", encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh)
        if reader.fieldnames != REQUIRED_COLUMNS:
            raise ValueError(
                f"Header mismatch.\nExpected: {REQUIRED_COLUMNS}\nFound:    {reader.fieldnames}"
            )

        seen_ids: set[str] = set()
        duplicate_count = 0
        missing_count = 0
        cleaned_rows: list[dict[str, str]] = []
        status_counts = {"Completed": 0, "Delayed": 0, "Cancelled": 0}
        airlines: set[str] = set()
        airports: set[str] = set()

        for idx, row in enumerate(reader, start=2):
            if any(row[col] is None or str(row[col]).strip() == "" for col in REQUIRED_COLUMNS):
                missing_count += 1
                continue

            fid = row["flight_id"].strip()
            if fid in seen_ids:
                duplicate_count += 1
                continue
            seen_ids.add(fid)

            # Validate types and formats
            dt.date.fromisoformat(row["departure_date"])
            if not TIME_RE.match(row["departure_time"]):
                raise ValueError(f"Line {idx}: invalid departure_time {row['departure_time']!r}")
            if row["flight_status"] != "Cancelled" and not TIME_RE.match(row["arrival_time"]):
                raise ValueError(f"Line {idx}: invalid arrival_time {row['arrival_time']!r}")
            if row["flight_status"] == "Cancelled" and row["arrival_time"] != "--:--":
                raise ValueError(f"Line {idx}: cancelled flight has arrival_time {row['arrival_time']!r}")

            dep_delay = int(row["departure_delay"])
            arr_delay = int(row["arrival_delay"])
            duration = int(row["flight_duration"])
            distance = int(row["distance"])
            if dep_delay < 0 or arr_delay < 0 or duration < 0 or distance <= 0:
                raise ValueError(f"Line {idx}: invalid numeric range in {row}")
            if row["source_airport"] == row["destination_airport"]:
                raise ValueError(f"Line {idx}: source equals destination ({row['source_airport']})")

            status = row["flight_status"]
            if status not in VALID_STATUSES:
                raise ValueError(f"Line {idx}: invalid status {status!r}")
            status_counts[status] += 1

            airlines.add(row["airline"])
            airports.add(row["source_airport"])
            airports.add(row["destination_airport"])
            cleaned_rows.append(row)

    if len(cleaned_rows) < 5200:
        raise ValueError(f"Expected >= 5,200 valid records, got {len(cleaned_rows)}")

    if clean_out:
        with open(clean_out, "w", encoding="utf-8", newline="") as out_fh:
            writer = csv.DictWriter(out_fh, fieldnames=REQUIRED_COLUMNS, lineterminator="\n")
            writer.writeheader()
            writer.writerows(cleaned_rows)

    return {
        "valid_rows": len(cleaned_rows),
        "duplicates_removed": duplicate_count,
        "missing_rows_removed": missing_count,
        "airlines": len(airlines),
        "airports": len(airports),
        "status_counts": status_counts,
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--csv", default="backend/data/airline_flights.csv")
    ap.add_argument("--clean-out", default=None, help="Optional path to write cleaned CSV")
    args = ap.parse_args()

    summary = validate_csv(args.csv, args.clean_out)
    print("Dataset validation passed:")
    for k, v in summary.items():
        print(f"  {k}: {v}")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"VALIDATION FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
