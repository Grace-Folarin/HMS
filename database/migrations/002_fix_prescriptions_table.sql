-- Migration 002: Fix prescriptions table schema
-- Run this if you already have data in the DB (schema.sql has been updated for fresh installs)
--
-- Changes:
--   1. duration_days (TINYINT) → duration (VARCHAR 100)  — frontend sends "5 days", "2 weeks", etc.
--   2. quantity → add DEFAULT 1                           — quantity is no longer sent by the form
--   3. Add special_notes TEXT column                     — pharmacist/doctor notes on dispensing

ALTER TABLE prescriptions
  CHANGE COLUMN duration_days duration VARCHAR(100) NOT NULL DEFAULT '',
  ALTER COLUMN quantity SET DEFAULT 1,
  ADD COLUMN special_notes TEXT AFTER instructions;
--Work on phase four. without the mobile app support and telemedicine integration. 