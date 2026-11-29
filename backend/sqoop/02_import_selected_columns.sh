#!/usr/bin/env bash
# ============================================================
# 02_import_selected_columns.sh
# Import only the columns required for the delay-analysis view.
#
# Prerequisites:
#   - MySQL running with flights table loaded
#   - Hadoop HDFS running, Sqoop installed
#   - .env configured (cp .env.example .env)
#
# Usage:
#   bash backend/sqoop/02_import_selected_columns.sh [-h]
#
# Output:
#   HDFS ${HDFS_DELAY_SUBSET_DIR} with columns:
#     flight_id, airline, source_airport, destination_airport,
#     departure_delay, arrival_delay, flight_status
# ============================================================
set -euo pipefail

show_help() {
  sed -n '2,/^$/p' "$0" | sed 's/^# \?//'
  exit 0
}
[[ "${1:-}" == "-h" || "${1:-}" == "--help" ]] && show_help

source "$(dirname "$0")/sqoop_env.sh"

echo "==> Importing selected columns into HDFS ${HDFS_DELAY_SUBSET_DIR}"

if ! command -v sqoop >/dev/null 2>&1; then
  echo "ERROR: sqoop is not installed or not on PATH." >&2
  exit 1
fi
if ! command -v hadoop >/dev/null 2>&1; then
  echo "ERROR: hadoop is not installed or not on PATH." >&2
  exit 1
fi

init_sqoop_pw_file

sqoop import \
  --connect "${MYSQL_JDBC}" \
  --username "${MYSQL_USER}" \
  --password-file "file://${SQOOP_PW_FILE}" \
  --table flights \
  --columns "flight_id,airline,source_airport,destination_airport,departure_delay,arrival_delay,flight_status" \
  --target-dir "${HDFS_DELAY_SUBSET_DIR}" \
  --delete-target-dir \
  --m 2 \
  --fields-terminated-by ',' \
  --lines-terminated-by '\n'

echo "==> Selected-column import complete."
hadoop fs -ls "${HDFS_DELAY_SUBSET_DIR}"
