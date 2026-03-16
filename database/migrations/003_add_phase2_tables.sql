-- Migration 003: Add Phase 2 tables (lab_orders, lab_results, appointments)
-- Run this SQL against an existing database.
-- Fresh installs can skip this — schema.sql already includes these tables.

CREATE TABLE IF NOT EXISTS lab_orders (
  id              INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  admission_id    INT UNSIGNED    NOT NULL,
  patient_id      INT UNSIGNED    NOT NULL,
  location_id     INT UNSIGNED    NOT NULL,
  ordered_by      INT UNSIGNED    NOT NULL,
  test_name       VARCHAR(200)    NOT NULL,
  test_code       VARCHAR(50),
  category        VARCHAR(100),
  priority        ENUM('Routine','Urgent','STAT') NOT NULL DEFAULT 'Routine',
  clinical_notes  TEXT,
  status          ENUM('Pending','In Progress','Completed','Cancelled') NOT NULL DEFAULT 'Pending',
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_lo_admission FOREIGN KEY (admission_id) REFERENCES admissions(id),
  CONSTRAINT fk_lo_patient   FOREIGN KEY (patient_id)   REFERENCES patients(id),
  CONSTRAINT fk_lo_location  FOREIGN KEY (location_id)  REFERENCES locations(id),
  CONSTRAINT fk_lo_doctor    FOREIGN KEY (ordered_by)   REFERENCES users(id),
  INDEX idx_lo_admission (admission_id),
  INDEX idx_lo_status    (status),
  INDEX idx_lo_patient   (patient_id),
  INDEX idx_lo_location  (location_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lab_results (
  id              INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  lab_order_id    INT UNSIGNED    NOT NULL UNIQUE,
  processed_by    INT UNSIGNED    NOT NULL,
  result_value    TEXT            NOT NULL,
  reference_range VARCHAR(200),
  unit            VARCHAR(50),
  interpretation  ENUM('Normal','Low','High','Critical'),
  notes           TEXT,
  result_date     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_lr_order      FOREIGN KEY (lab_order_id) REFERENCES lab_orders(id),
  CONSTRAINT fk_lr_technician FOREIGN KEY (processed_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS appointments (
  id               INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  patient_id       INT UNSIGNED    NOT NULL,
  doctor_id        INT UNSIGNED    NOT NULL,
  location_id      INT UNSIGNED    NOT NULL,
  created_by       INT UNSIGNED    NOT NULL,
  appointment_date DATE            NOT NULL,
  appointment_time TIME            NOT NULL,
  duration_minutes TINYINT UNSIGNED NOT NULL DEFAULT 30,
  type             ENUM('Consultation','Follow-up','Procedure','Lab Review','Other') NOT NULL DEFAULT 'Consultation',
  reason           TEXT,
  status           ENUM('Scheduled','Confirmed','Completed','Cancelled','No Show') NOT NULL DEFAULT 'Scheduled',
  notes            TEXT,
  created_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_appt_patient  FOREIGN KEY (patient_id)  REFERENCES patients(id),
  CONSTRAINT fk_appt_doctor   FOREIGN KEY (doctor_id)   REFERENCES users(id),
  CONSTRAINT fk_appt_location FOREIGN KEY (location_id) REFERENCES locations(id),
  CONSTRAINT fk_appt_creator  FOREIGN KEY (created_by)  REFERENCES users(id),
  INDEX idx_appt_patient  (patient_id),
  INDEX idx_appt_doctor   (doctor_id),
  INDEX idx_appt_date     (appointment_date),
  INDEX idx_appt_location (location_id),
  INDEX idx_appt_status   (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
