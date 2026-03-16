-- Migration 006: Appointment Vitals and Findings
-- Vitals recorded by Receptionist/Nurse before/during the appointment
-- Findings recorded by Doctor after the appointment

CREATE TABLE IF NOT EXISTS appointment_vitals (
  id               INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  appointment_id   INT UNSIGNED    NOT NULL,
  temperature      DECIMAL(4,1)    NULL COMMENT 'Celsius',
  pulse            TINYINT UNSIGNED NULL COMMENT 'bpm',
  respiration_rate TINYINT UNSIGNED NULL COMMENT 'breaths/min',
  systolic_bp      SMALLINT UNSIGNED NULL COMMENT 'mmHg',
  diastolic_bp     SMALLINT UNSIGNED NULL COMMENT 'mmHg',
  spo2             TINYINT UNSIGNED NULL COMMENT 'percent',
  weight           DECIMAL(5,1)    NULL COMMENT 'kg',
  height           DECIMAL(5,1)    NULL COMMENT 'cm',
  pain_score       TINYINT UNSIGNED NULL COMMENT '0-10',
  notes            TEXT            NULL,
  recorded_by      INT UNSIGNED    NOT NULL,
  recorded_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_appt_vitals (appointment_id),
  CONSTRAINT fk_appt_vitals_appt FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
  CONSTRAINT fk_appt_vitals_recorder FOREIGN KEY (recorded_by) REFERENCES users(id)
);
  
CREATE TABLE IF NOT EXISTS appointment_findings (
  id                INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  appointment_id    INT UNSIGNED    NOT NULL,
  chief_complaint   TEXT            NULL,
  examination_notes TEXT            NULL,
  diagnosis         TEXT            NULL,
  treatment_plan    TEXT            NULL,
  follow_up_notes   TEXT            NULL,
  doctor_id         INT UNSIGNED    NOT NULL,
  created_at        DATETIME        DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_appt_findings (appointment_id),
  CONSTRAINT fk_appt_findings_appt   FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
  CONSTRAINT fk_appt_findings_doctor FOREIGN KEY (doctor_id) REFERENCES users(id)
);
