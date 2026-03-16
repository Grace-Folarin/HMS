-- ============================================================
-- Migration 005: Appointments Enhancements & Case Management
-- Run: mysql -u root -p hms_db < database/migrations/005_appointments_and_cases.sql
-- ============================================================

USE hms_db;

-- ──────────────────────────────────────────────────────────────
-- APPOINTMENTS: extend status enum and add new columns
-- ──────────────────────────────────────────────────────────────

ALTER TABLE appointments
  MODIFY COLUMN status ENUM(
    'Pending',
    'Scheduled',
    'Confirmed',
    'In Progress',
    'Completed',
    'Cancelled',
    'No Show',
    'Rescheduled'
  ) NOT NULL DEFAULT 'Scheduled',

  ADD COLUMN source ENUM('Receptionist','Patient','Doctor','Walk-in')
    NOT NULL DEFAULT 'Receptionist'
    AFTER created_by,

  ADD COLUMN cancellation_reason TEXT NULL
    AFTER notes,

  ADD COLUMN reschedule_reason TEXT NULL
    AFTER cancellation_reason,

  ADD COLUMN transferred_to_doctor_id INT UNSIGNED NULL
    AFTER reschedule_reason,

  ADD COLUMN transfer_reason TEXT NULL
    AFTER transferred_to_doctor_id,

  ADD CONSTRAINT fk_appt_transfer_doctor
    FOREIGN KEY (transferred_to_doctor_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE;

-- ──────────────────────────────────────────────────────────────
-- CASES TABLE
-- ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS cases (
  id                     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  case_number            VARCHAR(30)   NOT NULL UNIQUE,
  patient_id             INT UNSIGNED  NOT NULL,
  location_id            INT UNSIGNED  NOT NULL,
  primary_doctor_id      INT UNSIGNED  NOT NULL,
  opened_by              INT UNSIGNED  NOT NULL,
  title                  VARCHAR(255)  NOT NULL,
  case_type              ENUM(
    'Diagnosis Confirmation',
    'Differential Diagnosis',
    'Chronic Management',
    'Post-operative',
    'Other'
  ) NOT NULL DEFAULT 'Differential Diagnosis',
  priority               ENUM('Routine','Urgent','Critical') NOT NULL DEFAULT 'Routine',
  status                 ENUM(
    'Active',
    'Under Investigation',
    'Awaiting Test Results',
    'Pending Review',
    'Resolved',
    'Referred',
    'Closed'
  ) NOT NULL DEFAULT 'Active',
  initial_symptoms       TEXT          NOT NULL,
  preliminary_assessment TEXT          NULL,
  investigation_plan     TEXT          NULL,
  final_diagnosis        TEXT          NULL,
  resolution_notes       TEXT          NULL,
  resolved_at            DATETIME      NULL,
  closed_at              DATETIME      NULL,
  created_at             DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at             DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_case_patient  FOREIGN KEY (patient_id)         REFERENCES patients(id)  ON DELETE RESTRICT,
  CONSTRAINT fk_case_location FOREIGN KEY (location_id)        REFERENCES locations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_case_doctor   FOREIGN KEY (primary_doctor_id)  REFERENCES users(id)     ON DELETE RESTRICT,
  CONSTRAINT fk_case_opener   FOREIGN KEY (opened_by)          REFERENCES users(id)     ON DELETE RESTRICT,
  INDEX idx_case_patient  (patient_id),
  INDEX idx_case_doctor   (primary_doctor_id),
  INDEX idx_case_status   (status),
  INDEX idx_case_location (location_id),
  INDEX idx_case_priority (priority),
  INDEX idx_case_created  (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ──────────────────────────────────────────────────────────────
-- CASE NOTES (timeline events)
-- ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS case_notes (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  case_id    INT UNSIGNED NOT NULL,
  author_id  INT UNSIGNED NOT NULL,
  note_type  ENUM(
    'Progress Note',
    'Test Result',
    'Consultation',
    'Treatment Update',
    'Status Change',
    'General'
  ) NOT NULL DEFAULT 'General',
  content    TEXT         NOT NULL,
  is_private TINYINT(1)   NOT NULL DEFAULT 0,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cn_case   FOREIGN KEY (case_id)   REFERENCES cases(id) ON DELETE CASCADE,
  CONSTRAINT fk_cn_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_cn_case    (case_id),
  INDEX idx_cn_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ──────────────────────────────────────────────────────────────
-- CASE CONSULTATIONS
-- ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS case_consultations (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  case_id        INT UNSIGNED NOT NULL,
  requested_by   INT UNSIGNED NOT NULL,
  consultant_id  INT UNSIGNED NOT NULL,
  request_notes  TEXT         NOT NULL,
  response_notes TEXT         NULL,
  status         ENUM('Pending','Accepted','Completed','Declined') NOT NULL DEFAULT 'Pending',
  responded_at   DATETIME     NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_cc_case       FOREIGN KEY (case_id)       REFERENCES cases(id) ON DELETE CASCADE,
  CONSTRAINT fk_cc_requester  FOREIGN KEY (requested_by)  REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_cc_consultant FOREIGN KEY (consultant_id) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_cc_case       (case_id),
  INDEX idx_cc_consultant (consultant_id),
  INDEX idx_cc_status     (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ──────────────────────────────────────────────────────────────
-- Link appointments and lab_orders to cases
-- ──────────────────────────────────────────────────────────────

ALTER TABLE appointments
  ADD COLUMN case_id INT UNSIGNED NULL AFTER transfer_reason,
  ADD CONSTRAINT fk_appt_case FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE SET NULL;

ALTER TABLE lab_orders
  ADD COLUMN case_id INT UNSIGNED NULL,
  ADD CONSTRAINT fk_lo_case FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE SET NULL;
