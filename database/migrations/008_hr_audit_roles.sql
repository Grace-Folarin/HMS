-- Migration 008: HR & Audit roles, entitlement flags, billing waived status
-- Run AFTER migration 007

-- 1. Add 'Audit' and 'HR' to the users role ENUM
ALTER TABLE users
  MODIFY COLUMN role ENUM(
    'SuperAdmin','LocationAdmin','Receptionist','Nurse','Doctor',
    'LabTechnician','Pharmacist','Patient','Audit','HR'
  ) NOT NULL;

-- 2. Add HMO and salary entitlement flags to users
--    (skip if columns already exist — added manually or by a prior partial run)
ALTER TABLE users
  ADD COLUMN hmo_entitled     TINYINT(1) NOT NULL DEFAULT 0 AFTER role;

ALTER TABLE users
  ADD COLUMN salary_deduction TINYINT(1) NOT NULL DEFAULT 0 AFTER hmo_entitled;

-- 3. Add 'Waived' status to inpatient billing table
ALTER TABLE billing
  MODIFY COLUMN payment_status
    ENUM('Unpaid','Partial','Paid','Waived') NOT NULL DEFAULT 'Unpaid';
