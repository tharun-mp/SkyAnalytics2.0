-- ============================================================
-- MySQL Data Load & Analytical Verification Queries
-- Database: airlines_db
--
-- To load the generated CSV (from project root, with local_infile=1):
--   mysql --local-infile=1 -u <user> -p airlines_db -e "
--     LOAD DATA LOCAL INFILE '$(pwd)/backend/data/airline_flights.csv'
--     INTO TABLE flights
--     FIELDS TERMINATED BY ',' ENCLOSED BY '\"'
--     LINES TERMINATED BY '\n'
--     IGNORE 1 ROWS
--     (flight_id, airline, flight_number, source_airport, destination_airport,
--      departure_date, departure_time, arrival_time, departure_delay, arrival_delay,
--      flight_duration, distance, flight_status, cancellation_reason);"
--
-- Then run these verification & analytical queries:
--   mysql -u <user> -p < backend/mysql/airlines_queries.sql
-- ============================================================

USE airlines_db;

-- 1. Dataset integrity checks (total >= 5200, zero duplicate flight_ids, zero invalid routes)
SELECT COUNT(*) AS total_flights,
       COUNT(DISTINCT flight_id) AS unique_flight_ids,
       SUM(CASE WHEN source_airport = destination_airport THEN 1 ELSE 0 END) AS invalid_same_airport
FROM flights;

-- 2. Overall KPI summary
SELECT COUNT(*) AS total_flights,
       SUM(CASE WHEN flight_status = 'Completed' THEN 1 ELSE 0 END) AS completed,
       SUM(CASE WHEN flight_status = 'Delayed' THEN 1 ELSE 0 END) AS delayed_flights,
       SUM(CASE WHEN flight_status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled,
       ROUND(AVG(CASE WHEN flight_status != 'Cancelled' THEN departure_delay END), 2) AS avg_dep_delay,
       ROUND(AVG(CASE WHEN flight_status != 'Cancelled' THEN arrival_delay END), 2) AS avg_arr_delay
FROM flights;

-- 3. Airline performance summary
SELECT f.airline,
       a.airline_code,
       COUNT(*) AS total,
       SUM(CASE WHEN f.flight_status = 'Completed' THEN 1 ELSE 0 END) AS completed,
       SUM(CASE WHEN f.flight_status = 'Delayed' THEN 1 ELSE 0 END) AS delayed_flights,
       SUM(CASE WHEN f.flight_status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled,
       ROUND(AVG(CASE WHEN f.flight_status != 'Cancelled' THEN f.departure_delay END), 2) AS avg_dep_delay,
       ROUND(AVG(CASE WHEN f.flight_status != 'Cancelled' THEN f.arrival_delay END), 2) AS avg_arr_delay
FROM flights f
JOIN airlines a ON a.airline_name = f.airline
GROUP BY f.airline, a.airline_code
ORDER BY total DESC;

-- 4. Cancellation breakdown
SELECT cancellation_reason, COUNT(*) AS cnt
FROM flights
WHERE flight_status = 'Cancelled'
GROUP BY cancellation_reason
ORDER BY cnt DESC;

-- 5. Top 10 busiest source airports
SELECT f.source_airport, ap.city, COUNT(*) AS departures,
       ROUND(AVG(CASE WHEN f.flight_status != 'Cancelled' THEN f.departure_delay END), 2) AS avg_dep_delay
FROM flights f
JOIN airports ap ON ap.airport_code = f.source_airport
GROUP BY f.source_airport, ap.city
ORDER BY departures DESC
LIMIT 10;

-- 6. Monthly delay trends
SELECT DATE_FORMAT(departure_date, '%Y-%m') AS month,
       COUNT(*) AS total,
       ROUND(AVG(CASE WHEN flight_status != 'Cancelled' THEN departure_delay END), 2) AS avg_dep_delay,
       ROUND(AVG(CASE WHEN flight_status != 'Cancelled' THEN arrival_delay END), 2) AS avg_arr_delay
FROM flights
GROUP BY DATE_FORMAT(departure_date, '%Y-%m')
ORDER BY month;

-- 7. Verify Sqoop-exported report table
SELECT COUNT(*) AS exported_monthly_rows FROM airline_monthly_stats;
SELECT * FROM airline_monthly_stats ORDER BY month, airline LIMIT 20;
