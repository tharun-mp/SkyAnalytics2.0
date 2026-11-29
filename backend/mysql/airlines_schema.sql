-- ============================================================
-- MySQL schema for the Airline Data Visualization project.
-- Database: airlines_db
--
-- Run with:
--   mysql -u <user> -p < backend/mysql/airlines_schema.sql
--
-- Includes:
--   1. Dimension tables (airlines, airports) with Primary Keys
--   2. Fact table (flights) with Primary Key, Unique Key, and Foreign Keys
--   3. Aggregated report table (airline_monthly_stats) populated by Sqoop export
-- ============================================================

CREATE DATABASE IF NOT EXISTS airlines_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE airlines_db;

DROP TABLE IF EXISTS airline_monthly_stats;
DROP TABLE IF EXISTS flights;
DROP TABLE IF EXISTS airlines;
DROP TABLE IF EXISTS airports;

-- Dimension table: Carriers
CREATE TABLE airlines (
  airline_name VARCHAR(40) NOT NULL,
  airline_code VARCHAR(4)  NOT NULL,
  PRIMARY KEY (airline_name),
  UNIQUE KEY uq_airline_code (airline_code)
);

-- Dimension table: Airports
CREATE TABLE airports (
  airport_code VARCHAR(8)  NOT NULL,
  city         VARCHAR(64) NOT NULL,
  PRIMARY KEY (airport_code)
);

-- Seed dimension tables matching the dataset generator & frontend
INSERT INTO airlines (airline_name, airline_code) VALUES
  ('SkyJet Airways', 'SJ'),
  ('Oceanic Air', 'OA'),
  ('Pinnacle Air', 'PA'),
  ('Crestline Airlines', 'CA'),
  ('Meridian Air', 'MA'),
  ('Aurora Airlines', 'AA'),
  ('VistaJet Express', 'VJ'),
  ('Summit Airways', 'SA');

INSERT INTO airports (airport_code, city) VALUES
  ('JFK', 'New York'),
  ('LAX', 'Los Angeles'),
  ('ORD', 'Chicago'),
  ('ATL', 'Atlanta'),
  ('DFW', 'Dallas'),
  ('DEN', 'Denver'),
  ('SFO', 'San Francisco'),
  ('SEA', 'Seattle'),
  ('MIA', 'Miami'),
  ('BOS', 'Boston'),
  ('PHX', 'Phoenix'),
  ('IAH', 'Houston');

-- Fact table: Flights
-- The `id` column is a numeric auto-increment used by Sqoop's
-- incremental append import (--check-column id).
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
  CONSTRAINT fk_flights_airline
    FOREIGN KEY (airline) REFERENCES airlines (airline_name)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_flights_source_airport
    FOREIGN KEY (source_airport) REFERENCES airports (airport_code)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_flights_destination_airport
    FOREIGN KEY (destination_airport) REFERENCES airports (airport_code)
    ON UPDATE CASCADE ON DELETE RESTRICT
);

-- Report table populated by Sqoop export (05_export_to_mysql.sh).
-- Column order matches the Hive CTAS in backend/hive/airlines_queries.hql:
--   airline, month, total, avg_dep_delay, avg_arr_delay
CREATE TABLE airline_monthly_stats (
  airline        VARCHAR(40) NOT NULL,
  month          VARCHAR(8)  NOT NULL,
  total          INT         NOT NULL,
  avg_dep_delay  DOUBLE      NOT NULL,
  avg_arr_delay  DOUBLE      NOT NULL,
  PRIMARY KEY (airline, month),
  KEY idx_am_month (month),
  CONSTRAINT fk_monthly_stats_airline
    FOREIGN KEY (airline) REFERENCES airlines (airline_name)
    ON UPDATE CASCADE ON DELETE RESTRICT
);

SELECT 'Schema ready. Next: run node backend/data/generate_csv.mjs and load backend/data/airline_flights.csv.' AS status;
