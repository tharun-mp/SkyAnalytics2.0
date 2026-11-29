#!/usr/bin/env bash
# ============================================================
# hdfs_dirs.sh
# Create the HDFS directory layout used by Sqoop and Hive.
#
# Prerequisites:
#   - Hadoop HDFS running (start-dfs.sh)
#   - hadoop client on PATH
#
# Usage:
#   bash backend/hadoop/hdfs_dirs.sh [-h]
#
# Creates:
#   ${HDFS_BASE_DIR}
#   ${HDFS_FLIGHTS_DIR}
#   ${HDFS_DELAY_SUBSET_DIR}
#   ${HDFS_PROBLEMS_DIR}
# ============================================================
set -euo pipefail

show_help() {
  sed -n '2,/^$/p' "$0" | sed 's/^# \?//'
  exit 0
}
[[ "${1:-}" == "-h" || "${1:-}" == "--help" ]] && show_help

source "$(dirname "$0")/../sqoop/sqoop_env.sh"

if ! command -v hadoop >/dev/null 2>&1; then
  echo "ERROR: hadoop is not installed or not on PATH." >&2
  echo "       Start HDFS first: \$HADOOP_HOME/sbin/start-dfs.sh" >&2
  exit 1
fi

echo "==> Creating HDFS directory layout under ${HDFS_BASE_DIR}"
hadoop fs -mkdir -p "${HDFS_BASE_DIR}"
hadoop fs -mkdir -p "${HDFS_FLIGHTS_DIR}"
hadoop fs -mkdir -p "${HDFS_DELAY_SUBSET_DIR}"
hadoop fs -mkdir -p "${HDFS_PROBLEMS_DIR}"

# Optional: push the raw CSV into HDFS without Sqoop (for environments
# where Sqoop is unavailable but Hive must still read the data).
# Note: if loading raw CSV directly (without Sqoop), omit `id` or adjust table schema.

echo "==> HDFS directories created:"
hadoop fs -ls "${HDFS_BASE_DIR}"
