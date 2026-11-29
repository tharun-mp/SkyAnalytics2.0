#!/usr/bin/env bash
# ============================================================
# 03_conditional_import.sh
# Import only flights that were delayed or cancelled (filtered import).
#
# Prerequisites:
#   - MySQL running with flights table loaded
#   - Hadoop HDFS running, Sqoop installed
#   - .env configured (cp .env.example .env)
#
# Usage:
#   bash backend/sqoop/03_conditional_import.sh [-h]
#
# Output:
#   HDFS ${HDFS_PROBLEMS_DIR} containing only rows whose flight_status
#   is 'Delayed' or 'Cancelled'.
# ============================================================
set -euo pipefail

show_help() {
  sed -n '2,/^$/p' "$0" | sed 's/^# \?//'
  exit 0
}
[[ "${1:-}" == "-h" || "${1:-}" == "--help" ]] && show_help

source "$(dirname "$0")/sqoop_env.sh"

echo "==> Importing delayed/cancelled flights into HDFS ${HDFS_PROBLEMS_DIR}"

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
  --where "flight_status IN ('Delayed','Cancelled')" \
  --target-dir "${HDFS_PROBLEMS_DIR}" \
  --delete-target-dir \
  --m 2 \
  --fields-terminated-by ',' \
  --lines-terminated-by '\n'

echo "==> Conditional import complete."
hadoop fs -ls "${HDFS_PROBLEMS_DIR}"
echo "==> Row count in ${HDFS_PROBLEMS_DIR}:"
hadoop fs -cat "${HDFS_PROBLEMS_DIR}/part-*" 2>/dev/null | wc -l
