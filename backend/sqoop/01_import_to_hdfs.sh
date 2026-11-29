#!/usr/bin/env bash
# ============================================================
# 01_import_to_hdfs.sh
# Import the entire flights table from MySQL into HDFS.
#
# Prerequisites:
#   - MySQL running and flights table loaded (see backend/mysql/airlines_schema.sql)
#   - Hadoop HDFS running
#   - Apache Sqoop installed and on PATH
#   - .env configured (cp .env.example .env)
#
# Usage:
#   bash backend/sqoop/01_import_to_hdfs.sh [-h]
#
# Output:
#   HDFS directory ${HDFS_FLIGHTS_DIR} populated with part-m-* text files,
#   comma-separated, one flight row per line. Also initializes .last_flight_id
#   so subsequent incremental imports start from the latest id.
# ============================================================
set -euo pipefail

show_help() {
  sed -n '2,/^$/p' "$0" | sed 's/^# \?//'
  exit 0
}
[[ "${1:-}" == "-h" || "${1:-}" == "--help" ]] && show_help

source "$(dirname "$0")/sqoop_env.sh"

echo "==> Importing flights from MySQL (${MYSQL_JDBC}) into HDFS ${HDFS_FLIGHTS_DIR}"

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
  --target-dir "${HDFS_FLIGHTS_DIR}" \
  --delete-target-dir \
  --m 4 \
  --fields-terminated-by ',' \
  --lines-terminated-by '\n'

# Persist MAX(id) so 04_incremental_import.sh only pulls newly added rows.
STATE_FILE="$(dirname "$0")/.last_flight_id"
MAX_ID="$(sqoop eval \
  --connect "${MYSQL_JDBC}" \
  --username "${MYSQL_USER}" \
  --password-file "file://${SQOOP_PW_FILE}" \
  --query "SELECT COALESCE(MAX(id), 0) FROM flights" \
  | parse_sqoop_eval_max_id)"

if [[ -n "${MAX_ID}" ]]; then
  echo "${MAX_ID}" > "${STATE_FILE}"
  echo "==> Recorded .last_flight_id=${MAX_ID}"
fi

echo "==> Import complete. Listing ${HDFS_FLIGHTS_DIR}:"
hadoop fs -ls "${HDFS_FLIGHTS_DIR}"
echo "==> First 5 lines of part-m-00000:"
hadoop fs -cat "${HDFS_FLIGHTS_DIR}/part-m-00000" 2>/dev/null | head -n 5 || true
