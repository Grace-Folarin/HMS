import { z } from 'zod';

export const createLocationSchema = z.object({
  name:    z.string().min(2, 'Name is required'),
  code:    z.string().min(2).max(20).toUpperCase(),
  address: z.string().optional(),
  city:    z.string().max(100).optional(),
  state:   z.string().max(100).optional(),
  country: z.string().max(100).default('Nigeria'),
  phone:   z.string().max(30).optional(),
  email:   z.string().email().optional().or(z.literal('')),
});

export const updateLocationSchema = z.object({
  name:    z.string().min(2).optional(),
  address: z.string().optional(),
  city:    z.string().max(100).optional(),
  state:   z.string().max(100).optional(),
  country: z.string().max(100).optional(),
  phone:   z.string().max(30).optional(),
  email:   z.string().email().optional().or(z.literal('')),
});

export type CreateLocationDto = z.infer<typeof createLocationSchema>;
export type UpdateLocationDto = z.infer<typeof updateLocationSchema>;
