import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  deactivateUser,
  getUsersByRole,
} from './users.service';
import { CreateUserDto, UpdateUserDto } from './users.validation';
import { UserRole } from '../../types/roles';

export const getUsers = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const { rows, meta } = await listUsers(
    req.query as { page?: string; limit?: string; role?: string },
    req.user!.role,
    req.user!.locationId,
  );
  sendSuccess({ res, data: rows, meta });
});

export const getUser = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const user = await getUserById(
    parseInt(req.params.id, 10),
    req.user!.role,
    req.user!.locationId,
  );
  sendSuccess({ res, data: user });
});

export const createUserController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const dto = req.body as CreateUserDto;
    // LocationAdmin can only assign users to their own location
    if (req.user!.role === 'LocationAdmin') {
      dto.locationId = req.user!.locationId;
    }
    const user = await createUser(dto);
    sendSuccess({ res, statusCode: 201, message: 'User created successfully', data: user });
  },
);

export const updateUserController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const user = await updateUser(
      parseInt(req.params.id, 10),
      req.body as UpdateUserDto,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'User updated successfully', data: user });
  },
);

export const deactivateUserController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    await deactivateUser(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'User deactivated successfully', data: null });
  },
);

export const getUsersByRoleController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const users = await getUsersByRole(
      req.params.role as UserRole,
      req.user!.locationId,
      req.user!.role,
    );
    sendSuccess({ res, data: users });
  },
);
