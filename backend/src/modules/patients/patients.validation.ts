import { z } from 'zod';

export const createPatientSchema = z.object({
  first_name: z.string().min(1).max(100),
  last_name: z.string().min(1).max(100),
  other_names: z.string().max(100).optional(),
  date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date format: YYYY-MM-DD'),
  gender: z.enum(['Male', 'Female', 'Other']),
  blood_group: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'])
    .default('Unknown'),
  genotype: z.enum(['AA', 'AS', 'SS', 'AC', 'SC', 'Unknown']).default('Unknown'),
  phone: z.string().max(30).optional(),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  nationality: z.string().max(100).default('Nigerian'),
  next_of_kin_name: z.string().max(200).optional(),
  next_of_kin_phone: z.string().max(30).optional(),
  next_of_kin_relation: z.string().max(50).optional(),
  allergies: z.string().optional(),
  staff_category: z.enum([
    'Casual Staff', 'Permanent Staff', 'Officer', 'Supervisor',
    'Manager', 'Senior Manager', 'Executive Director', 'Director', 'Group Head',
  ]).optional().nullable(),
  // Insurance (optional)
  insurance: z
    .object({
      provider_name: z.string().min(1),
      policy_number: z.string().min(1),
      group_number: z.string().optional(),
      coverage_type: z.enum(['HMO', 'PPO', 'EPO', 'POS', 'NHIS', 'Other']).default('NHIS'),
      expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    })
    .optional(),
});

export const updatePatientSchema = createPatientSchema.partial().omit({ insurance: true });

export const portalAccessSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const updatePortalAccessSchema = z
  .object({
    email: z.string().email('Invalid email address').optional(),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').optional(),
  })
  .refine((d) => d.email || d.newPassword, { message: 'Provide a new email or password' });

export type CreatePatientDto = z.infer<typeof createPatientSchema>;
export type UpdatePatientDto = z.infer<typeof updatePatientSchema>;
export type PortalAccessDto = z.infer<typeof portalAccessSchema>;
export type UpdatePortalAccessDto = z.infer<typeof updatePortalAccessSchema>;
