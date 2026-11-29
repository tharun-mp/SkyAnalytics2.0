# SkyAnalytics — Airlines Data Visualization Dashboard Using Apache Sqoop

An interactive airline analytics dashboard and big-data pipeline project that generates 5,200 synthetic flight records, models relational storage in **MySQL 8** (with primary and foreign keys), transfers data into **Hadoop HDFS** via **Apache Sqoop** (full, column-subset, conditional, and incremental append imports plus MySQL export), runs analytical **Apache Hive** queries, trains a **scikit-learn** flight delay classifier in Python, and presents interactive insights through a **React + TypeScript + Vite + Recharts** web dashboard.

> **Data disclosure:** All 5,200 flight records are **synthetic**, generated deterministically using a seeded PRNG (`mulberry32(20260228)`). They do not represent real flights.

---

## Table of Contents

1. [Project Architecture](#project-architecture)
2. [Features](#features)
3. [Technology Stack](#technology-stack)
4. [Project Structure](#project-structure)
5. [Execution Modes (Browser Demo vs. Big-Data Cluster)](#execution-modes-browser-demo-vs-big-data-cluster)
6. [Prerequisites](#prerequisites)
7. [Installation & Dataset Generation](#installation--dataset-generation)
8. [Configuration (`.env`)](#configuration-env)
9. [Running the Frontend Dashboard](#running-the-frontend-dashboard)
10. [MySQL Database Setup & Queries](#mysql-database-setup--queries)
11. [Hadoop HDFS & Apache Hive Configuration](#hadoop-hdfs--apache-hive-configuration)
12. [Apache Sqoop Pipeline (5 Scripts)](#apache-sqoop-pipeline-5-scripts)
13. [Machine Learning (Python & In-Browser)](#machine-learning-python--in-browser)
14. [Testing & Verification](#testing--verification)
15. [Troubleshooting](#troubleshooting)

---

## Project Architecture

```
+-------------------------------------------------------------------+
| 1. Synthetic Dataset (Deterministic PRNG: mulberry32(20260228))   |
|    - backend/data/generate_csv.mjs -> airline_flights.csv (5,200) |
|    - src/data/dataset.ts (identical 5,200 rows in-browser)        |
+-------------------------------+-----------------------------------+
                                |
          +---------------------+---------------------+
          |                                           |
          v                                           v
+-----------------------------+      +------------------------------+
| 2. MySQL Relational Layer   |      | 6. React + TypeScript UI     |
| - airlines & airports (PKs) |      | - 8 interactive pages        |
| - flights (PK + 3 FKs)      |      | - Recharts visualizations    |
| - airline_monthly_stats     |      | - Explorer filters & CSV dl  |
+--------------+--------------+      | - In-browser Softmax ML      |
               |                     +------------------------------+
               | Sqoop Import (01-04)
               v
+-----------------------------+      +------------------------------+
| 3. Hadoop HDFS              |      | 5. Python ML (scikit-learn)  |
| - /user/airlines/flights    |      | - train_model.py             |
| - .../flights_delay_subset  |      | - predict_delay.py           |
| - .../flights_problems      |      | - test_ml.py                 |
+--------------+--------------+      +------------------------------+
               |
               | Hive External & Managed Tables
               v
+-----------------------------+
| 4. Apache Hive Analytics    |
| - 5 analytical HQL queries  |
| - CTAS airline_monthly_stats|
|   (comma-delimited TEXTFILE)|
+--------------+--------------+
               |
               | Sqoop Export (05) -> MySQL airline_monthly_stats
               v
+-----------------------------+
| Served back in MySQL        |
+-----------------------------+
```

---

## Features

- **Dashboard Overview** — 8 KPI cards (Total Flights, Total Airlines, Total Airports, Completed, Delayed, Cancelled, Avg Departure Delay, Avg Arrival Delay) plus Monthly Flight Volume area chart, Status Distribution donut chart, Top Airlines bar chart, and Monthly Delay comparison.
- **Airline Performance** — Ranked top carriers, interactive metric selector (`Total Flights`, `Avg Departure Delay`, `Avg Arrival Delay`, `Cancellation %`, `On-time Rate`), delay comparison, cancellation trend, and interactive airline breakdown table.
- **Flight Delay Analysis** — On-time vs delayed share, monthly delay trends, hourly delay accumulation, delay distribution buckets, and monthly breakdown table.
- **Airport Analysis** — Top 10 busiest source & destination airports, total airport traffic, departure vs arrival delay scatter plot (operated flights only), and airport statistics table.
- **Flight Status** — Completed/Delayed/Cancelled KPI cards, status distribution pie chart, cancellation reasons breakdown, and monthly cancellation trend.
- **Data Explorer** — Search across flight ID/number/airport/date, filter by airline, airport, date range, and status, paginated inspection, and **CSV download** of filtered records.
- **Delay Prediction (ML)** — Trains an async one-hot-encoded softmax regression classifier directly in the browser with progress indicator, accuracy, macro F1, per-class precision/recall/F1, confusion matrix, feature importance, training loss curve, and interactive prediction (airline, source, destination, departure time, month, route distance).
- **Sqoop & Hive Pipeline** — In-app browser of the MySQL schema, 5 Sqoop scripts, HDFS setup script, Hive HQL queries, and Python ML modules with copy buttons and explicit execution-mode notices.

---

## Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React 18, TypeScript, Vite 7, Tailwind CSS 3 | Responsive dark-navy analytics UI |
| Charts & Icons | Recharts 3, Lucide React | Interactive area, bar, line, pie, and scatter charts |
| Dataset Generation & Validation | Node.js (`generate_csv.mjs`), Python (`validate_dataset.py`) | 5,200 deterministic rows with zero duplicates or nulls |
| Relational Database | MySQL 8 (`airlines_schema.sql`, `airlines_queries.sql`) | Normalized dimension/fact tables with PKs, FKs, and indexes |
| Data Ingestion / Export | Apache Sqoop (`01`–`05` scripts + `sqoop_env.sh`) | Full, column-subset, conditional, incremental imports & MySQL export |
| Distributed Storage | Hadoop HDFS (`hdfs_dirs.sh`) | Distributed storage layout under `/user/airlines` |
| Big-Data Analytics | Apache Hive (`airlines_queries.hql`) | External table over Sqoop data, 5 analytical queries, CTAS export table |
| Machine Learning | Python 3, pandas, scikit-learn, numpy | Multinomial `LogisticRegression` training, evaluation, and CLI prediction |

---

## Project Structure

```
skyanalytics-main/
├── src/
│   ├── components/
│   │   ├── ChartCard.tsx
│   │   ├── KpiCard.tsx
│   │   ├── PageHeader.tsx
│   │   ├── Sidebar.tsx
│   │   └── chartPalette.ts
│   ├── data/
│   │   ├── analytics.ts         # KPI, carrier, airport, monthly, filter & CSV logic
│   │   ├── dataset.ts           # 5,200 deterministic synthetic flight records
│   │   ├── model.ts             # One-hot softmax regression trainer & evaluator
│   │   └── types.ts             # Flight types, airlines, airports, codes
│   ├── pages/                   # 8 dashboard pages
│   ├── App.tsx
│   ├── index.css
│   └── router.ts                # Hash-based router
├── backend/
│   ├── data/
│   │   ├── generate_csv.mjs     # Generates backend/data/airline_flights.csv
│   │   └── validate_dataset.py  # Validates >= 5,200 rows, types, duplicates, nulls
│   ├── mysql/
│   │   ├── airlines_schema.sql  # airlines, airports, flights (PK+FK), airline_monthly_stats
│   │   └── airlines_queries.sql # Load instructions & analytical/integrity SQL queries
│   ├── hadoop/
│   │   └── hdfs_dirs.sh         # Creates HDFS directory layout from .env
│   ├── hive/
│   │   └── airlines_queries.hql # External flights table, 5 queries & CTAS export table
│   ├── sqoop/
│   │   ├── sqoop_env.sh                 # Loads .env & manages 0600 temp --password-file
│   │   ├── 01_import_to_hdfs.sh         # Full MySQL -> HDFS import + records .last_flight_id
│   │   ├── 02_import_selected_columns.sh# Subset column import (--columns)
│   │   ├── 03_conditional_import.sh     # Filtered import (--where)
│   │   ├── 04_incremental_import.sh     # Incremental append (--check-column id)
│   │   └── 05_export_to_mysql.sh        # HDFS/Hive -> MySQL upsert export
│   └── ml/
│       ├── train_model.py       # Cleans CSV, trains LogisticRegression, saves model/metrics
│       ├── predict_delay.py     # Validates inputs & predicts flight delay category
│       └── test_ml.py           # Automated dataset & ML unit/integration tests
├── tests/
│   └── verify_frontend_data.mjs # Automated frontend parity, analytics, CSV & ML checks
├── .env.example
├── package.json
├── requirements.txt
└── README.md
```

---

## Execution Modes (Browser Demo vs. Big-Data Cluster)

| Component | Where It Runs | External Services Needed? |
|---|---|---|
| React Dashboard, Charts, Filters, CSV Export, In-Browser ML | Local Browser | None (runs directly via Vite) |
| CSV Generation & Validation (`generate_csv.mjs`, `validate_dataset.py`) | Local Node.js / Python | None |
| Python ML Training & Prediction (`train_model.py`, `predict_delay.py`) | Local Python 3 (`pandas`, `scikit-learn`, `numpy`) | None |
| MySQL Schema & Queries | External / Local MySQL Server | MySQL 8 |
| HDFS Directory Setup, Sqoop Import/Export, Hive Queries | External / Local Hadoop Cluster | Hadoop HDFS, Apache Sqoop, Apache Hive, MySQL JDBC driver |

> **Honesty note:** Hadoop, Sqoop, Hive, and MySQL require an installed big-data cluster/database service and are **not executed** unless run on a configured environment.

---

## Prerequisites

**Frontend & Dataset Generator:**
- Node.js 20+ (tested with Node.js `v26.13.1`) and npm

**Python Validation & ML:**
- Python 3.10–3.13 (note: Windows Application Control policies may block unsigned Python C-extension DLLs in locked-down environments)
- `pip install -r requirements.txt` (`pandas>=2.0`, `scikit-learn>=1.3`, `numpy>=1.24`)

**Big-Data Pipeline (External Cluster / Linux or WSL2):**
- Java 8 or 11
- MySQL 8 + MySQL Connector/J (`mysql-connector-j-*.jar` placed in `$SQOOP_HOME/lib/`)
- Hadoop 3.x (HDFS running)
- Apache Sqoop 1.4.7+
- Apache Hive 3.x

---

## Installation & Dataset Generation

```bash
# 1. Install frontend dependencies
npm install

# 2. Generate the 5,200-record dataset CSV (matches src/data/dataset.ts 1:1)
node backend/data/generate_csv.mjs

# 3. Validate dataset integrity (row count, schema, types, duplicates, missing values)
python backend/data/validate_dataset.py --csv backend/data/airline_flights.csv

# 4. Copy environment template and configure credentials
cp .env.example .env
```

---

## Configuration (`.env`)

All Hadoop and Sqoop scripts read configuration from `.env` (git-ignored). Never commit `.env` or hardcode credentials.

```ini
# MySQL connection
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_DATABASE=airlines_db
MYSQL_USER=airlines_user
MYSQL_PASSWORD=your_secure_password

# HDFS paths
HDFS_BASE_DIR=/user/airlines
HDFS_FLIGHTS_DIR=/user/airlines/flights
HDFS_DELAY_SUBSET_DIR=/user/airlines/flights_delay_subset
HDFS_PROBLEMS_DIR=/user/airlines/flights_problems

# Hive
HIVE_DATABASE=airlines
```

`backend/sqoop/sqoop_env.sh` validates every variable with `set -euo pipefail` and writes `MYSQL_PASSWORD` to a temporary `chmod 600` file passed via `--password-file "file://..."` (automatically removed on exit), so passwords never appear in command arguments.

---

## Running the Frontend Dashboard

```bash
npm run dev       # Start Vite dev server
npm run build     # Build production bundle into dist/
npm run preview   # Preview production build
```

---

## MySQL Database Setup & Queries

1. Create the database user and enable `local_infile`:

```sql
CREATE USER IF NOT EXISTS 'airlines_user'@'localhost' IDENTIFIED BY 'your_secure_password';
GRANT ALL PRIVILEGES ON airlines_db.* TO 'airlines_user'@'localhost';
FLUSH PRIVILEGES;
SET GLOBAL local_infile = 1;
```

2. Create tables, primary keys, foreign keys, and seeded lookup tables (`airlines`, `airports`):

```bash
mysql -u airlines_user -p < backend/mysql/airlines_schema.sql
```

3. Load `backend/data/airline_flights.csv` into `flights`:

```bash
mysql --local-infile=1 -u airlines_user -p airlines_db -e "
LOAD DATA LOCAL INFILE '$(pwd)/backend/data/airline_flights.csv'
INTO TABLE flights
FIELDS TERMINATED BY ',' ENCLOSED BY '\"'
LINES TERMINATED BY '\n'
IGNORE 1 ROWS
(flight_id, airline, flight_number, source_airport, destination_airport,
 departure_date, departure_time, arrival_time, departure_delay, arrival_delay,
 flight_duration, distance, flight_status, cancellation_reason);"
```

4. Run the verification and analytical SQL queries:

```bash
mysql -u airlines_user -p < backend/mysql/airlines_queries.sql
```

---

## Hadoop HDFS & Apache Hive Configuration

1. Start HDFS and create the directory layout:

```bash
$HADOOP_HOME/sbin/start-dfs.sh
bash backend/hadoop/hdfs_dirs.sh
```

2. Run Apache Hive analytics after Sqoop import (`01_import_to_hdfs.sh`):

```bash
hive -f backend/hive/airlines_queries.hql
# or via Beeline:
beeline -u jdbc:hive2://localhost:10000 -f backend/hive/airlines_queries.hql
```

`airlines_queries.hql` defines:
- External table `airlines.flights` mapped to `/user/airlines/flights` (with `id` first to match Sqoop full import).
- 5 analytical queries (carrier counts, average operated delays, cancellation reasons, top 10 source airports, monthly delay trends).
- Managed table `airlines.airline_monthly_stats` stored as **comma-delimited `TEXTFILE`** (`FIELDS TERMINATED BY ',' LINES TERMINATED BY '\n'`) so `05_export_to_mysql.sh` can export it cleanly into MySQL.

---

## Apache Sqoop Pipeline (5 Scripts)

Ensure MySQL Connector/J is present in `$SQOOP_HOME/lib/` and `.env` is configured. Pass `-h` to any script for usage details.

```bash
# 1. Full import from MySQL -> HDFS (also initializes .last_flight_id)
bash backend/sqoop/01_import_to_hdfs.sh

# 2. Import selected columns only -> /user/airlines/flights_delay_subset
bash backend/sqoop/02_import_selected_columns.sh

# 3. Conditional import (Delayed / Cancelled only) -> /user/airlines/flights_problems
bash backend/sqoop/03_conditional_import.sh

# 4. Incremental append import (--check-column id) using .last_flight_id
bash backend/sqoop/04_incremental_import.sh

# 5. Export Hive airline_monthly_stats -> MySQL airline_monthly_stats (upsert)
bash backend/sqoop/05_export_to_mysql.sh
```

---

## Machine Learning (Python & In-Browser)

### Python (`scikit-learn`)

```bash
pip install -r requirements.txt

# Train & evaluate (80/20 stratified split)
python backend/ml/train_model.py --csv backend/data/airline_flights.csv --out-dir backend/ml

# Predict a single flight
python backend/ml/predict_delay.py \
  --airline "SkyJet Airways" \
  --source JFK \
  --dest LAX \
  --time 19:30 \
  --month 1 \
  --distance 2475
```

Outputs saved to `backend/ml/`:
- `model.pkl` — trained `LogisticRegression`, `StandardScaler`, feature column list, and class labels
- `metrics.json` — accuracy, macro F1, weighted F1, per-class precision/recall/F1/support, confusion matrix
- `feature_importance.json` — mean absolute coefficient magnitude per feature

### In-Browser ML (`src/data/model.ts` & `PredictionPage.tsx`)

Trains an async one-hot-encoded softmax regression classifier on the 5,200-flight dataset (80/20 split), displaying live training progress, accuracy, macro F1, per-class metrics, confusion matrix, grouped feature importance, loss curve, and interactive predictions.

---

## Testing & Verification

### Automated Checks

```bash
npm run typecheck    # Strict TypeScript check
npm run lint         # ESLint check
npm run build        # Production Vite bundle
npm test             # Verifies 5,200-row CSV/UI parity, KPIs, airport averages, filters, CSV export & browser ML
python backend/data/validate_dataset.py --csv backend/data/airline_flights.csv
python backend/ml/test_ml.py -v
```

### Shell Syntax Check (Linux / Git Bash)

```bash
bash -n backend/sqoop/*.sh backend/hadoop/hdfs_dirs.sh
```

### Manual Dashboard Test Checklist

1. **Overview** — 8 KPI cards (`5,200` total flights, `8` airlines, `12` airports, `900` completed, `3,856` delayed, `444` cancelled) and 4 charts render.
2. **Airline Performance** — Metric dropdown updates bar chart; airline selector and table row clicks update the summary cards.
3. **Flight Delay Analysis** — Donut, monthly line, hourly bar, delay bucket bar, and monthly table render.
4. **Airport Analysis** — Top 10 source/destination bars, traffic bar, delay scatter plot, and statistics table render.
5. **Flight Status** — Status pie chart, cancellation reasons bar chart, monthly cancellation trend, and reason cards render.
6. **Data Explorer** — Search, Airline, Airport, Date From/To, and Status filters update table & count; **Download CSV** exports filtered rows; **Reset** restores all 5,200 rows.
7. **Delay Prediction (ML)** — **Train Model** computes metrics, confusion matrix, feature importance, and loss curve; **Predict Delay** outputs category and probabilities.
8. **Sqoop & Hive Pipeline** — File selector switches scripts; **Copy** copies script contents to clipboard.

---

## Troubleshooting

- **`sqoop: command not found` / `hadoop: command not found`**: Ensure Hadoop and Sqoop are installed and added to `PATH` on your cluster host (or WSL2/Linux VM).
- **`LOAD DATA LOCAL INFILE` rejected**: Set `SET GLOBAL local_infile = 1;` in MySQL and invoke the client with `--local-infile=1`.
- **Hive table shows NULL columns**: Confirm Sqoop imported with `--fields-terminated-by ','` and `airlines_queries.hql` uses `FIELDS TERMINATED BY ','`.
- **Sqoop export fails parsing Hive output**: Re-run `backend/hive/airlines_queries.hql` so `airline_monthly_stats` is created with `ROW FORMAT DELIMITED FIELDS TERMINATED BY ',' STORED AS TEXTFILE`.
- **Windows Application Control blocks `scipy` / `sklearn` DLLs**: On Windows machines with strict Smart App Control / WDAC policies, run Python ML scripts inside WSL2 or a signed Python environment.
