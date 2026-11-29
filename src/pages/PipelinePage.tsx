import { useState } from 'react';
import { Database, Terminal, FileCode2, Play, Copy, CheckCircle2, AlertCircle, Server } from 'lucide-react';
import PageHeader from '@/components/PageHeader';

interface ScriptFile {
  path: string;
  lang: string;
  title: string;
  description: string;
  code: string;
}

const FILES: { group: string; icon: React.ReactNode; files: ScriptFile[] }[] = [
  {
    group: 'MySQL Schema',
    icon: <Database size={16} />,
    files: [
      {
        path: 'backend/mysql/airlines_schema.sql',
        lang: 'sql',
        title: 'MySQL Schema — airlines_db (PK/FK)',
        description: 'Relational schema with airlines/airports dimension tables, foreign keys on flights and airline_monthly_stats, and an auto-increment id for Sqoop incremental append.',
        code: `CREATE DATABASE IF NOT EXISTS airlines_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE airlines_db;

DROP TABLE IF EXISTS airline_monthly_stats;
DROP TABLE IF EXISTS flights;
DROP TABLE IF EXISTS airlines;
DROP TABLE IF EXISTS airports;

CREATE TABLE airlines (
  airline_name VARCHAR(40) NOT NULL,
  airline_code VARCHAR(4)  NOT NULL,
  PRIMARY KEY (airline_name),
  UNIQUE KEY uq_airline_code (airline_code)
);

CREATE TABLE airports (
  airport_code VARCHAR(8)  NOT NULL,
  city         VARCHAR(64) NOT NULL,
  PRIMARY KEY (airport_code)
);

CREATE TABLE flights (
  id                  INT          NOT NULL AUTO_INCREMENT,
  flight_id           VARCHAR(12)  NOT NULL,
  airline             VARCHAR(40)  NOT NULL,
  flight_number       VARCHAR(12)  NOT NULL,
  source_airport      VARCHAR(8)   NOT NULL,
  destination_airport VARCHAR(8)   NOT NULL,
  departure_date      DATE         NOT NULL,
  departure_time      VARCHAR(8)   NOT NULL,
  arrival_time        VARCHAR(8)   NOT NULL,
  departure_delay     INT          NOT NULL,
  arrival_delay       INT          NOT NULL,
  flight_duration     INT          NOT NULL,
  distance            INT          NOT NULL,
  flight_status       VARCHAR(12)  NOT NULL,
  cancellation_reason VARCHAR(40)  NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_flight_id (flight_id),
  KEY idx_airline (airline),
  KEY idx_route (source_airport, destination_airport),
  KEY idx_date (departure_date),
  KEY idx_status (flight_status),
  CONSTRAINT fk_flights_airline FOREIGN KEY (airline) REFERENCES airlines (airline_name),
  CONSTRAINT fk_flights_source_airport FOREIGN KEY (source_airport) REFERENCES airports (airport_code),
  CONSTRAINT fk_flights_destination_airport FOREIGN KEY (destination_airport) REFERENCES airports (airport_code)
);

CREATE TABLE airline_monthly_stats (
  airline        VARCHAR(40) NOT NULL,
  month          VARCHAR(8)  NOT NULL,
  total          INT         NOT NULL,
  avg_dep_delay  DOUBLE      NOT NULL,
  avg_arr_delay  DOUBLE      NOT NULL,
  PRIMARY KEY (airline, month),
  KEY idx_am_month (month),
  CONSTRAINT fk_monthly_stats_airline FOREIGN KEY (airline) REFERENCES airlines (airline_name)
);
`,
      },
    ],
  },
  {
    group: 'Sqoop Scripts',
    icon: <Terminal size={16} />,
    files: [
      {
        path: 'backend/sqoop/01_import_to_hdfs.sh',
        lang: 'bash',
        title: '1. Import airline data from MySQL → HDFS',
        description: 'Full import of the flights table into HDFS as comma-separated text files using a temporary 0600 --password-file loaded from .env.',
        code: `#!/usr/bin/env bash
# Import the entire flights table from MySQL into HDFS.
set -euo pipefail
source "$(dirname "$0")/sqoop_env.sh"

init_sqoop_pw_file

sqoop import \\
  --connect "\${MYSQL_JDBC}" \\
  --username "\${MYSQL_USER}" \\
  --password-file "file://\${SQOOP_PW_FILE}" \\
  --table flights \\
  --target-dir "\${HDFS_FLIGHTS_DIR}" \\
  --delete-target-dir \\
  --m 4 \\
  --fields-terminated-by ',' \\
  --lines-terminated-by '\\n'

STATE_FILE="$(dirname "$0")/.last_flight_id"
MAX_ID="$(sqoop eval \\
  --connect "\${MYSQL_JDBC}" --username "\${MYSQL_USER}" \\
  --password-file "file://\${SQOOP_PW_FILE}" \\
  --query "SELECT COALESCE(MAX(id), 0) FROM flights" \\
  | parse_sqoop_eval_max_id)"
[[ -n "\${MAX_ID}" ]] && echo "\${MAX_ID}" > "\${STATE_FILE}"

hadoop fs -ls "\${HDFS_FLIGHTS_DIR}"
hadoop fs -cat "\${HDFS_FLIGHTS_DIR}/part-m-00000" 2>/dev/null | head -n 5 || true
`,
      },
      {
        path: 'backend/sqoop/02_import_selected_columns.sh',
        lang: 'bash',
        title: '2. Import selected columns only',
        description: 'Use --columns to transfer a subset of fields (lighter HDFS footprint) for the delay-analysis view.',
        code: `#!/usr/bin/env bash
# Import only the columns needed for the delay analysis view.
set -euo pipefail
source "$(dirname "$0")/sqoop_env.sh"

init_sqoop_pw_file

sqoop import \\
  --connect "\${MYSQL_JDBC}" \\
  --username "\${MYSQL_USER}" \\
  --password-file "file://\${SQOOP_PW_FILE}" \\
  --table flights \\
  --columns "flight_id,airline,source_airport,destination_airport,departure_delay,arrival_delay,flight_status" \\
  --target-dir "\${HDFS_DELAY_SUBSET_DIR}" \\
  --delete-target-dir \\
  --m 2 \\
  --fields-terminated-by ',' \\
  --lines-terminated-by '\\n'
`,
      },
      {
        path: 'backend/sqoop/03_conditional_import.sh',
        lang: 'bash',
        title: '3. Conditional (filtered) import',
        description: 'Use --where to import only delayed/cancelled flights into HDFS.',
        code: `#!/usr/bin/env bash
# Import only flights that were delayed or cancelled.
set -euo pipefail
source "$(dirname "$0")/sqoop_env.sh"

init_sqoop_pw_file

sqoop import \\
  --connect "\${MYSQL_JDBC}" \\
  --username "\${MYSQL_USER}" \\
  --password-file "file://\${SQOOP_PW_FILE}" \\
  --table flights \\
  --where "flight_status IN ('Delayed','Cancelled')" \\
  --target-dir "\${HDFS_PROBLEMS_DIR}" \\
  --delete-target-dir \\
  --m 2 \\
  --fields-terminated-by ',' \\
  --lines-terminated-by '\\n'
`,
      },
      {
        path: 'backend/sqoop/04_incremental_import.sh',
        lang: 'bash',
        title: '4. Incremental import (append mode)',
        description: 'Uses the numeric auto-increment id as the check column. Parses sqoop eval table output cleanly and persists state in .last_flight_id.',
        code: `#!/usr/bin/env bash
# Incremental append import using id (auto-increment) as the check column.
set -euo pipefail
source "$(dirname "$0")/sqoop_env.sh"

STATE_FILE="$(dirname "$0")/.last_flight_id"
LAST_ID="$(tr -d '[:space:]' < "\${STATE_FILE}" 2>/dev/null || echo "0")"
[[ -z "\${LAST_ID}" ]] && LAST_ID="0"

init_sqoop_pw_file

sqoop import \\
  --connect "\${MYSQL_JDBC}" \\
  --username "\${MYSQL_USER}" \\
  --password-file "file://\${SQOOP_PW_FILE}" \\
  --table flights \\
  --incremental append \\
  --check-column id \\
  --last-value "\${LAST_ID}" \\
  --target-dir "\${HDFS_FLIGHTS_DIR}" \\
  --m 2 \\
  --fields-terminated-by ',' \\
  --lines-terminated-by '\\n'

NEW_LAST="$(sqoop eval \\
  --connect "\${MYSQL_JDBC}" --username "\${MYSQL_USER}" \\
  --password-file "file://\${SQOOP_PW_FILE}" \\
  --query "SELECT COALESCE(MAX(id), 0) FROM flights" | parse_sqoop_eval_max_id)"

if [[ -n "\${NEW_LAST}" && "\${NEW_LAST}" != "\${LAST_ID}" ]]; then
  echo "\${NEW_LAST}" > "\${STATE_FILE}"
  echo "==> Next run starts after id=\${NEW_LAST}."
fi
`,
      },
      {
        path: 'backend/sqoop/05_export_to_mysql.sh',
        lang: 'bash',
        title: '5. Export HDFS results back → MySQL',
        description: 'Upserts the comma-delimited Hive-produced airline_monthly_stats table back into MySQL.',
        code: `#!/usr/bin/env bash
# Export an HDFS directory back into a MySQL table.
set -euo pipefail
source "$(dirname "$0")/sqoop_env.sh"

EXPORT_DIR="/user/hive/warehouse/\${HIVE_DATABASE}.db/airline_monthly_stats"
init_sqoop_pw_file

sqoop export \\
  --connect "\${MYSQL_JDBC}" \\
  --username "\${MYSQL_USER}" \\
  --password-file "file://\${SQOOP_PW_FILE}" \\
  --table airline_monthly_stats \\
  --columns "airline,month,total,avg_dep_delay,avg_arr_delay" \\
  --export-dir "\${EXPORT_DIR}" \\
  --update-key airline,month \\
  --update-mode allowinsert \\
  --input-fields-terminated-by ',' \\
  --input-lines-terminated-by '\\n'

echo "==> Export complete."
`,
      },
    ],
  },
  {
    group: 'Hadoop & Hive',
    icon: <Server size={16} />,
    files: [
      {
        path: 'backend/hadoop/hdfs_dirs.sh',
        lang: 'bash',
        title: 'HDFS directory setup',
        description: 'Create the HDFS directory layout used by Sqoop and Hive. Reads paths from .env.',
        code: `#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/../sqoop/sqoop_env.sh"

hadoop fs -mkdir -p "\${HDFS_BASE_DIR}"
hadoop fs -mkdir -p "\${HDFS_FLIGHTS_DIR}"
hadoop fs -mkdir -p "\${HDFS_DELAY_SUBSET_DIR}"
hadoop fs -mkdir -p "\${HDFS_PROBLEMS_DIR}"

hadoop fs -ls "\${HDFS_BASE_DIR}"
`,
      },
      {
        path: 'backend/hive/airlines_queries.hql',
        lang: 'sql',
        title: 'Hive database, table & analytical queries',
        description: 'External table over the Sqoop-imported HDFS directory (id column first to match import order), plus the five required analytical queries and a managed CTAS table for Sqoop export.',
        code: `CREATE DATABASE IF NOT EXISTS airlines;
USE airlines;

CREATE EXTERNAL TABLE IF NOT EXISTS flights (
  id                  INT,
  flight_id           STRING,
  airline             STRING,
  flight_number       STRING,
  source_airport      STRING,
  destination_airport STRING,
  departure_date      STRING,
  departure_time      STRING,
  arrival_time        STRING,
  departure_delay     INT,
  arrival_delay       INT,
  flight_duration     INT,
  distance            INT,
  flight_status       STRING,
  cancellation_reason STRING
)
ROW FORMAT DELIMITED
FIELDS TERMINATED BY ','
STORED AS TEXTFILE
LOCATION '/user/airlines/flights';

-- 1. Airline-wise flight counts
SELECT airline, COUNT(*) AS flight_count
FROM flights GROUP BY airline
ORDER BY flight_count DESC;

-- 2. Average delays by airline
SELECT airline,
       ROUND(AVG(departure_delay), 2) AS avg_dep_delay,
       ROUND(AVG(arrival_delay), 2)   AS avg_arr_delay
FROM flights WHERE flight_status != 'Cancelled'
GROUP BY airline ORDER BY avg_dep_delay DESC;

-- 3. Cancellation analysis
SELECT cancellation_reason, COUNT(*) AS cnt
FROM flights WHERE flight_status = 'Cancelled'
GROUP BY cancellation_reason ORDER BY cnt DESC;

-- 4. Airport traffic (top 10 source airports)
SELECT source_airport, COUNT(*) AS departures
FROM flights GROUP BY source_airport
ORDER BY departures DESC LIMIT 10;

-- 5. Monthly delay statistics
SELECT SUBSTR(departure_date, 1, 7) AS month,
       COUNT(*) AS total,
       ROUND(AVG(departure_delay), 2) AS avg_dep_delay
FROM flights WHERE flight_status != 'Cancelled'
GROUP BY SUBSTR(departure_date, 1, 7) ORDER BY month;

-- Managed table for Sqoop export back to MySQL
DROP TABLE IF EXISTS airline_monthly_stats;

CREATE TABLE airline_monthly_stats
ROW FORMAT DELIMITED
FIELDS TERMINATED BY ','
LINES TERMINATED BY '\\n'
STORED AS TEXTFILE
AS
SELECT airline, SUBSTR(departure_date, 1, 7) AS month,
       COUNT(*) AS total,
       COALESCE(ROUND(AVG(CASE WHEN flight_status != 'Cancelled' THEN departure_delay END), 2), 0.0) AS avg_dep_delay,
       COALESCE(ROUND(AVG(CASE WHEN flight_status != 'Cancelled' THEN arrival_delay END), 2), 0.0)   AS avg_arr_delay
FROM flights GROUP BY airline, SUBSTR(departure_date, 1, 7);
`,
      },
    ],
  },
  {
    group: 'Python Analytics & ML',
    icon: <FileCode2 size={16} />,
    files: [
      {
        path: 'backend/ml/train_model.py',
        lang: 'python',
        title: 'Scikit-learn delay classifier',
        description: 'Trains a multinomial LogisticRegression model on the deduplicated/cleaned dataset, prints accuracy/per-class metrics, and saves model.pkl, metrics.json and feature_importance.json.',
        code: `"""Flight delay category prediction with scikit-learn."""
import argparse, json, os, pickle
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, classification_report,
                             confusion_matrix, f1_score,
                             precision_recall_fscore_support)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

def label_for(row):
    if row.flight_status == "Cancelled": return "Long Delay"
    if row.departure_delay <= 15:        return "On Time"
    if row.departure_delay <= 45:        return "Short Delay"
    return "Long Delay"

def build_features(df):
    df = df.copy()
    df["hour"]  = df["departure_time"].astype(str).str.slice(0, 2).astype(int)
    df["month"] = df["departure_date"].astype(str).str.slice(5, 7).astype(int)
    df["is_evening"] = (df["hour"] >= 17).astype(int)
    df["is_peak_season"] = ((df["month"] <= 3) | (df["month"] >= 11)).astype(int)
    return pd.get_dummies(
        df[["airline","source_airport","destination_airport",
            "hour","month","is_evening","is_peak_season","distance"]],
        columns=["airline","source_airport","destination_airport"])

# ... train_test_split, StandardScaler(with_mean=False), LogisticRegression(max_iter=1000)
`,
      },
      {
        path: 'backend/ml/predict_delay.py',
        lang: 'python',
        title: 'Prediction CLI',
        description: 'Validates inputs, loads model.pkl, and predicts delay category with class probabilities.',
        code: `"""Predict the delay category for a single flight."""
import argparse, json, pickle
import pandas as pd

# python backend/ml/predict_delay.py --airline "SkyJet Airways" --source JFK --dest LAX --time 08:30 --month 1 --distance 2475
`,
      },
    ],
  },
];

export default function PipelinePage() {
  const [activePath, setActivePath] = useState(FILES[1].files[0].path);
  const [copied, setCopied] = useState(false);

  const allFiles = FILES.flatMap((g) => g.files);
  const active = allFiles.find((f) => f.path === activePath) ?? allFiles[0];

  const copy = () => {
    navigator.clipboard.writeText(active.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div>
      <PageHeader
        title="Sqoop & Hive Pipeline"
        description="Apache Sqoop, Hadoop HDFS and Hive integration scripts, the MySQL schema and Python ML modules. The dashboard runs in demo mode; these scripts execute in a real Hadoop environment."
        icon={<Database size={22} />}
      />

      {/* Execution mode banner */}
      <div className="card p-4 mb-4 animate-fadeIn">
        <div className="flex items-start gap-3">
          <AlertCircle size={18} className="text-accent-amber mt-0.5 shrink-0" />
          <div className="text-sm text-navy-300 leading-relaxed">
            <p className="text-white font-medium mb-1">Execution modes — clearly distinguished</p>
            <p>
              The <span className="text-accent">dashboard &amp; charts</span> run entirely in your browser using the
              synthetic dataset (demo mode). The <span className="text-accent-amber">Sqoop / Hadoop / Hive</span> scripts
              below are genuine, executable shell/HQL files that run in a real Hadoop cluster — they are not executed
              inside this sandbox. All credentials are read from a <code className="text-accent font-mono text-xs">.env</code> file
              (see <code className="text-accent font-mono text-xs">.env.example</code>). See <code className="text-accent font-mono text-xs">README.md</code> for the full
              cluster setup and execution instructions.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* File tree */}
        <div className="card p-4 lg:col-span-1 animate-fadeIn">
          <div className="flex items-center gap-2 mb-3 text-navy-300 text-sm font-semibold">
            <Terminal size={15} /> Backend Files
          </div>
          <div className="space-y-4">
            {FILES.map((group) => (
              <div key={group.group}>
                <p className="px-2 mb-1.5 text-[10px] font-semibold text-navy-500 uppercase tracking-widest flex items-center gap-1.5">
                  <span className="text-accent">{group.icon}</span> {group.group}
                </p>
                <div className="space-y-1">
                  {group.files.map((f) => (
                    <button
                      key={f.path}
                      onClick={() => setActivePath(f.path)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs transition ${activePath === f.path ? 'bg-navy-700/70 text-white ring-1 ring-accent/30' : 'text-navy-300 hover:bg-navy-850/60'}`}
                    >
                      <p className="font-mono truncate">{f.path.split('/').pop()}</p>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Code viewer */}
        <div className="card p-0 lg:col-span-2 overflow-hidden animate-fadeIn">
          <div className="flex items-center justify-between px-4 py-3 border-b border-navy-700/50">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{active.title}</p>
              <p className="text-xs text-navy-400 font-mono mt-0.5 truncate">{active.path}</p>
            </div>
            <button onClick={copy} className="btn-ghost !py-1.5 !px-3 text-xs shrink-0">
              {copied ? <><CheckCircle2 size={13} className="text-accent-green" /> Copied</> : <><Copy size={13} /> Copy</>}
            </button>
          </div>
          <p className="px-4 pt-3 text-xs text-navy-400">{active.description}</p>
          <div className="p-4">
            <pre className="scroll-area overflow-x-auto rounded-xl bg-navy-950/80 border border-navy-800/60 p-4 text-xs leading-relaxed font-mono text-navy-100 max-h-[560px]">
              <code>{active.code}</code>
            </pre>
          </div>
          <div className="px-4 pb-4 flex items-center gap-2 text-xs text-navy-400">
            <Play size={13} className="text-accent" />
            Run in a Hadoop environment: <code className="font-mono text-navy-200">bash {active.path.split('/').pop()}</code>
          </div>
        </div>
      </div>
    </div>
  );
}
