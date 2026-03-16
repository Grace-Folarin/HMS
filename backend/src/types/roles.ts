export type UserRole =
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

export const ALL_ROLES: UserRole[] = [
  'SuperAdmin',
  'LocationAdmin',
  'Receptionist',
  'Nurse',
  'Doctor',
  'LabTechnician',
  'Pharmacist',
  'Patient',
  'Audit',
  'HR',
];

export const CLINICAL_ROLES: UserRole[] = [
  'Nurse',
  'Doctor',
  'LabTechnician',
  'Pharmacist',
];

export const ADMIN_ROLES: UserRole[] = ['SuperAdmin', 'LocationAdmin'];

// Maps roles to route-level permission tags
export const ROLE_DASHBOARD_ROUTE: Record<UserRole, string> = {
  SuperAdmin: '/superadmin',
  LocationAdmin: '/locationadmin',
  Receptionist: '/receptionist',
  Nurse: '/nurse',
  Doctor: '/doctor',
  LabTechnician: '/labtechnician',
  Pharmacist: '/pharmacist',
  Patient: '/patient',
  Audit: '/audit',
  HR: '/hr',
};
