import { UserRole } from './roles';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        role: UserRole;
        locationId: number;
        email: string;
      };
    }
  }
}
