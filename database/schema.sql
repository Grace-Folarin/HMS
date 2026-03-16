-- ============================================================
-- HMS Portal - Complete Database Schema
-- MySQL 8.0+
-- Run: mysql -u root -p < schema.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS hms_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE hms_db;

-- ============================================================
-- 1. LOCATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS locations (
  id          INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(150)    NOT NULL,
  code        VARCHAR(20)     NOT NULL UNIQUE,
  address     TEXT,
  city        VARCHAR(100),
  state       VARCHAR(100),
  country     VARCHAR(100)    NOT NULL DEFAULT 'Nigeria',
  phone       VARCHAR(30),
  email       VARCHAR(150),
  is_active   TINYINT(1)      NOT NULL DEFAULT 1,
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_locations_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 2. USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id              INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  location_id     INT UNSIGNED    NOT NULL,
  employee_id     VARCHAR(30)     UNIQUE,
  first_name      VARCHAR(100)    NOT NULL,
  last_name       VARCHAR(100)    NOT NULL,
  email           VARCHAR(191)    NOT NULL UNIQUE,
  phone           VARCHAR(30),
  password_hash   VARCHAR(255)    NOT NULL,
  role            ENUM('SuperAdmin','LocationAdmin','Receptionist','Nurse','Doctor','LabTechnician','Pharmacist','Patient') NOT NULL,
  is_active       TINYINT(1)      NOT NULL DEFAULT 1,
  last_login      DATETIME,
  refresh_token   VARCHAR(512),
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_location FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_users_role        (role),
  INDEX idx_users_location    (location_id),
  INDEX idx_users_is_active   (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 3. PATIENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS patients (
  id                    INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  location_id           INT UNSIGNED    NOT NULL,
  user_id               INT UNSIGNED    UNIQUE,
  mrn                   VARCHAR(20)     NOT NULL UNIQUE,
  first_name            VARCHAR(100)    NOT NULL,
  last_name             VARCHAR(100)    NOT NULL,
  other_names           VARCHAR(100),
  date_of_birth         DATE            NOT NULL,
  gender                ENUM('Male','Female','Other') NOT NULL,
  blood_group           ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-','Unknown') NOT NULL DEFAULT 'Unknown',
  genotype              ENUM('AA','AS','SS','AC','SC','Unknown') NOT NULL DEFAULT 'Unknown',
  phone                 VARCHAR(30),
  email                 VARCHAR(191),
  address               TEXT,
  city                  VARCHAR(100),
  state                 VARCHAR(100),
  nationality           VARCHAR(100)    NOT NULL DEFAULT 'Nigerian',
  next_of_kin_name      VARCHAR(200),
  next_of_kin_phone     VARCHAR(30),
  next_of_kin_relation  VARCHAR(50),
  allergies             TEXT,
  is_active             TINYINT(1)      NOT NULL DEFAULT 1,
  registered_by         INT UNSIGNED    NOT NULL,
  created_at            DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_patients_location   FOREIGN KEY (location_id)   REFERENCES locations(id),
  CONSTRAINT fk_patients_user       FOREIGN KEY (user_id)       REFERENCES users(id),
  CONSTRAINT fk_patients_registered FOREIGN KEY (registered_by) REFERENCES users(id),
  FULLTEXT  ft_patients_name (first_name, last_name, other_names),
  INDEX idx_patients_mrn      (mrn),
  INDEX idx_patients_location (location_id),
  INDEX idx_patients_phone    (phone),
  INDEX idx_patients_email    (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 4. INSURANCE INFO
-- ============================================================
CREATE TABLE IF NOT EXISTS insurance_info (
  id              INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  patient_id      INT UNSIGNED    NOT NULL UNIQUE,
  provider_name   VARCHAR(150)    NOT NULL,
  policy_number   VARCHAR(100)    NOT NULL,
  group_number    VARCHAR(100),
  coverage_type   ENUM('HMO','PPO','EPO','POS','NHIS','Other') NOT NULL DEFAULT 'NHIS',
  expiry_date     DATE,
  is_active       TINYINT(1)      NOT NULL DEFAULT 1,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_insurance_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 5. ADMISSIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS admissions (
  id                    INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  patient_id            INT UNSIGNED    NOT NULL,
  location_id           INT UNSIGNED    NOT NULL,
  admission_number      VARCHAR(30)     NOT NULL UNIQUE,
  admitted_by           INT UNSIGNED    NOT NULL,
  attending_doctor_id   INT UNSIGNED,
  ward                  VARCHAR(100),
  bed_number            VARCHAR(20),
  chief_complaint       TEXT            NOT NULL,
  triage_level          ENUM('Critical','Emergent','Urgent','Less Urgent','Non Urgent') NOT NULL DEFAULT 'Urgent',
  triage_notes          TEXT,
  triaged_by            INT UNSIGNED,
  triaged_at            DATETIME,
  status                ENUM('Admitted','Discharged','Transferred','Absconded') NOT NULL DEFAULT 'Admitted',
  admitted_at           DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  discharged_at         DATETIME,
  discharge_summary     TEXT,
  created_at            DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_admissions_patient  FOREIGN KEY (patient_id)          REFERENCES patients(id),
  CONSTRAINT fk_admissions_location FOREIGN KEY (location_id)         REFERENCES locations(id),
  CONSTRAINT fk_admissions_admitted FOREIGN KEY (admitted_by)         REFERENCES users(id),
  CONSTRAINT fk_admissions_doctor   FOREIGN KEY (attending_doctor_id) REFERENCES users(id),
  CONSTRAINT fk_admissions_nurse    FOREIGN KEY (triaged_by)          REFERENCES users(id),
  INDEX idx_admissions_patient    (patient_id),
  INDEX idx_admissions_status     (status),
  INDEX idx_admissions_location   (location_id),
  INDEX idx_admissions_doctor     (attending_doctor_id),
  INDEX idx_admissions_admitted_at (admitted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 6. VITAL SIGNS
-- ============================================================
CREATE TABLE IF NOT EXISTS vital_signs (
  id                INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  admission_id      INT UNSIGNED    NOT NULL,
  patient_id        INT UNSIGNED    NOT NULL,
  recorded_by       INT UNSIGNED    NOT NULL,
  temperature_c     DECIMAL(4,1),
  pulse_bpm         SMALLINT UNSIGNED,
  respiration_rpm   SMALLINT UNSIGNED,
  bp_systolic       SMALLINT UNSIGNED,
  bp_diastolic      SMALLINT UNSIGNED,
  spo2_percent      DECIMAL(4,1),
  weight_kg         DECIMAL(5,1),
  height_cm         DECIMAL(5,1),
  pain_score        TINYINT UNSIGNED,
  notes             TEXT,
  recorded_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at        DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_vitals_admission FOREIGN KEY (admission_id) REFERENCES admissions(id),
  CONSTRAINT fk_vitals_patient   FOREIGN KEY (patient_id)   REFERENCES patients(id),
  CONSTRAINT fk_vitals_nurse     FOREIGN KEY (recorded_by)  REFERENCES users(id),
  INDEX idx_vitals_admission  (admission_id),
  INDEX idx_vitals_recorded_at (recorded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 7. DIAGNOSES
-- ============================================================
CREATE TABLE IF NOT EXISTS diagnoses (
  id                  INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  admission_id        INT UNSIGNED    NOT NULL,
  patient_id          INT UNSIGNED    NOT NULL,
  doctor_id           INT UNSIGNED    NOT NULL,
  icd10_code          VARCHAR(10),
  diagnosis_name      VARCHAR(255)    NOT NULL,
  type                ENUM('Primary','Secondary','Tertiary','Differential') NOT NULL DEFAULT 'Primary',
  consultation_notes  TEXT,
  plan                TEXT,
  is_confirmed        TINYINT(1)      NOT NULL DEFAULT 0,
  confirmed_at        DATETIME,
  created_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_diagnoses_admission FOREIGN KEY (admission_id) REFERENCES admissions(id),
  CONSTRAINT fk_diagnoses_patient   FOREIGN KEY (patient_id)   REFERENCES patients(id),
  CONSTRAINT fk_diagnoses_doctor    FOREIGN KEY (doctor_id)    REFERENCES users(id),
  INDEX idx_diagnoses_admission (admission_id),
  INDEX idx_diagnoses_doctor    (doctor_id),
  INDEX idx_diagnoses_icd10     (icd10_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 8. MEDICATIONS (Catalogue)
-- ============================================================
CREATE TABLE IF NOT EXISTS medications (
  id            INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(200)    NOT NULL,
  generic_name  VARCHAR(200),
  category      VARCHAR(100),
  dosage_form   ENUM('Tablet','Capsule','Syrup','Injection','Cream','Inhaler','Drops','Sachet','Other') NOT NULL DEFAULT 'Tablet',
  strength      VARCHAR(50),
  unit_price    DECIMAL(10,2)   NOT NULL DEFAULT 0.00,
  stock_qty     INT UNSIGNED    NOT NULL DEFAULT 0,
  is_active     TINYINT(1)      NOT NULL DEFAULT 1,
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FULLTEXT ft_medications_name (name, generic_name),
  INDEX idx_medications_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 9. PRESCRIPTIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS prescriptions (
  id              INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  admission_id    INT UNSIGNED    NOT NULL,
  patient_id      INT UNSIGNED    NOT NULL,
  doctor_id       INT UNSIGNED    NOT NULL,
  medication_id   INT UNSIGNED    NOT NULL,
  diagnosis_id    INT UNSIGNED,
  dosage          VARCHAR(100)    NOT NULL,
  frequency       VARCHAR(100)    NOT NULL,
  duration        VARCHAR(100)    NOT NULL,
  route           ENUM('Oral','IV','IM','SC','Topical','Inhalation','Other') NOT NULL DEFAULT 'Oral',
  quantity        SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  instructions    TEXT,
  special_notes   TEXT,
  status          ENUM('Pending','Dispensed','Cancelled') NOT NULL DEFAULT 'Pending',
  dispensed_by    INT UNSIGNED,
  dispensed_at    DATETIME,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rx_admission   FOREIGN KEY (admission_id)  REFERENCES admissions(id),
  CONSTRAINT fk_rx_patient     FOREIGN KEY (patient_id)    REFERENCES patients(id),
  CONSTRAINT fk_rx_doctor      FOREIGN KEY (doctor_id)     REFERENCES users(id),
  CONSTRAINT fk_rx_medication  FOREIGN KEY (medication_id) REFERENCES medications(id),
  CONSTRAINT fk_rx_diagnosis   FOREIGN KEY (diagnosis_id)  REFERENCES diagnoses(id),
  CONSTRAINT fk_rx_pharmacist  FOREIGN KEY (dispensed_by)  REFERENCES users(id),
  INDEX idx_rx_admission (admission_id),
  INDEX idx_rx_status    (status),
  INDEX idx_rx_doctor    (doctor_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 10. NURSING NOTES
-- ============================================================
CREATE TABLE IF NOT EXISTS nursing_notes (
  id            INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  admission_id  INT UNSIGNED    NOT NULL,
  patient_id    INT UNSIGNED    NOT NULL,
  nurse_id      INT UNSIGNED    NOT NULL,
  note_type     ENUM('General','Shift Handover','Medication Admin','Wound Care','Observation','Other') NOT NULL DEFAULT 'General',
  content       TEXT            NOT NULL,
  recorded_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_nursing_admission FOREIGN KEY (admission_id) REFERENCES admissions(id),
  CONSTRAINT fk_nursing_patient   FOREIGN KEY (patient_id)   REFERENCES patients(id),
  CONSTRAINT fk_nursing_nurse     FOREIGN KEY (nurse_id)     REFERENCES users(id),
  INDEX idx_nursing_admission (admission_id),
  INDEX idx_nursing_recorded  (recorded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 11. BILLING
-- ============================================================
CREATE TABLE IF NOT EXISTS billing (
  id                  INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  invoice_number      VARCHAR(30)     NOT NULL UNIQUE,
  admission_id        INT UNSIGNED    NOT NULL,
  patient_id          INT UNSIGNED    NOT NULL,
  location_id         INT UNSIGNED    NOT NULL,
  generated_by        INT UNSIGNED    NOT NULL,
  subtotal            DECIMAL(12,2)   NOT NULL DEFAULT 0.00,
  discount_amount     DECIMAL(12,2)   NOT NULL DEFAULT 0.00,
  tax_amount          DECIMAL(12,2)   NOT NULL DEFAULT 0.00,
  total_amount        DECIMAL(12,2)   NOT NULL DEFAULT 0.00,
  amount_paid         DECIMAL(12,2)   NOT NULL DEFAULT 0.00,
  balance             DECIMAL(12,2) GENERATED ALWAYS AS (total_amount - amount_paid) STORED,
  payment_status      ENUM('Unpaid','Partial','Paid','Waived') NOT NULL DEFAULT 'Unpaid',
  payment_method      ENUM('Cash','Card','Transfer','Insurance','Mobile Money','Waiver'),
  payment_date        DATETIME,
  insurance_claim_no  VARCHAR(100),
  notes               TEXT,
  created_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_billing_admission FOREIGN KEY (admission_id) REFERENCES admissions(id),
  CONSTRAINT fk_billing_patient   FOREIGN KEY (patient_id)   REFERENCES patients(id),
  CONSTRAINT fk_billing_location  FOREIGN KEY (location_id)  REFERENCES locations(id),
  CONSTRAINT fk_billing_generated FOREIGN KEY (generated_by) REFERENCES users(id),
  INDEX idx_billing_admission      (admission_id),
  INDEX idx_billing_payment_status (payment_status),
  INDEX idx_billing_patient        (patient_id),
  INDEX idx_billing_created        (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 12. AUDIT LOGS
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED,
  location_id INT UNSIGNED,
  action      VARCHAR(100)    NOT NULL,
  resource    VARCHAR(100)    NOT NULL,
  resource_id VARCHAR(50),
  old_value   JSON,
  new_value   JSON,
  ip_address  VARCHAR(45),
  user_agent  VARCHAR(512),
  status      ENUM('SUCCESS','FAILURE') NOT NULL DEFAULT 'SUCCESS',
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_user     (user_id),
  INDEX idx_audit_action   (action),
  INDEX idx_audit_resource (resource, resource_id),
  INDEX idx_audit_created  (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 13. LAB ORDERS
-- ============================================================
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

-- ============================================================
-- 14. LAB RESULTS
-- ============================================================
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

-- ============================================================
-- 15. APPOINTMENTS
-- ============================================================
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

-- ============================================================
-- 16. WARDS
-- ============================================================
CREATE TABLE IF NOT EXISTS wards (
  id          INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  location_id INT UNSIGNED    NOT NULL,
  name        VARCHAR(100)    NOT NULL,
  code        VARCHAR(20)     NOT NULL,
  type        ENUM('General','ICU','Maternity','Paediatrics','Surgery','Emergency','Private','Other') NOT NULL DEFAULT 'General',
  total_beds  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_active   TINYINT(1)      NOT NULL DEFAULT 1,
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ward_location FOREIGN KEY (location_id) REFERENCES locations(id),
  UNIQUE KEY uq_ward_code (location_id, code),
  INDEX idx_ward_location (location_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 17. BEDS
-- ============================================================
CREATE TABLE IF NOT EXISTS beds (
  id                   INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  ward_id              INT UNSIGNED    NOT NULL,
  location_id          INT UNSIGNED    NOT NULL,
  bed_number           VARCHAR(20)     NOT NULL,
  status               ENUM('Available','Occupied','Maintenance','Reserved') NOT NULL DEFAULT 'Available',
  current_admission_id INT UNSIGNED    NULL,
  notes                VARCHAR(255)    NULL,
  created_at           DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_bed_ward      FOREIGN KEY (ward_id)              REFERENCES wards(id)      ON DELETE CASCADE,
  CONSTRAINT fk_bed_location  FOREIGN KEY (location_id)          REFERENCES locations(id),
  CONSTRAINT fk_bed_admission FOREIGN KEY (current_admission_id) REFERENCES admissions(id) ON DELETE SET NULL,
  UNIQUE KEY uq_bed (ward_id, bed_number),
  INDEX idx_bed_ward     (ward_id),
  INDEX idx_bed_status   (status),
  INDEX idx_bed_location (location_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 18. INVENTORY ITEMS
-- ============================================================
CREATE TABLE IF NOT EXISTS inventory_items (
  id            INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  location_id   INT UNSIGNED    NOT NULL,
  name          VARCHAR(200)    NOT NULL,
  category      VARCHAR(100)    NOT NULL DEFAULT 'General',
  unit          VARCHAR(50)     NOT NULL DEFAULT 'units',
  current_stock DECIMAL(10,2)   NOT NULL DEFAULT 0,
  min_stock     DECIMAL(10,2)   NOT NULL DEFAULT 0,
  unit_cost     DECIMAL(10,2)   NOT NULL DEFAULT 0,
  supplier      VARCHAR(200)    NULL,
  is_active     TINYINT(1)      NOT NULL DEFAULT 1,
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_inv_location FOREIGN KEY (location_id) REFERENCES locations(id),
  INDEX idx_inv_location  (location_id),
  INDEX idx_inv_category  (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 19. INVENTORY TRANSACTIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS inventory_transactions (
  id               INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  item_id          INT UNSIGNED    NOT NULL,
  location_id      INT UNSIGNED    NOT NULL,
  transaction_type ENUM('Received','Dispensed','Adjusted','Expired','Returned') NOT NULL,
  quantity         DECIMAL(10,2)   NOT NULL,
  stock_before     DECIMAL(10,2)   NOT NULL,
  stock_after      DECIMAL(10,2)   NOT NULL,
  reference        VARCHAR(200)    NULL,
  notes            TEXT            NULL,
  performed_by     INT UNSIGNED    NOT NULL,
  created_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_invt_item     FOREIGN KEY (item_id)      REFERENCES inventory_items(id),
  CONSTRAINT fk_invt_location FOREIGN KEY (location_id)  REFERENCES locations(id),
  CONSTRAINT fk_invt_user     FOREIGN KEY (performed_by) REFERENCES users(id),
  INDEX idx_invt_item     (item_id),
  INDEX idx_invt_location (location_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 20. REFERRALS
-- ============================================================
CREATE TABLE IF NOT EXISTS referrals (
  id               INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  patient_id       INT UNSIGNED    NOT NULL,
  admission_id     INT UNSIGNED    NULL,
  location_id      INT UNSIGNED    NOT NULL,
  referral_type    ENUM('Internal','External') NOT NULL DEFAULT 'Internal',
  from_doctor_id   INT UNSIGNED    NOT NULL,
  to_doctor_id     INT UNSIGNED    NULL,
  to_location_id   INT UNSIGNED    NULL,
  to_facility_name VARCHAR(200)    NULL,
  specialty        VARCHAR(100)    NULL,
  reason           TEXT            NOT NULL,
  urgency          ENUM('Routine','Urgent','Emergency') NOT NULL DEFAULT 'Routine',
  clinical_summary TEXT            NULL,
  status           ENUM('Pending','Accepted','Rejected','Completed','Cancelled') NOT NULL DEFAULT 'Pending',
  response_notes   TEXT            NULL,
  created_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ref_patient     FOREIGN KEY (patient_id)     REFERENCES patients(id),
  CONSTRAINT fk_ref_admission   FOREIGN KEY (admission_id)   REFERENCES admissions(id) ON DELETE SET NULL,
  CONSTRAINT fk_ref_from_doctor FOREIGN KEY (from_doctor_id) REFERENCES users(id),
  CONSTRAINT fk_ref_to_doctor   FOREIGN KEY (to_doctor_id)   REFERENCES users(id),
  CONSTRAINT fk_ref_to_location FOREIGN KEY (to_location_id) REFERENCES locations(id),
  CONSTRAINT fk_ref_location    FOREIGN KEY (location_id)    REFERENCES locations(id),
  INDEX idx_ref_patient  (patient_id),
  INDEX idx_ref_status   (status),
  INDEX idx_ref_location (location_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 21. NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id             INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
  user_id        INT UNSIGNED    NOT NULL,
  type           VARCHAR(60)     NOT NULL,
  title          VARCHAR(200)    NOT NULL,
  message        TEXT            NOT NULL,
  reference_type VARCHAR(60)     NULL,
  reference_id   INT UNSIGNED    NULL,
  is_read        TINYINT(1)      NOT NULL DEFAULT 0,
  created_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user_read (user_id, is_read),
  INDEX idx_notif_created   (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
