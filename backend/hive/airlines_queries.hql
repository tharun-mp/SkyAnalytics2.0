-- ============================================================
-- Hive: airline analytics
-- Run with:
--   hive -f backend/hive/airlines_queries.hql
-- or:
--   beeline -u jdbc:hive2://localhost:10000 -f backend/hive/airlines_queries.hql
-- ============================================================
CREATE DATABASE IF NOT EXISTS airlines;
USE airlines;

-- External table pointing at the Sqoop-imported HDFS directory.
-- Column order matches the full Sqoop import from MySQL (id first).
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
FROM flights
GROUP BY airline
ORDER BY flight_count DESC;

-- 2. Average delays by airline (operated flights only)
SELECT airline,
       ROUND(AVG(departure_delay), 2) AS avg_dep_delay,
       ROUND(AVG(arrival_delay), 2)   AS avg_arr_delay
FROM flights
WHERE flight_status != 'Cancelled'
GROUP BY airline
ORDER BY avg_dep_delay DESC;

-- 3. Cancellation analysis
SELECT cancellation_reason, COUNT(*) AS cnt
FROM flights
WHERE flight_status = 'Cancelled'
GROUP BY cancellation_reason
ORDER BY cnt DESC;

-- 4. Airport traffic (top 10 source airports)
SELECT source_airport, COUNT(*) AS departures
FROM flights
GROUP BY source_airport
ORDER BY departures DESC
LIMIT 10;

-- 5. Monthly delay statistics (operated flights only)
SELECT SUBSTR(departure_date, 1, 7) AS month,
       COUNT(*) AS total,
       ROUND(AVG(departure_delay), 2) AS avg_dep_delay
FROM flights
WHERE flight_status != 'Cancelled'
GROUP BY SUBSTR(departure_date, 1, 7)
ORDER BY month;

-- Store aggregated airline-month statistics as a comma-delimited Hive table
-- compatible with Sqoop export (backend/sqoop/05_export_to_mysql.sh).
DROP TABLE IF EXISTS airline_monthly_stats;

CREATE TABLE airline_monthly_stats
ROW FORMAT DELIMITED
FIELDS TERMINATED BY ','
LINES TERMINATED BY '\n'
STORED AS TEXTFILE
AS
SELECT airline,
       SUBSTR(departure_date, 1, 7) AS month,
       COUNT(*) AS total,
       COALESCE(ROUND(AVG(CASE WHEN flight_status != 'Cancelled' THEN departure_delay END), 2), 0.0) AS avg_dep_delay,
       COALESCE(ROUND(AVG(CASE WHEN flight_status != 'Cancelled' THEN arrival_delay END), 2), 0.0)   AS avg_arr_delay
FROM flights
GROUP BY airline, SUBSTR(departure_date, 1, 7);
