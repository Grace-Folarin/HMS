-- ============================================================
-- Phase 4 Tables: Wards, Beds, Inventory, Referrals, Notifications
-- ============================================================

-- 16. WARDS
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

-- 17. BEDS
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

-- 18. INVENTORY ITEMS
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
  INDEX idx_inv_category  (category),
  INDEX idx_inv_low_stock (current_stock, min_stock)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. INVENTORY TRANSACTIONS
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
  INDEX idx_invt_location (location_id),
  INDEX idx_invt_type     (transaction_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. REFERRALS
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
  INDEX idx_ref_location (location_id),
  INDEX idx_ref_from_doc (from_doctor_id),
  INDEX idx_ref_to_doc   (to_doctor_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. NOTIFICATIONS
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
