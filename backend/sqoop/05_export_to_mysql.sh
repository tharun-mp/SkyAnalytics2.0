#!/usr/bin/env bash
# ============================================================
# 05_export_to_mysql.sh
# Export a Hive/HDFS results table back into MySQL.
#
# This exports the Hive-managed table airline_monthly_stats
# (produced by backend/hive/airlines_queries.hql) back into MySQL
# so the relational layer can serve the aggregated report.
#
# Prerequisites:
#   - MySQL running with the airline_monthly_stats table created
#     (see backend/mysql/airlines_schema.sql)
#   - Hadoop HDFS running, Sqoop installed
#   - Hive has run backend/hive/airlines_queries.hql (comma-delimited TEXTFILE)
#   - .env configured (cp .env.example .env)
#
# Usage:
#   bash backend/sqoop/05_export_to_mysql.sh [-h]
# ============================================================
set -euo pipefail

show_help() {
  sed -n '2,/^$/p' "$0" | sed 's/^# \?//'
  exit 0
}
[[ "${1:-}" == "-h" || "${1:-}" == "--help" ]] && show_help

source "$(dirname "$0")/sqoop_env.sh"

if [[ "${HIVE_DATABASE}" == "default" ]]; then
  EXPORT_DIR="/user/hive/warehouse/airline_monthly_stats"
else
  EXPORT_DIR="/user/hive/warehouse/${HIVE_DATABASE}.db/airline_monthly_stats"
fi

echo "==> Exporting HDFS ${EXPORT_DIR} back to MySQL table airline_monthly_stats"

if ! command -v sqoop >/dev/null 2>&1; then
  echo "ERROR: sqoop is not installed or not on PATH." >&2
  exit 1
fi
if ! command -v hadoop >/dev/null 2>&1; then
  echo "ERROR: hadoop is not installed or not on PATH." >&2
  exit 1
fi

if ! hadoop fs -test -d "${EXPORT_DIR}" 2>/dev/null; then
  echo "ERROR: ${EXPORT_DIR} does not exist in HDFS." >&2
  echo "       Run backend/hive/airlines_queries.hql in Hive first." >&2
  exit 1
fi

init_sqoop_pw_file

sqoop export \
  --connect "${MYSQL_JDBC}" \
  --username "${MYSQL_USER}" \
  --password-file "file://${SQOOP_PW_FILE}" \
  --table airline_monthly_stats \
  --columns "airline,month,total,avg_dep_delay,avg_arr_delay" \
  --export-dir "${EXPORT_DIR}" \
  --update-key airline,month \
  --update-mode allowinsert \
  --input-fields-terminated-by ',' \
  --input-lines-terminated-by '\n'

echo "==> Export complete. Verify in MySQL:"
echo "    mysql -u ${MYSQL_USER} -p -e \"SELECT COUNT(*) FROM ${MYSQL_DATABASE}.airline_monthly_stats;\""
