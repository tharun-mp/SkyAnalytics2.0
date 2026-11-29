#!/usr/bin/env bash
# ============================================================
# Shared environment loader for Sqoop / Hadoop / Hive scripts.
#   1. Copy .env.example to .env and edit values.
#   2. Source this file from every pipeline script:
#        source "$(dirname "$0")/sqoop_env.sh"
# ============================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
ENV_FILE="${PROJECT_ROOT}/.env"

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "ERROR: ${ENV_FILE} not found." >&2
  echo "       Copy .env.example to .env and fill in your credentials." >&2
  echo "       cp .env.example .env" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
. "${ENV_FILE}"
set +a

# Validate required variables (keeps set -u active)
: "${MYSQL_HOST:?MYSQL_HOST is required in .env}"
: "${MYSQL_PORT:?MYSQL_PORT is required in .env}"
: "${MYSQL_DATABASE:?MYSQL_DATABASE is required in .env}"
: "${MYSQL_USER:?MYSQL_USER is required in .env}"
: "${MYSQL_PASSWORD:?MYSQL_PASSWORD is required in .env}"
: "${HDFS_BASE_DIR:?HDFS_BASE_DIR is required in .env}"
: "${HDFS_FLIGHTS_DIR:?HDFS_FLIGHTS_DIR is required in .env}"
: "${HDFS_DELAY_SUBSET_DIR:?HDFS_DELAY_SUBSET_DIR is required in .env}"
: "${HDFS_PROBLEMS_DIR:?HDFS_PROBLEMS_DIR is required in .env}"
: "${HIVE_DATABASE:?HIVE_DATABASE is required in .env}"

MYSQL_JDBC="jdbc:mysql://${MYSQL_HOST}:${MYSQL_PORT}/${MYSQL_DATABASE}"
export MYSQL_JDBC

# Write MYSQL_PASSWORD to a temporary 0600 file for Sqoop --password-file
# so credentials are never passed on the command line or visible in `ps`.
SQOOP_PW_FILE=""
init_sqoop_pw_file() {
  SQOOP_PW_FILE="$(mktemp)"
  chmod 600 "${SQOOP_PW_FILE}"
  printf '%s' "${MYSQL_PASSWORD}" > "${SQOOP_PW_FILE}"
  trap '[[ -n "${SQOOP_PW_FILE:-}" && -f "${SQOOP_PW_FILE}" ]] && rm -f "${SQOOP_PW_FILE}"' EXIT
}

parse_sqoop_eval_max_id() {
  awk -F'|' 'NF >= 3 && $2 ~ /^[[:space:]]*[0-9]+[[:space:]]*$/ { gsub(/[^0-9]/, "", $2); print $2 }' | tail -n 1
}
