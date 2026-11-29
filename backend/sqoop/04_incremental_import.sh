#!/usr/bin/env bash
# ============================================================
# 04_incremental_import.sh
# Incremental append import: pull only rows added since the last run.
#
# Sqoop's --incremental append requires a numeric, strictly-increasing
# check column. The flights table has an auto-increment `id` column
# (see backend/mysql/airlines_schema.sql) used for this purpose.
#
# Prerequisites:
#   - MySQL running with flights table loaded (must include `id`)
#   - Hadoop HDFS running, Sqoop installed
#   - .env configured (cp .env.example .env)
#   - The full import (01_import_to_hdfs.sh) must have run at least once
#     so that ${HDFS_FLIGHTS_DIR} exists.
#
# Usage:
#   bash backend/sqoop/04_incremental_import.sh [-h]
#
# State:
#   backend/sqoop/.last_flight_id stores the last imported id.
#   Deleted automatically by `git clean` (git-ignored).
# ============================================================
set -euo pipefail

show_help() {
  sed -n '2,/^$/p' "$0" | sed 's/^# \?//'
  exit 0
}
[[ "${1:-}" == "-h" || "${1:-}" == "--help" ]] && show_help

source "$(dirname "$0")/sqoop_env.sh"

STATE_FILE="$(dirname "$0")/.last_flight_id"
LAST_ID="$(tr -d '[:space:]' < "${STATE_FILE}" 2>/dev/null || echo "0")"
[[ -z "${LAST_ID}" ]] && LAST_ID="0"

echo "==> Incremental import: pulling rows with id > ${LAST_ID}"

if ! command -v sqoop >/dev/null 2>&1; then
  echo "ERROR: sqoop is not installed or not on PATH." >&2
  exit 1
fi
if ! command -v hadoop >/dev/null 2>&1; then
  echo "ERROR: hadoop is not installed or not on PATH." >&2
  exit 1
fi

if ! hadoop fs -test -d "${HDFS_FLIGHTS_DIR}" 2>/dev/null; then
  echo "ERROR: ${HDFS_FLIGHTS_DIR} does not exist in HDFS." >&2
  echo "       Run 01_import_to_hdfs.sh once before running incremental imports." >&2
  exit 1
fi

init_sqoop_pw_file

sqoop import \
  --connect "${MYSQL_JDBC}" \
  --username "${MYSQL_USER}" \
  --password-file "file://${SQOOP_PW_FILE}" \
  --table flights \
  --incremental append \
  --check-column id \
  --last-value "${LAST_ID}" \
  --target-dir "${HDFS_FLIGHTS_DIR}" \
  --m 2 \
  --fields-terminated-by ',' \
  --lines-terminated-by '\n'

# Persist the newest id for the next run.
NEW_LAST="$(sqoop eval \
  --connect "${MYSQL_JDBC}" \
  --username "${MYSQL_USER}" \
  --password-file "file://${SQOOP_PW_FILE}" \
  --query "SELECT COALESCE(MAX(id), 0) FROM flights" \
  | parse_sqoop_eval_max_id)"

if [[ -z "${NEW_LAST}" || "${NEW_LAST}" == "${LAST_ID}" ]]; then
  echo "==> No new rows detected (last id still ${LAST_ID})."
else
  echo "${NEW_LAST}" > "${STATE_FILE}"
  echo "==> Incremental import complete. Next run starts after id=${NEW_LAST}."
fi
