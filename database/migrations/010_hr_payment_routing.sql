-- Migration 010: HMO and Salary Deduction payment routing through HR
-- Adds 'Pending HMO' and 'Pending Salary Deduction' statuses to both billing tables,
-- and adds 'HMO' and 'Salary Deduction' as valid payment_method options.

-- 1. Extend appointment_bills payment_status ENUM
ALTER TABLE appointment_bills
  MODIFY COLUMN payment_status
    ENUM('Pending','Paid','Waived','Partial','Pending HMO','Pending Salary Deduction')
    NOT NULL DEFAULT 'Pending';

-- 2. Extend inpatient billing payment_status ENUM
ALTER TABLE billing
  MODIFY COLUMN payment_status
    ENUM('Unpaid','Partial','Paid','Waived','Pending HMO','Pending Salary Deduction')
    NOT NULL DEFAULT 'Unpaid';

-- 3. Extend appointment_bills payment_method ENUM to include HMO and Salary Deduction
ALTER TABLE appointment_bills
  MODIFY COLUMN payment_method
    ENUM('Cash','Card','Transfer','Insurance','Mobile Money','Waiver','HMO','Salary Deduction') NULL;

-- 4. Extend billing payment_method ENUM to include HMO and Salary Deduction
ALTER TABLE billing
  MODIFY COLUMN payment_method
    ENUM('Cash','Card','Transfer','Insurance','Mobile Money','Waiver','HMO','Salary Deduction');
