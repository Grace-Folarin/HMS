export type UserRole =
  | 'SuperAdmin'
  | 'LocationAdmin'
  | 'Receptionist'
  | 'Nurse'
  | 'Doctor'
  | 'LabTechnician'
  | 'Pharmacist'
  | 'Patient';

export interface AuthUser {
  id: number;
  locationId: number;
  employeeId: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  lastLogin: string | null;
  locationName: string;
  locationCode: string;
}

export interface ApiMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: ApiMeta;
  timestamp: string;
}
