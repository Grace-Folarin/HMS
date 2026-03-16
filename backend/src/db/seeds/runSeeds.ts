import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const pool = mysql.createPool({
  host:             process.env.DB_HOST     || 'localhost',
  port:             parseInt(process.env.DB_PORT || '3306', 10),
  user:             process.env.DB_USER     || 'root',
  password:         process.env.DB_PASSWORD || '',
  database:         process.env.DB_NAME     || 'hms_db',
  waitForConnections: true,
});

async function seed() {
  const conn = await pool.getConnection();
  try {
    console.log('🌱 Starting seed...');
    await conn.beginTransaction();

    // ── Disable FK checks for clean truncate ──────────────────────────────────
    await conn.execute('SET FOREIGN_KEY_CHECKS = 0');
    const tables = [
      'audit_logs',
      'appointment_bills',
      'lab_results',
      'lab_orders',
      'billing',
      'nursing_notes',
      'prescriptions',
      'diagnoses',
      'vital_signs',
      'admissions',
      'insurance_info',
      'case_consultations',
      'case_notes',
      'cases',
      'appointments',
      'patients',
      'users',
      'medications',
      'locations',
    ];
    for (const t of tables) await conn.execute(`TRUNCATE TABLE ${t}`);
    await conn.execute('SET FOREIGN_KEY_CHECKS = 1');

    // ── LOCATIONS ─────────────────────────────────────────────────────────────
    await conn.execute(
      `INSERT INTO locations (id, name, code, address, city, state, country, phone, email, is_active)
       VALUES
         (1, 'General Hospital Lagos',   'GHL-001', '14 Broad Street, Lagos Island',         'Lagos', 'Lagos', 'Nigeria', '+234-01-234-5678', 'info@ghlagos.ng',  1),
         (2, 'Victoria Island Clinic',   'VIC-001', '23 Adeola Odeku Street, Victoria Island','Lagos', 'Lagos', 'Nigeria', '+234-01-345-6789', 'info@viclinic.ng', 1)`,
    );
    console.log('✓ Locations seeded (2 locations)');

    // ── USERS ─────────────────────────────────────────────────────────────────
    // IDs are auto-incremented in insertion order.
    // Loc 1 Staff: 1-9 | Loc 2 Staff: 10-13 | Loc 1 Patients: 14-15
    // Loc 2 Patients: 16-18 | Loc 2 Extra Staff: 19-20 | Org-wide: 21 (Audit), 22 (HR)
    const pw = await bcrypt.hash('Password@123', 12);
    type UserRow = [number, string | null, string, string, string, string, string];
    const users: UserRow[] = [
      // ─── Location 1 ───
      [1, 'EMP-0001', 'Super',        'Admin',    'superadmin@hms.demo',     '+234-801-000-0001', 'SuperAdmin'],     // 1
      [1, 'EMP-0002', 'Location',     'Admin',    'locationadmin@hms.demo',  '+234-801-000-0002', 'LocationAdmin'],  // 2
      [1, 'EMP-0003', 'Grace',        'Okonkwo',  'receptionist@hms.demo',   '+234-801-000-0003', 'Receptionist'],   // 3
      [1, 'EMP-0004', 'Amaka',        'Eze',      'nurse@hms.demo',          '+234-801-000-0004', 'Nurse'],          // 4
      [1, 'EMP-0005', 'Emeka',        'Nwosu',    'doctor@hms.demo',         '+234-801-000-0005', 'Doctor'],         // 5
      [1, 'EMP-0006', 'Femi',         'Adeyemi',  'labtech@hms.demo',        '+234-801-000-0006', 'LabTechnician'],  // 6
      [1, 'EMP-0007', 'Kemi',         'Balogun',  'pharmacist@hms.demo',     '+234-801-000-0007', 'Pharmacist'],     // 7
      [1,  null,      'John',         'Doe',      'patient@hms.demo',        '+234-801-000-0008', 'Patient'],        // 8
      [1, 'EMP-0009', 'Chukwuemeka', 'Obi',      'doctor2@hms.demo',        '+234-801-000-0009', 'Doctor'],         // 9
      // ─── Location 2 ───
      [2, 'EMP-0010', 'Cynthia',      'Osei',     'locationadmin2@hms.demo', '+234-801-000-0010', 'LocationAdmin'],  // 10
      [2, 'EMP-0011', 'Tunde',        'Bakare',   'receptionist2@hms.demo',  '+234-801-000-0011', 'Receptionist'],   // 11
      [2, 'EMP-0012', 'Aisha',        'Bello',    'doctor3@hms.demo',        '+234-801-000-0012', 'Doctor'],         // 12
      [2, 'EMP-0013', 'Ngozi',        'Adeyemi',  'nurse2@hms.demo',         '+234-801-000-0013', 'Nurse'],          // 13
      // ─── Location 1 patient accounts ───
      [1,  null,      'Ada',          'Okafor',   'patient2@hms.demo',       '+234-801-000-0014', 'Patient'],        // 14
      [1,  null,      'Musa',         'Adamu',    'patient3@hms.demo',       '+234-801-000-0015', 'Patient'],        // 15
      // ─── Location 2 patient accounts ───
      [2,  null,      'Blessing',     'Odekunle', 'patient4@hms.demo',       '+234-801-000-0016', 'Patient'],        // 16
      [2,  null,      'Taiwo',        'Ogunyemi', 'patient5@hms.demo',       '+234-801-000-0017', 'Patient'],        // 17
      [2,  null,      'Ola',          'Adeyemi',  'patient6@hms.demo',       '+234-801-000-0018', 'Patient'],        // 18
      // ─── Location 2 additional clinical staff ───
      [2, 'EMP-0019', 'Emeka',        'Olu',      'labtech2@hms.demo',       '+234-801-000-0019', 'LabTechnician'],  // 19
      [2, 'EMP-0020', 'Sola',         'Fashola',  'pharmacist2@hms.demo',    '+234-801-000-0020', 'Pharmacist'],     // 20
      // ─── Org-wide roles (see all locations within their scope) ───
      [1, 'EMP-0021', 'Tolu',         'Adeleke',  'audit@hms.demo',          '+234-801-000-0021', 'Audit'],          // 21
      [1, 'EMP-0022', 'Ngozi',        'Ike',      'hr@hms.demo',             '+234-801-000-0022', 'HR'],             // 22
    ];
    for (const [locId, empId, fn, ln, email, phone, role] of users) {
      await conn.execute(
        `INSERT INTO users (location_id, employee_id, first_name, last_name, email, phone, password_hash, role)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [locId, empId, fn, ln, email, phone, pw, role],
      );
    }
    console.log('✓ Users seeded (22 users)');

    // Mark entitled staff — Nurse Amaka (4): HMO, Pharmacist Kemi (7): Salary Deduction
    await conn.execute(`UPDATE users SET hmo_entitled = 1 WHERE id = 4`);
    await conn.execute(`UPDATE users SET salary_deduction = 1 WHERE id = 7`);
    console.log('✓ Staff entitlements set (Amaka Eze — HMO, Kemi Balogun — Salary Deduction)');

    // ── MEDICATIONS ───────────────────────────────────────────────────────────
    const medications = [
      ['Paracetamol',   'Acetaminophen',         'Analgesic/Antipyretic',   'Tablet',    '500mg',       50,   500],
      ['Amoxicillin',   'Amoxicillin',           'Antibiotic',              'Capsule',   '500mg',      120,   300],
      ['Metronidazole', 'Metronidazole',          'Antiprotozoal',           'Tablet',    '400mg',       80,   400],
      ['Ibuprofen',     'Ibuprofen',             'NSAID',                   'Tablet',    '400mg',       70,   350],
      ['Omeprazole',    'Omeprazole',            'Proton Pump Inhibitor',   'Capsule',   '20mg',       150,   200],
      ['Normal Saline', 'Sodium Chloride 0.9%', 'IV Fluid',                'Injection', '1L',         800,   100],
      ['Chloroquine',   'Chloroquine Phosphate', 'Antimalarial',            'Tablet',    '250mg',       60,   500],
      ['Salbutamol',    'Albuterol',             'Bronchodilator',          'Inhaler',   '100mcg',    2500,    50],
      ['Gentamicin',    'Gentamicin Sulfate',    'Antibiotic',              'Injection', '80mg/2ml',  450,     6],  // low stock
      ['ORS Sachet',    'Oral Rehydration Salts','Electrolyte Replacement', 'Sachet',    '20g',        30,  1000],
      ['Amlodipine',    'Amlodipine Besylate',   'Calcium Channel Blocker', 'Tablet',    '5mg',        400,   200],
      ['Lisinopril',    'Lisinopril',            'ACE Inhibitor',           'Tablet',    '10mg',       350,   150],
    ];
    for (const [name, generic, category, form, strength, price, stock] of medications) {
      await conn.execute(
        `INSERT INTO medications (name, generic_name, category, dosage_form, strength, unit_price, stock_qty)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [name, generic, category, form, strength, price, stock],
      );
    }
    console.log('✓ Medications seeded (12 items)');

    // ── PATIENTS ──────────────────────────────────────────────────────────────
    // staff_category determines HR approval gating for appointments:
    //   Requires HR Approval  → Casual Staff, Permanent Staff, Officer, Supervisor
    //   Direct to Doctor      → Manager, Senior Manager, Executive Director, Director, Group Head
    //   null                  → external / walk-in patients (no gating)
    type PatientRow = [number, number | null, string, string, string, string, string, string, string, string, string | null];
    const patients: PatientRow[] = [
      // ─── Location 1 ───
      [1,  8,   'MRN-0001', 'John',     'Doe',      '1990-05-15', 'Male',   'O+',  'AA', '+234-802-111-0001', null],              // external
      [1,  null,'MRN-0002', 'Fatima',   'Abubakar', '1985-03-14', 'Female', 'B+',  'AS', '+234-802-111-0002', null],              // external
      [1,  null,'MRN-0003', 'Chidi',    'Okafor',   '1972-09-22', 'Male',   'O+',  'AA', '+234-802-111-0003', null],              // external
      [1,  null,'MRN-0004', 'Ngozi',    'Adaeze',   '1995-06-01', 'Female', 'A-',  'AS', '+234-802-111-0004', 'Casual Staff'],    // ← HR approval required
      [1,  null,'MRN-0005', 'Ibrahim',  'Musa',     '1960-12-10', 'Male',   'AB+', 'AA', '+234-802-111-0005', 'Officer'],         // ← HR approval required
      [1,  14,  'MRN-0006', 'Ada',      'Okafor',   '1992-08-20', 'Female', 'A+',  'AS', '+234-802-111-0006', 'Manager'],         // direct to doctor
      [1,  15,  'MRN-0007', 'Musa',     'Adamu',    '1978-03-05', 'Male',   'B-',  'AA', '+234-802-111-0007', 'Senior Manager'],  // direct to doctor
      [1,  null,'MRN-0008', 'Chidinma', 'Eze',      '2000-11-30', 'Female', 'O-',  'SS', '+234-802-111-0008', 'Supervisor'],      // ← HR approval required
      // ─── Location 2 ───
      [2,  16,  'MRN-0009', 'Blessing', 'Odekunle', '1988-07-14', 'Female', 'B+',  'AS', '+234-802-111-0009', null],              // external
      [2,  17,  'MRN-0010', 'Taiwo',    'Ogunyemi', '1975-04-22', 'Male',   'O+',  'AA', '+234-802-111-0010', 'Permanent Staff'], // ← HR approval required
      [2,  18,  'MRN-0011', 'Ola',      'Adeyemi',  '1993-01-18', 'Male',   'A+',  'AS', '+234-802-111-0011', 'Executive Director'], // direct to doctor
      // ─── Entitled staff as patients (for HR waiver demo) ───
      [1,   4,  'MRN-0012', 'Amaka',    'Eze',      '1988-06-15', 'Female', 'O+',  'AA', '+234-802-111-0012', null],              // Nurse — HMO entitled
      [1,   7,  'MRN-0013', 'Kemi',     'Balogun',  '1991-02-20', 'Female', 'A+',  'AS', '+234-802-111-0013', null],              // Pharmacist — Salary Deduction
    ];
    for (const [locId, userId, mrn, fn, ln, dob, gender, bg, gt, phone, staffCat] of patients) {
      await conn.execute(
        `INSERT INTO patients (location_id, user_id, mrn, first_name, last_name, date_of_birth,
                               gender, blood_group, genotype, phone, registered_by, staff_category)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 3, ?)`,
        [locId, userId, mrn, fn, ln, dob, gender, bg, gt, phone, staffCat],
      );
    }
    console.log('✓ Patients seeded (13 patients — 4 require HR approval, 3 direct to doctor, 6 external/null)');

    // Insurance for Fatima (patient 2)
    await conn.execute(
      `INSERT INTO insurance_info (patient_id, provider_name, policy_number, coverage_type, expiry_date)
       VALUES (2, 'NHIS Federal', 'NHIS-FAT-20240001', 'NHIS', '2025-12-31')`,
    );

    // ── ADMISSIONS ────────────────────────────────────────────────────────────
    // adm 1 — Fatima (patient 2), loc 1
    await conn.execute(
      `INSERT INTO admissions
         (patient_id, location_id, admission_number, admitted_by, attending_doctor_id,
          ward, bed_number, chief_complaint, triage_level, triage_notes, triaged_by, triaged_at, status, admitted_at)
       VALUES (2, 1, 'ADM-0001', 3, 5, 'Ward A', 'Bed 3',
               'High fever (39.8°C), headache, and body aches for 3 days',
               'Urgent', 'Patient appears ill — antipyretics needed', 4, NOW(), 'Admitted', NOW())`,
    );
    // adm 2 — Chidi (patient 3), loc 1
    await conn.execute(
      `INSERT INTO admissions
         (patient_id, location_id, admission_number, admitted_by, attending_doctor_id,
          ward, bed_number, chief_complaint, triage_level, triage_notes, triaged_by, triaged_at, status, admitted_at)
       VALUES (3, 1, 'ADM-0002', 3, 5, 'Ward B', 'Bed 1',
               'Severe chest pain radiating to left arm, shortness of breath',
               'Critical', 'Possible cardiac event — ECG STAT', 4, NOW(), 'Admitted', DATE_SUB(NOW(), INTERVAL 2 HOUR))`,
    );
    // adm 3 — Ngozi (patient 4), loc 1
    await conn.execute(
      `INSERT INTO admissions
         (patient_id, location_id, admission_number, admitted_by,
          ward, bed_number, chief_complaint, triage_level, status, admitted_at)
       VALUES (4, 1, 'ADM-0003', 3, 'Ward C', 'Bed 7',
               'Persistent cough and mild difficulty breathing for 1 week',
               'Less Urgent', 'Admitted', DATE_SUB(NOW(), INTERVAL 4 HOUR))`,
    );
    // adm 4 — Blessing (patient 9), loc 2
    await conn.execute(
      `INSERT INTO admissions
         (patient_id, location_id, admission_number, admitted_by, attending_doctor_id,
          ward, bed_number, chief_complaint, triage_level, status, admitted_at)
       VALUES (9, 2, 'ADM-0004', 11, 12, 'Ward A', 'Bed 2',
               'Uncontrolled hypertension, dizziness and blurred vision',
               'Urgent', 'Admitted', DATE_SUB(NOW(), INTERVAL 1 HOUR))`,
    );
    console.log('✓ Admissions seeded (4 active admissions)');

    // ── VITAL SIGNS ───────────────────────────────────────────────────────────
    await conn.execute(
      `INSERT INTO vital_signs
         (admission_id, patient_id, recorded_by, temperature_c, pulse_bpm,
          bp_systolic, bp_diastolic, spo2_percent, pain_score, recorded_at)
       VALUES
         (1, 2, 4, 39.8, 110, 130,  85, 97.0, 6, DATE_SUB(NOW(), INTERVAL 4 HOUR)),
         (1, 2, 4, 38.5,  98, 125,  82, 98.0, 4, NOW()),
         (2, 3, 4, 37.2, 120, 160, 100, 94.0, 9, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
         (2, 3, 4, 37.0, 105, 155,  95, 95.5, 7, NOW()),
         (3, 4, 4, 37.5,  88, 115,  75, 96.0, 3, DATE_SUB(NOW(), INTERVAL 3 HOUR)),
         (4, 9, 13, 36.8, 92, 185, 115, 98.0, 5, DATE_SUB(NOW(), INTERVAL 1 HOUR))`,
    );
    console.log('✓ Vital signs seeded');

    // ── DIAGNOSES ─────────────────────────────────────────────────────────────
    await conn.execute(
      `INSERT INTO diagnoses
         (admission_id, patient_id, doctor_id, icd10_code, diagnosis_name, type,
          consultation_notes, plan, is_confirmed, confirmed_at)
       VALUES
         (1, 2, 5, 'B54',   'Malaria, unspecified', 'Primary',
          'High-grade fever 3 days, rigors, malaise.',
          'Antimalarial therapy. IV fluids. Monitor temp 4-hourly.', 1, NOW()),
         (2, 3, 5, 'I21.9', 'Acute myocardial infarction, unspecified', 'Primary',
          'Severe chest pain radiating to left arm. ST elevation on ECG.',
          'Aspirin 300mg stat. GTN SL. Cardiology consult urgent.', 1, NOW()),
         (3, 4, 5, 'J06.9', 'Acute upper respiratory infection, unspecified', 'Primary',
          'Persistent cough, mild dyspnoea. No wheeze.',
          'Antibiotics, linctus, steam inhalation. Review CXR.', 0, NULL),
         (4, 9, 12, 'I10',  'Essential (primary) hypertension', 'Primary',
          'BP 185/115 on admission. Non-compliant with amlodipine 5mg.',
          'IV labetalol. BP monitoring hourly. Review antihypertensive regimen.', 1, NOW())`,
    );
    console.log('✓ Diagnoses seeded');

    // ── PRESCRIPTIONS ─────────────────────────────────────────────────────────
    // Admission-linked
    await conn.execute(
      `INSERT INTO prescriptions
         (admission_id, patient_id, doctor_id, medication_id, diagnosis_id,
          dosage, frequency, duration, route, quantity, status)
       VALUES
         (1, 2, 5, 7, 1, '500mg loading then 250mg', '12 hourly × 3 days', '3 days', 'Oral', 5,  'Pending'),
         (1, 2, 5, 1, 1, '500mg',                    '8 hourly',           '5 days', 'Oral', 15, 'Pending'),
         (2, 3, 5, 6, 2, '500ml',                    'Once stat',          '1 day',  'IV',   2,  'Dispensed'),
         (3, 4, 5, 2, 3, '500mg',                    '8 hourly',           '7 days', 'Oral', 21, 'Pending'),
         (4, 9, 12, 11, 4,'10mg',                    'Once daily',         '30 days','Oral', 30, 'Pending'),
         (4, 9, 12, 1,  4,'1g',                      '8 hourly',           '3 days', 'Oral',  9, 'Pending')`,
    );
    await conn.execute(`UPDATE prescriptions SET dispensed_by = 7, dispensed_at = NOW() WHERE id = 3`);
    console.log('✓ Prescriptions seeded (6 admission-linked — appointment-linked added after appointments)');

    // ── NURSING NOTES ─────────────────────────────────────────────────────────
    await conn.execute(
      `INSERT INTO nursing_notes (admission_id, patient_id, nurse_id, note_type, content)
       VALUES
         (1, 2, 4,  'General',     'Patient febrile. Antipyretic given. Tolerating oral fluids.'),
         (2, 3, 4,  'Observation', 'Continuous cardiac monitoring. ECG forwarded to doctor.'),
         (4, 9, 13, 'General',     'BP every 30 min. IV line secured. Patient anxious but cooperative.')`,
    );
    console.log('✓ Nursing notes seeded');

    // ── BILLING (admission invoices) ──────────────────────────────────────────
    await conn.execute(
      `INSERT INTO billing
         (invoice_number, admission_id, patient_id, location_id, generated_by,
          subtotal, discount_amount, tax_amount, total_amount, payment_status, notes)
       VALUES
         ('INV-0001', 1, 2, 1, 3, 25000.00, 0.00, 0.00, 25000.00, 'Unpaid',
          'Consultation fee + Malaria treatment package'),
         ('INV-0002', 4, 9, 2, 11, 35000.00, 0.00, 0.00, 35000.00, 'Unpaid',
          'Hypertension management + IV medication')`,
    );
    console.log('✓ Admission billing seeded (2 unpaid invoices)');

    // ── CASES ─────────────────────────────────────────────────────────────────
    await conn.execute(
      `INSERT INTO cases
         (case_number, patient_id, location_id, primary_doctor_id, opened_by,
          title, case_type, priority, status, initial_symptoms, preliminary_assessment, created_at)
       VALUES
         ('CASE-260301-1001', 1, 1, 5, 5,
          'Annual Checkup & Hypertension Monitoring', 'Chronic Management', 'Routine', 'Active',
          'Routine annual review. Known mild hypertension on lifestyle modifications.',
          'BP 140/90. Advise dietary changes and exercise.',
          DATE_SUB(NOW(), INTERVAL 30 DAY)),
         ('CASE-260301-1002', 2, 1, 5, 5,
          'Recurrent Malaria Management', 'Differential Diagnosis', 'Urgent', 'Active',
          'Third malaria episode in 12 months. Confirmed P. falciparum.',
          'Consider prophylaxis post-treatment. Rule out immunity issues.',
          DATE_SUB(NOW(), INTERVAL 7 DAY)),
         ('CASE-260301-1003', 3, 1, 5, 5,
          'Cardiac Risk Assessment & Follow-up', 'Chronic Management', 'Critical', 'Active',
          'Chest pain episodes, family history of heart disease, smoker.',
          'High cardiac risk. Echo and stress test ordered.',
          DATE_SUB(NOW(), INTERVAL 14 DAY)),
         ('CASE-260301-1004', 6, 1, 9, 9,
          'Hypertension & Diabetes Management', 'Chronic Management', 'Urgent', 'Active',
          'Newly diagnosed T2DM, BP >140/90 for 3 months.',
          'Start metformin. Review antihypertensives. Lifestyle counselling.',
          DATE_SUB(NOW(), INTERVAL 20 DAY)),
         ('CASE-260301-1005', 7, 1, 9, 9,
          'Sickle Cell Disease Follow-up', 'Chronic Management', 'Urgent', 'Active',
          'Known SCD (HbSS), 3-month follow-up. Mild joint pain.',
          'CBC + reticulocytes ordered. Pain protocol reviewed.',
          DATE_SUB(NOW(), INTERVAL 10 DAY)),
         ('CASE-260301-1006', 9, 2, 12, 12,
          'Hypertension Crisis Management', 'Diagnosis Confirmation', 'Critical', 'Active',
          'BP 185/115. Dizziness, blurred vision, headache.',
          'IV antihypertensive started. 24h BP monitoring. Renal function tests.',
          DATE_SUB(NOW(), INTERVAL 1 DAY)),
         ('CASE-260301-1007', 10, 2, 12, 12,
          'Peptic Ulcer Disease', 'Differential Diagnosis', 'Routine', 'Active',
          'Epigastric pain worse on empty stomach. NSAID history.',
          'H. pylori test ordered. Start PPI and dietary advice.',
          DATE_SUB(NOW(), INTERVAL 5 DAY))`,
    );
    console.log('✓ Cases seeded (7 cases across 2 locations)');

    // ── CASE NOTES ────────────────────────────────────────────────────────────
    await conn.execute(
      `INSERT INTO case_notes (case_id, author_id, note_type, content, created_at)
       VALUES
         (1, 5, 'Progress Note',   'BP 138/88. DASH diet advised. Follow-up 1 month.',                           DATE_SUB(NOW(), INTERVAL 25 DAY)),
         (1, 5, 'Progress Note',   'BP 135/85. Patient adhering to dietary changes.',                             DATE_SUB(NOW(), INTERVAL 5 DAY)),
         (2, 5, 'Progress Note',   'Chloroquine started. Temperature trending down.',                             DATE_SUB(NOW(), INTERVAL 6 DAY)),
         (2, 5, 'Test Result',     'Blood film: P. falciparum positive. Parasitaemia 2.3%.',                     DATE_SUB(NOW(), INTERVAL 5 DAY)),
         (3, 5, 'Progress Note',   'ECG: non-specific ST changes. Cardiology consult requested.',                 DATE_SUB(NOW(), INTERVAL 12 DAY)),
         (3, 9, 'Consultation',    'Dr. Obi reviewed. Echo: mild LVH. Continue monitoring.',                     DATE_SUB(NOW(), INTERVAL 8 DAY)),
         (4, 9, 'Progress Note',   'HbA1c 8.2%. Metformin 500mg BD started. Dietary counselling done.',          DATE_SUB(NOW(), INTERVAL 18 DAY)),
         (5, 9, 'Progress Note',   'CBC: Hb 8.5 g/dL. Reticulocytes mildly elevated. Stable.',                  DATE_SUB(NOW(), INTERVAL 8 DAY)),
         (6, 12,'Progress Note',   'BP responding. Now 160/100. Transitioning to oral therapy.',                  DATE_SUB(NOW(), INTERVAL 12 HOUR)),
         (7, 12,'Treatment Update','H. pylori RUT positive. Triple therapy initiated.',                           DATE_SUB(NOW(), INTERVAL 4 DAY))`,
    );
    console.log('✓ Case notes seeded');

    // ── APPOINTMENTS ──────────────────────────────────────────────────────────
    // appt IDs follow insertion order: 1-11
    await conn.execute(
      `INSERT INTO appointments
         (patient_id, doctor_id, location_id, created_by, source,
          appointment_date, appointment_time, duration_minutes, type, reason, status, case_id)
       VALUES
         -- id=1  John Doe, completed 20 days ago
         (1, 5, 1, 3, 'Receptionist',
          DATE_SUB(CURDATE(), INTERVAL 20 DAY), '09:00:00', 30, 'Follow-up',
          'BP check and lifestyle review', 'Completed', 1),
         -- id=2  John Doe, upcoming
         (1, 5, 1, 3, 'Receptionist',
          DATE_ADD(CURDATE(), INTERVAL 7 DAY), '09:30:00', 30, 'Follow-up',
          'Monthly BP monitoring', 'Scheduled', 1),
         -- id=3  Fatima, confirmed upcoming
         (2, 5, 1, 3, 'Receptionist',
          DATE_ADD(CURDATE(), INTERVAL 3 DAY), '10:00:00', 45, 'Follow-up',
          'Post-malaria treatment review and blood film repeat', 'Confirmed', 2),
         -- id=4  Chidi, confirmed upcoming
         (3, 5, 1, 5, 'Doctor',
          DATE_ADD(CURDATE(), INTERVAL 2 DAY), '11:00:00', 60, 'Consultation',
          'Cardiac risk assessment — echocardiogram review', 'Confirmed', 3),
         -- id=5  Ada (patient 6), scheduled
         (6, 9, 1, 9, 'Doctor',
          DATE_ADD(CURDATE(), INTERVAL 5 DAY), '14:00:00', 45, 'Follow-up',
          'HbA1c review and medication adjustment', 'Scheduled', 4),
         -- id=6  Musa (patient 7), scheduled
         (7, 9, 1, 3, 'Receptionist',
          DATE_ADD(CURDATE(), INTERVAL 10 DAY), '08:30:00', 30, 'Follow-up',
          'Routine 3-month SCD review', 'Scheduled', 5),
         -- id=7  Ngozi (patient 4, Casual Staff) — gated by HR; doctor cannot see this
         (4, 5, 1, 3, 'Receptionist',
          DATE_ADD(CURDATE(), INTERVAL 1 DAY), '11:30:00', 30, 'Consultation',
          'Respiratory review — CXR discussion', 'Pending HR Approval', NULL),
         -- id=8  Ibrahim (patient 5), completed 3 days ago
         (5, 5, 1, 3, 'Walk-in',
          DATE_SUB(CURDATE(), INTERVAL 3 DAY), '08:00:00', 20, 'Consultation',
          'General malaise and joint pain', 'Completed', NULL),
         -- id=9  Blessing (patient 9, loc 2), scheduled
         (9, 12, 2, 11, 'Receptionist',
          DATE_ADD(CURDATE(), INTERVAL 4 DAY), '10:00:00', 30, 'Follow-up',
          'BP monitoring and medication review post-discharge', 'Scheduled', 6),
         -- id=10 Taiwo (patient 10, loc 2), scheduled
         (10, 12, 2, 11, 'Receptionist',
          DATE_ADD(CURDATE(), INTERVAL 7 DAY), '15:00:00', 30, 'Follow-up',
          'PUD treatment review and H. pylori eradication check', 'Scheduled', 7),
         -- id=11 Chidinma (patient 8, Supervisor) — gated by HR; doctor cannot see this
         (8, 5, 1, 3, 'Patient',
          DATE_ADD(CURDATE(), INTERVAL 14 DAY), '09:00:00', 30, 'Consultation',
          'Pre-marital sickle cell counselling', 'Pending HR Approval', NULL),
         -- id=12 Amaka Eze (patient 12, Nurse — HMO entitled), pending
         (12, 5, 1, 3, 'Receptionist',
          DATE_ADD(CURDATE(), INTERVAL 2 DAY), '08:00:00', 30, 'Consultation',
          'General health check — entitled staff', 'Pending', NULL),
         -- id=13 Kemi Balogun (patient 13, Pharmacist — Salary Deduction), pending
         (13, 9, 1, 3, 'Receptionist',
          DATE_ADD(CURDATE(), INTERVAL 3 DAY), '09:00:00', 30, 'Consultation',
          'Routine staff health review — entitled staff', 'Pending', NULL),

         -- ── HR Approval demo appointments ────────────────────────────────────────
         -- id=14 Ibrahim (patient 5, Officer) — new booking, gated by HR
         (5, 5, 1, 3, 'Receptionist',
          DATE_ADD(CURDATE(), INTERVAL 4 DAY), '08:00:00', 30, 'Consultation',
          'Annual staff health check', 'Pending HR Approval', NULL),

         -- id=15 Taiwo (patient 10, Permanent Staff — loc 2) — new booking, gated by HR
         (10, 12, 2, 11, 'Receptionist',
          DATE_ADD(CURDATE(), INTERVAL 5 DAY), '10:00:00', 30, 'Consultation',
          'Staff health screening', 'Pending HR Approval', NULL),

         -- id=16 Ola (patient 11, Executive Director — loc 2) — goes directly to doctor
         (11, 12, 2, 11, 'Receptionist',
          DATE_ADD(CURDATE(), INTERVAL 6 DAY), '14:00:00', 30, 'Consultation',
          'Executive annual health check', 'Scheduled', NULL)`,
    );
    console.log('✓ Appointments seeded (16 total — 4 Pending HR Approval, 2 entitled-staff bookings, rest active/completed)');

    // Appointment-linked prescriptions — appt 1 (John Doe, completed 20 days ago)
    await conn.execute(
      `INSERT INTO prescriptions
         (appointment_id, patient_id, doctor_id, medication_id,
          dosage, frequency, duration, route, quantity, status)
       VALUES
         (1, 1, 5, 1, '500mg', '8 hourly',  '5 days', 'Oral', 15, 'Dispensed'),
         (1, 1, 5, 4, '400mg', '12 hourly', '3 days', 'Oral',  6, 'Pending')`,
    );
    await conn.execute(
      `UPDATE prescriptions
         SET dispensed_by = 7, dispensed_at = DATE_SUB(NOW(), INTERVAL 19 DAY)
       WHERE id = 7`,
    );
    console.log('✓ Appointment-linked prescriptions seeded (2)');

    // ── LAB ORDERS ────────────────────────────────────────────────────────────
    // Admission-linked (ids 1-5)
    await conn.execute(
      `INSERT INTO lab_orders
         (admission_id, patient_id, location_id, ordered_by,
          test_name, test_code, category, priority, clinical_notes, price, status)
       VALUES
         (1, 2, 1, 5, 'Full Blood Count',     'FBC',     'Haematology',  'Urgent',
          'Suspected malaria — check for anaemia and platelet count', 2500.00, 'Completed'),
         (1, 2, 1, 5, 'Malaria RDT',          'MAL-RDT', 'Microbiology', 'STAT',
          'Confirm malaria diagnosis', 1500.00, 'Completed'),
         (2, 3, 1, 5, 'ECG (12-lead)',         'ECG-12L', 'Cardiology',   'STAT',
          'Suspected acute MI — ST elevation noted on bedside monitor', 3500.00, 'Completed'),
         (2, 3, 1, 5, 'Troponin I',           'TROP-I',  'Biochemistry', 'STAT',
          'Cardiac marker to confirm myocardial injury', 5000.00, 'Completed'),
         (4, 9, 2, 12,'Urea and Electrolytes', 'U&E',    'Biochemistry', 'Urgent',
          'Renal function check for hypertensive patient', 3000.00, 'Pending')`,
    );

    // Appointment-linked (ids 6-7) — appt 1, John Doe
    await conn.execute(
      `INSERT INTO lab_orders
         (appointment_id, patient_id, location_id, ordered_by,
          test_name, test_code, category, priority, clinical_notes, price, status)
       VALUES
         (1, 1, 1, 5, 'Lipid Profile',       'LIPID', 'Biochemistry', 'Routine',
          'Annual cardiovascular risk screening', 3500.00, 'Completed'),
         (1, 1, 1, 5, 'Fasting Blood Glucose','FBG',   'Biochemistry', 'Routine',
          'Diabetes screening for hypertensive patient', 1500.00, 'Completed')`,
    );
    console.log('✓ Lab orders seeded (5 admission-linked + 2 appointment-linked)');

    // ── LAB RESULTS ───────────────────────────────────────────────────────────
    // Columns: lab_order_id, processed_by, result_value, reference_range, unit, interpretation, notes
    await conn.execute(
      `INSERT INTO lab_results
         (lab_order_id, processed_by, result_value, reference_range, unit, interpretation, notes)
       VALUES
         -- FBC for Fatima
         (1, 6,
          '{"WBC":"11.2","RBC":"3.8","Hb":"10.2","Platelets":"95"}',
          'WBC 4-10 | RBC 3.9-5.0 | Hb 12-16 | Plt 150-400',
          'x10^9/L',
          'High',
          'Mild anaemia + thrombocytopenia consistent with malaria'),
         -- Malaria RDT for Fatima
         (2, 6,
          'Positive — P. falciparum antigen detected',
          'Negative',
          '',
          'High',
          'Strong positive band for P. falciparum HRP-2'),
         -- ECG for Chidi
         (3, 6,
          'ST elevation in leads II, III, aVF',
          'Normal sinus rhythm',
          '',
          'Critical',
          'Confirmed inferior STEMI — immediate cardiology referral'),
         -- Troponin for Chidi
         (4, 6,
          '2.4',
          '<0.04',
          'ng/mL',
          'Critical',
          'Markedly elevated — confirms active myocardial injury'),
         -- Lipid Profile for John Doe (appt 1)
         (6, 6,
          '{"Total_Chol":"5.8","LDL":"3.9","HDL":"1.1","TG":"1.8"}',
          'TC <5.2 | LDL <3.4 | HDL >1.0 | TG <1.7',
          'mmol/L',
          'High',
          'Borderline high LDL. Recommend dietary modification and consider statin.'),
         -- FBG for John Doe (appt 1)
         (7, 6,
          '5.4',
          '3.9 – 6.1',
          'mmol/L',
          'Normal',
          'Normal fasting glucose. No diabetes at this time.')`,
    );
    // Mark completed lab orders as 'Completed'
    await conn.execute(`UPDATE lab_orders SET status = 'Completed' WHERE id IN (1, 2, 3, 4, 6, 7)`);
    console.log('✓ Lab results seeded (6 results for completed orders)');

    // ── APPOINTMENT BILLS ─────────────────────────────────────────────────────
    // Bills for appt 1 (John Doe, completed) — consultation + prescriptions + labs
    // Bills for appt 8 (Ibrahim, walk-in completed) — consultation only
    // Bills for appt 3 (Fatima, upcoming confirmed) — consultation pending
    await conn.execute(
      `INSERT INTO appointment_bills
         (bill_number, appointment_id, patient_id, location_id,
          bill_type, reference_id, description,
          unit_amount, quantity, total_amount,
          payment_status, amount_paid, payment_method, payment_date,
          generated_by)
       VALUES
         -- Appt 1: John Doe (completed) ─────────────────────────────────────
         ('APB-0001', 1, 1, 1, 'Consultation', NULL,
          'Consultation Fee — Follow-up',
          5000.00, 1, 5000.00, 'Paid', 5000.00, 'Cash',
          DATE_SUB(NOW(), INTERVAL 20 DAY), 3),

         ('APB-0002', 1, 1, 1, 'Prescription', 7,
          'Paracetamol 500mg × 15 tabs',
          50.00, 15, 750.00, 'Paid', 750.00, 'Cash',
          DATE_SUB(NOW(), INTERVAL 20 DAY), 3),

         ('APB-0003', 1, 1, 1, 'Prescription', 8,
          'Ibuprofen 400mg × 6 tabs',
          70.00, 6, 420.00, 'Pending', 0.00, NULL, NULL, 3),

         ('APB-0004', 1, 1, 1, 'Lab', 6,
          'Lipid Profile',
          3500.00, 1, 3500.00, 'Paid', 3500.00, 'Cash',
          DATE_SUB(NOW(), INTERVAL 20 DAY), 3),

         ('APB-0005', 1, 1, 1, 'Lab', 7,
          'Fasting Blood Glucose',
          1500.00, 1, 1500.00, 'Paid', 1500.00, 'Cash',
          DATE_SUB(NOW(), INTERVAL 20 DAY), 3),

         -- Appt 8: Ibrahim (walk-in, completed) ─────────────────────────────
         ('APB-0006', 8, 5, 1, 'Consultation', NULL,
          'Consultation Fee — Walk-in',
          5000.00, 1, 5000.00, 'Paid', 5000.00, 'Cash',
          DATE_SUB(NOW(), INTERVAL 3 DAY), 3),

         -- Appt 3: Fatima (upcoming confirmed) ──────────────────────────────
         ('APB-0007', 3, 2, 1, 'Consultation', NULL,
          'Consultation Fee — Follow-up (pre-billed)',
          5000.00, 1, 5000.00, 'Pending', 0.00, NULL, NULL, 3),

         -- Appt 12: Amaka Eze (Nurse, HMO entitled) ─────────────────────────
         ('APB-0008', 12, 12, 1, 'Consultation', NULL,
          'Consultation Fee — Entitled Staff (HMO)',
          5000.00, 1, 5000.00, 'Pending', 0.00, NULL, NULL, 3),

         ('APB-0009', 12, 12, 1, 'Prescription', NULL,
          'Paracetamol 500mg × 10 tabs',
          50.00, 10, 500.00, 'Pending', 0.00, NULL, NULL, 3),

         -- Appt 13: Kemi Balogun (Pharmacist, Salary Deduction) ───────────
         ('APB-0010', 13, 13, 1, 'Consultation', NULL,
          'Consultation Fee — Entitled Staff (Salary Deduction)',
          5000.00, 1, 5000.00, 'Pending', 0.00, NULL, NULL, 3)`,
    );
    console.log('✓ Appointment bills seeded (10 bills — incl. 3 pending waiver bills for entitled staff)');

    await conn.commit();
    console.log('\n✅ Seed completed successfully!\n');

    console.log('Demo credentials — all use password: Password@123');
    console.log('─────────────────────────────────────────────────────────────');
    console.log('SUPER ADMIN');
    console.log('  superadmin@hms.demo         → SuperAdmin         (all locations, all modules)');
    console.log('');
    console.log('ORG-WIDE ROLES (all locations, scoped to their function)');
    console.log('  audit@hms.demo              → Audit   — inventory, reports, audit logs, billing (read)');
    console.log('  hr@hms.demo                 → HR      — staff entitlements, waiver approvals, reports');
    console.log('');
    console.log('LOCATION 1 — General Hospital Lagos');
    console.log('  locationadmin@hms.demo      → LocationAdmin');
    console.log('  receptionist@hms.demo       → Receptionist');
    console.log('  nurse@hms.demo              → Nurse      (Amaka Eze — HMO entitled, patient MRN-0012)');
    console.log('  doctor@hms.demo             → Doctor     (Dr. Emeka Nwosu)');
    console.log('  doctor2@hms.demo            → Doctor     (Dr. Chukwuemeka Obi)');
    console.log('  labtech@hms.demo            → LabTechnician');
    console.log('  pharmacist@hms.demo         → Pharmacist (Kemi Balogun — Salary Deduction, patient MRN-0013)');
    console.log('  patient@hms.demo            → Patient    (John Doe — MRN-0001)');
    console.log('  patient2@hms.demo           → Patient    (Ada Okafor — MRN-0006)');
    console.log('  patient3@hms.demo           → Patient    (Musa Adamu — MRN-0007)');
    console.log('');
    console.log('LOCATION 2 — Victoria Island Clinic');
    console.log('  locationadmin2@hms.demo     → LocationAdmin');
    console.log('  receptionist2@hms.demo      → Receptionist');
    console.log('  nurse2@hms.demo             → Nurse');
    console.log('  doctor3@hms.demo            → Doctor  (Dr. Aisha Bello)');
    console.log('  labtech2@hms.demo           → LabTechnician');
    console.log('  pharmacist2@hms.demo        → Pharmacist');
    console.log('  patient4@hms.demo           → Patient (Blessing Odekunle — MRN-0009)');
    console.log('  patient5@hms.demo           → Patient (Taiwo Ogunyemi — MRN-0010)');
    console.log('  patient6@hms.demo           → Patient (Ola Adeyemi — MRN-0011)');
    console.log('');
    console.log('HR APPOINTMENT APPROVAL DEMO DATA');
    console.log('  Login as hr@hms.demo → HR Approvals → "Appointment Approvals" tab:');
    console.log('    PENDING HR APPROVAL (doctor cannot see these):');
    console.log('    • Ngozi Adaeze    (MRN-0004) — Casual Staff    — Appt in 1 day  (Loc 1)');
    console.log('    • Chidinma Eze    (MRN-0008) — Supervisor       — Appt in 14 days (Loc 1)');
    console.log('    • Ibrahim Musa    (MRN-0005) — Officer           — Appt in 4 days  (Loc 1)');
    console.log('    • Taiwo Ogunyemi  (MRN-0010) — Permanent Staff  — Appt in 5 days  (Loc 2)');
    console.log('  DIRECT TO DOCTOR (no HR approval needed — visible in doctor list immediately):');
    console.log('    • Ada Okafor      (MRN-0006) — Manager           — Appt in 5 days  (Loc 1)');
    console.log('    • Musa Adamu      (MRN-0007) — Senior Manager    — Appt in 10 days (Loc 1)');
    console.log('    • Ola Adeyemi     (MRN-0011) — Executive Director— Appt in 6 days  (Loc 2)');
    console.log('');
    console.log('HR WAIVER DEMO DATA');
    console.log('  Login as hr@hms.demo → HR Approvals → "Bill Waivers" tab:');
    console.log('    • Amaka Eze (MRN-0012, Nurse)        — HMO entitled    — ₦5,500 in 2 bills');
    console.log('    • Kemi Balogun (MRN-0013, Pharmacist) — Salary Deduction — ₦5,000 in 1 bill');
    console.log('  Toggle entitlements via: HR → Staff Entitlements');
    console.log('─────────────────────────────────────────────────────────────\n');
  } catch (err) {
    await conn.rollback();
    console.error('❌ Seed failed:', err);
    throw err;
  } finally {
    conn.release();
    await pool.end();
  }
}

seed().catch(() => process.exit(1));
