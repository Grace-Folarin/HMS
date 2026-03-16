USE hms_db;

-- ─── Make admission_id nullable in prescriptions, add appointment_id + quantity ─

ALTER TABLE prescriptions
  MODIFY COLUMN admission_id INT UNSIGNED NULL,
  ADD COLUMN appointment_id  INT UNSIGNED NULL AFTER admission_id,
  ADD CONSTRAINT fk_rx_appointment FOREIGN KEY (appointment_id)
    REFERENCES appointments(id) ON DELETE RESTRICT;

-- ─── Make admission_id nullable in lab_orders, add appointment_id + price ──────

ALTER TABLE lab_orders
  MODIFY COLUMN admission_id INT UNSIGNED NULL,
  ADD COLUMN appointment_id  INT UNSIGNED NULL AFTER admission_id,
  ADD COLUMN price           DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER clinical_notes,
  ADD CONSTRAINT fk_lo_appointment FOREIGN KEY (appointment_id)
    REFERENCES appointments(id) ON DELETE RESTRICT;

-- ─── New appointment-level bill line items ──────────────────────────────────────

CREATE TABLE IF NOT EXISTS appointment_bills (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  bill_number    VARCHAR(20) UNIQUE NOT NULL,
  appointment_id INT UNSIGNED NOT NULL,
  patient_id     INT UNSIGNED NOT NULL,
  location_id    INT UNSIGNED NOT NULL,
  bill_type      ENUM('Prescription','Lab','Consultation','Other') NOT NULL,
  reference_id   INT UNSIGNED NULL,
  description    VARCHAR(500) NOT NULL,
  unit_amount    DECIMAL(10,2) NOT NULL DEFAULT 0,
  quantity       INT UNSIGNED  NOT NULL DEFAULT 1,
  total_amount   DECIMAL(10,2) NOT NULL DEFAULT 0,
  payment_status ENUM('Pending','Paid','Waived','Partial') NOT NULL DEFAULT 'Pending',
  amount_paid    DECIMAL(10,2) NOT NULL DEFAULT 0,
  payment_method ENUM('Cash','Card','Transfer','Insurance','Mobile Money','Waiver') NULL,
  payment_date   DATETIME NULL,
  notes          TEXT NULL,
  generated_by   INT UNSIGNED NOT NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ab_appointment FOREIGN KEY (appointment_id) REFERENCES appointments(id),
  CONSTRAINT fk_ab_patient     FOREIGN KEY (patient_id)     REFERENCES patients(id),
  CONSTRAINT fk_ab_location    FOREIGN KEY (location_id)    REFERENCES locations(id),
  CONSTRAINT fk_ab_generated   FOREIGN KEY (generated_by)   REFERENCES users(id),
  INDEX idx_ab_appointment (appointment_id),
  INDEX idx_ab_patient     (patient_id),
  INDEX idx_ab_status      (payment_status)
);
