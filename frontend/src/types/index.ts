// ─── Auth ───────────────────────────────────────────────────────────────────

export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
  location_id: number | null;
  is_active: boolean;
  last_login: string | null;
  created_at: string;
  hmo_entitled?: boolean;
  salary_deduction?: boolean;
}

export type Role =
  | 'SuperAdmin'
  | 'LocationAdmin'
  | 'Receptionist'
  | 'Nurse'
  | 'Doctor'
  | 'LabTechnician'
  | 'Pharmacist'
  | 'Patient'
  | 'Audit'
  | 'HR';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

// ─── Patient ─────────────────────────────────────────────────────────────────

export interface Patient {
  id: number;
  mrn: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: 'Male' | 'Female' | 'Other';
  phone: string;
  email: string | null;
  address: string | null;
  blood_group: string | null;
  genotype: string | null;
  next_of_kin_name: string | null;
  next_of_kin_phone: string | null;
  next_of_kin_relationship: string | null;
  location_id: number;
  created_at: string;
  // Portal access fields
  user_id: number | null;
  has_portal_access: boolean;
  portal_email: string | null;
  portal_active: boolean | null;
}

// ─── Admission ───────────────────────────────────────────────────────────────

export type TriageLevel = 'Critical' | 'Emergent' | 'Urgent' | 'Less Urgent' | 'Non Urgent';
export type AdmissionStatus = 'Admitted' | 'Discharged' | 'Transferred' | 'Absconded';

export interface Admission {
  id: number;
  patient_id: number;
  patient_name?: string;
  location_id: number;
  attending_doctor_id: number | null;
  attending_doctor_name?: string;
  ward: string | null;
  bed_number: string | null;
  triage_level: TriageLevel | null;
  chief_complaint: string;
  status: AdmissionStatus;
  admitted_at: string;
  discharged_at: string | null;
  discharge_summary: string | null;
  created_by: number;
}

// ─── Vitals ──────────────────────────────────────────────────────────────────

export interface VitalSigns {
  id: number;
  admission_id: number;
  temperature: number | null;
  pulse: number | null;
  respiration_rate: number | null;
  systolic_bp: number | null;
  diastolic_bp: number | null;
  spo2: number | null;
  weight: number | null;
  height: number | null;
  pain_score: number | null;
  notes: string | null;
  recorded_by: number;
  recorded_by_name?: string;
  recorded_at: string;
}

// ─── Diagnosis ───────────────────────────────────────────────────────────────

export type DiagnosisType = 'Primary' | 'Secondary' | 'Tertiary' | 'Differential';
export type DiagnosisStatus = 'Provisional' | 'Confirmed' | 'Ruled Out';

export interface Diagnosis {
  id: number;
  admission_id: number;
  doctor_id: number;
  doctor_name?: string;
  icd10_code: string | null;
  description: string;
  diagnosis_type: DiagnosisType;
  status: DiagnosisStatus;
  consultation_notes: string | null;
  treatment_plan: string | null;
  created_at: string;
  confirmed_at: string | null;
}

// ─── Prescription ─────────────────────────────────────────────────────────────

export type PrescriptionStatus = 'Pending' | 'Dispensed' | 'Cancelled';
export type RouteOfAdmin = 'Oral' | 'IV' | 'IM' | 'SC' | 'Topical' | 'Inhalation' | 'Other';

export interface Prescription {
  id: number;
  admission_id: number | null;
  appointment_id?: number | null;
  diagnosis_id: number | null;
  medication_id: number;
  medication_name?: string;
  dosage_form?: string;
  strength?: string;
  doctor_id: number;
  doctor_name?: string;
  patient_name?: string;
  dosage: string;
  frequency: string;
  duration: string;
  route: RouteOfAdmin;
  instructions: string | null;
  special_notes: string | null;
  quantity?: number;
  status: PrescriptionStatus;
  dispensed_by: number | null;
  dispensed_by_name?: string | null;
  dispensed_at: string | null;
  created_at: string;
}

// ─── Medication ───────────────────────────────────────────────────────────────

export type DosageForm = 'Tablet' | 'Capsule' | 'Syrup' | 'Injection' | 'Cream' | 'Inhaler' | 'Drops' | 'Sachet';

export interface Medication {
  id: number;
  generic_name: string;
  brand_name: string | null;
  dosage_form: DosageForm;
  strength: string;
  stock_quantity: number;
  price_per_unit: number;
  location_id: number;
  is_active: boolean;
  created_at: string;
}

// ─── Nursing Note ─────────────────────────────────────────────────────────────

export type NoteType = 'General' | 'Shift Handover' | 'Medication Admin' | 'Wound Care' | 'Observation';

export interface NursingNote {
  id: number;
  admission_id: number;
  nurse_id: number;
  nurse_name?: string;
  note_type: NoteType;
  note: string;
  created_at: string;
}

// ─── Billing ──────────────────────────────────────────────────────────────────

export type PaymentStatus = 'Unpaid' | 'Partial' | 'Paid' | 'Waived';
export type PaymentMethod = 'HMO' | 'Card' | 'Transfer';

export interface BillingInvoice {
  id: number;
  invoice_number: string;
  admission_id: number;
  patient_name?: string;
  total_amount: number;
  discount: number;
  tax: number;
  amount_paid: number;
  balance: number;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  insurance_claim_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// ─── Appointment Bills ─────────────────────────────────────────────────────────

export type AppointmentBillType   = 'Prescription' | 'Lab' | 'Consultation' | 'Other';
export type AppointmentBillStatus = 'Pending' | 'Paid' | 'Waived' | 'Partial';

export interface AppointmentBill {
  id: number;
  bill_number: string;
  appointment_id: number;
  patient_id: number;
  patient_name?: string;
  mrn?: string;
  location_id: number;
  bill_type: AppointmentBillType;
  reference_id: number | null;
  description: string;
  unit_amount: number;
  quantity: number;
  total_amount: number;
  payment_status: AppointmentBillStatus;
  amount_paid: number;
  payment_method: PaymentMethod | null;
  payment_date: string | null;
  notes: string | null;
  generated_by: number;
  generated_by_name?: string;
  appointment_date?: string;
  appointment_time?: string;
  doctor_name?: string;
  created_at: string;
  updated_at: string;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export interface DashboardStats {
  total_patients: number;
  active_admissions: number;
  discharged_today: number;
  pending_prescriptions: number;
  unpaid_invoices: number;
  total_revenue_today: number;
  admissions_by_triage: Record<string, number>;
  recent_admissions: Admission[];
}

// ─── API Responses ────────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface PaginatedResponse<T> {
  success: boolean;
  message: string;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiError {
  success: false;
  message: string;
  errors?: Record<string, string[]>;
}

// ─── Lab Orders ───────────────────────────────────────────────────────────────

export type LabPriority    = 'Routine' | 'Urgent' | 'STAT';
export type LabOrderStatus = 'Pending' | 'In Progress' | 'Completed' | 'Cancelled';
export type Interpretation = 'Normal' | 'Low' | 'High' | 'Critical';

export interface LabOrder {
  id: number;
  admission_id: number | null;
  appointment_id?: number | null;
  patient_id: number;
  patient_name?: string;
  mrn?: string;
  location_id: number;
  ordered_by: number;
  ordered_by_name?: string;
  test_name: string;
  test_code: string | null;
  category: string | null;
  priority: LabPriority;
  clinical_notes: string | null;
  status: LabOrderStatus;
  price?: number;
  case_id: number | null;
  created_at: string;
  updated_at: string;
  // Joined from lab_results
  result_value?: string | null;
  reference_range?: string | null;
  unit?: string | null;
  interpretation?: Interpretation | null;
  result_notes?: string | null;
  result_date?: string | null;
  processed_by_name?: string | null;
}

// ─── Appointments ─────────────────────────────────────────────────────────────

export type AppointmentType   = 'Consultation' | 'Follow-up' | 'Procedure' | 'Lab Review' | 'Other';
export type AppointmentStatus = 'Pending' | 'Scheduled' | 'Confirmed' | 'In Progress' | 'Completed' | 'Cancelled' | 'No Show' | 'Rescheduled';
export type AppointmentSource = 'Receptionist' | 'Patient' | 'Doctor' | 'Walk-in';

export interface Appointment {
  id: number;
  patient_id: number;
  patient_name?: string;
  patient_user_id?: number;
  mrn?: string;
  patient_phone?: string;
  doctor_id: number;
  doctor_name?: string;
  location_id: number;
  created_by: number;
  created_by_name?: string;
  source: AppointmentSource;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  type: AppointmentType;
  reason: string | null;
  status: AppointmentStatus;
  notes: string | null;
  cancellation_reason: string | null;
  reschedule_reason: string | null;
  transferred_to_doctor_id: number | null;
  transfer_reason: string | null;
  case_id: number | null;
  has_vitals?: 0 | 1;
  created_at: string;
  updated_at: string;
}

export interface AppointmentVitals {
  id: number;
  appointment_id: number;
  temperature: number | null;
  pulse: number | null;
  respiration_rate: number | null;
  systolic_bp: number | null;
  diastolic_bp: number | null;
  spo2: number | null;
  weight: number | null;
  height: number | null;
  pain_score: number | null;
  notes: string | null;
  recorded_by: number;
  recorded_by_name?: string;
  recorded_at: string;
}

export interface AppointmentFindings {
  id: number;
  appointment_id: number;
  chief_complaint: string | null;
  examination_notes: string | null;
  diagnosis: string | null;
  treatment_plan: string | null;
  follow_up_notes: string | null;
  doctor_id: number;
  doctor_name?: string;
  created_at: string;
  updated_at: string;
}

// ─── Cases ────────────────────────────────────────────────────────────────────

export type CaseType     = 'Diagnosis Confirmation' | 'Differential Diagnosis' | 'Chronic Management' | 'Post-operative' | 'Other';
export type CasePriority = 'Routine' | 'Urgent' | 'Critical';
export type CaseStatus   = 'Active' | 'Under Investigation' | 'Awaiting Test Results' | 'Pending Review' | 'Resolved' | 'Referred' | 'Closed';
export type CaseNoteType = 'Progress Note' | 'Test Result' | 'Consultation' | 'Treatment Update' | 'Status Change' | 'General';
export type ConsultationStatus = 'Pending' | 'Accepted' | 'Completed' | 'Declined';

export interface Case {
  id: number;
  case_number: string;
  patient_id: number;
  patient_name?: string;
  mrn?: string;
  location_id: number;
  primary_doctor_id: number;
  doctor_name?: string;
  opened_by: number;
  opened_by_name?: string;
  title: string;
  case_type: CaseType;
  priority: CasePriority;
  status: CaseStatus;
  initial_symptoms: string;
  preliminary_assessment: string | null;
  investigation_plan: string | null;
  final_diagnosis: string | null;
  resolution_notes: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CaseNote {
  id: number;
  case_id: number;
  author_id: number;
  author_name?: string;
  author_role?: string;
  note_type: CaseNoteType;
  content: string;
  is_private: boolean;
  created_at: string;
}

export interface CaseConsultation {
  id: number;
  case_id: number;
  requested_by: number;
  requested_by_name?: string;
  consultant_id: number;
  consultant_name?: string;
  request_notes: string;
  response_notes: string | null;
  status: ConsultationStatus;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
}

// ─── Location ─────────────────────────────────────────────────────────────────

export interface Location {
  id: number;
  name: string;
  code: string;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string;
  phone: string | null;
  email: string | null;
  is_active: boolean;
  total_staff: number;
  total_patients: number;
  created_at: string;
}

// ─── Audit Log ────────────────────────────────────────────────────────────────

export type AuditStatus = 'SUCCESS' | 'FAILURE';

export interface AuditLog {
  id: number;
  action: string;
  resource: string;
  resource_id: string | null;
  status: AuditStatus;
  ip_address: string | null;
  created_at: string;
  user_id: number | null;
  first_name: string | null;
  last_name: string | null;
  role: Role | null;
  location_id: number | null;
  location_name: string | null;
}

// ─── Patient Timeline ─────────────────────────────────────────────────────────

export type TimelineEventType = 'admission' | 'vital' | 'diagnosis' | 'prescription' | 'lab_order' | 'appointment';

export interface TimelineEvent {
  type: TimelineEventType;
  id: number;
  title: string;
  status: string | null;
  event_time: string;
  actor: string | null;
  extra: string | null;
}

// ─── HR ───────────────────────────────────────────────────────────────────────

export interface WaiverItem {
  visit_type: 'appointment' | 'admission';
  visit_id: number;
  visit_date: string;
  visit_status: string;
  patient_name: string;
  patient_mrn: string;
  staff_name: string;
  staff_role: Role;
  hmo_entitled: 0 | 1;
  salary_deduction: 0 | 1;
  total_billed: number | string;
  bill_count: number;
}

// ─── Wards & Beds ─────────────────────────────────────────────────────────────

export type WardType = 'General' | 'ICU' | 'Maternity' | 'Paediatrics' | 'Surgery' | 'Emergency' | 'Private' | 'Other';
export type BedStatus = 'Available' | 'Occupied' | 'Maintenance' | 'Reserved';

export interface Ward {
  id: number;
  location_id: number;
  name: string;
  code: string;
  type: WardType;
  total_beds: number;
  is_active: boolean;
  created_at: string;
  // Aggregated counts from JOIN
  bed_count: number;
  available_count: number;
  occupied_count: number;
}

export interface Bed {
  id: number;
  ward_id: number;
  location_id: number;
  bed_number: string;
  status: BedStatus;
  current_admission_id: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  ward_name?: string;
  patient_name?: string;
  admission_number?: string;
}

// ─── Inventory ────────────────────────────────────────────────────────────────

export type TransactionType = 'Received' | 'Dispensed' | 'Adjusted' | 'Expired' | 'Returned';

export interface InventoryItem {
  id: number;
  location_id: number;
  name: string;
  category: string;
  unit: string;
  current_stock: number;
  min_stock: number;
  unit_cost: number;
  supplier: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  low_stock: boolean;
}

export interface InventoryTransaction {
  id: number;
  item_id: number;
  location_id: number;
  transaction_type: TransactionType;
  quantity: number;
  stock_before: number;
  stock_after: number;
  reference: string | null;
  notes: string | null;
  performed_by: number;
  performed_by_name?: string;
  created_at: string;
}

// ─── Referrals ────────────────────────────────────────────────────────────────

export type ReferralType    = 'Internal' | 'External';
export type ReferralUrgency = 'Routine' | 'Urgent' | 'Emergency';
export type ReferralStatus  = 'Pending' | 'Accepted' | 'Rejected' | 'Completed' | 'Cancelled';

export interface Referral {
  id: number;
  patient_id: number;
  patient_name?: string;
  mrn?: string;
  admission_id: number | null;
  admission_number?: string | null;
  location_id: number;
  location_name?: string;
  referral_type: ReferralType;
  from_doctor_id: number;
  from_doctor_name?: string;
  to_doctor_id: number | null;
  to_doctor_name?: string | null;
  to_location_id: number | null;
  to_location_name?: string | null;
  to_facility_name: string | null;
  specialty: string | null;
  reason: string;
  urgency: ReferralUrgency;
  clinical_summary: string | null;
  status: ReferralStatus;
  response_notes: string | null;
  created_at: string;
  updated_at: string;
}

// ─── Notifications ────────────────────────────────────────────────────────────

export interface Notification {
  id: number;
  user_id: number;
  type: string;
  title: string;
  message: string;
  reference_type: string | null;
  reference_id: number | null;
  is_read: boolean;
  created_at: string;
}
