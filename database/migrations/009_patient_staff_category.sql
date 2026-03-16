-- Migration 009: Patient staff category + HR appointment approval flow
-- Adds staff_category to patients and extends appointment status for HR gating

-- 1. Add staff category to patients (nullable — external/walk-in patients have no category)
--    (skip if column already exists — added manually or by a prior partial run)
ALTER TABLE patients
  ADD COLUMN staff_category ENUM(
    'Casual Staff',
    'Permanent Staff',
    'Officer',
    'Supervisor',
    'Manager',
    'Senior Manager',
    'Executive Director',
    'Director',
    'Group Head'
  ) NULL DEFAULT NULL AFTER mrn;

-- 2. Extend appointments status ENUM to include HR approval state
ALTER TABLE appointments
  MODIFY COLUMN status ENUM(
    'Pending HR Approval',
    'Pending',
    'Scheduled',
    'Confirmed',
    'In Progress',
    'Completed',
    'Cancelled',
    'No Show',
    'Rescheduled'
  ) NOT NULL DEFAULT 'Scheduled';
