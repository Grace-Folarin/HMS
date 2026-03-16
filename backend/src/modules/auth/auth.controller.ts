import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  loginService,
  refreshTokenService,
  logoutService,
  changePasswordService,
  getMeService,
} from './auth.service';

export const login = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const { email, password } = req.body as { email: string; password: string };
  const { user, tokens } = await loginService(email, password);

  // Set refresh token as httpOnly cookie
  res.cookie('refreshToken', tokens.refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  sendSuccess({
    res,
    statusCode: 200,
    message: 'Login successful',
    data: { user, accessToken: tokens.accessToken },
  });
});

export const refresh = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const token = req.cookies?.refreshToken as string | undefined;
  if (!token) {
    res.status(401).json({ success: false, message: 'No refresh token' });
    return;
  }
  const { accessToken } = await refreshTokenService(token);
  sendSuccess({ res, message: 'Token refreshed', data: { accessToken } });
});

export const logout = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  if (req.user) await logoutService(req.user.id);
  res.clearCookie('refreshToken');
  sendSuccess({ res, message: 'Logged out successfully', data: null });
});

export const changePassword = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };
    await changePasswordService(req.user!.id, currentPassword, newPassword);
    sendSuccess({ res, message: 'Password changed successfully', data: null });
  },
);

export const getMe = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const user = await getMeService(req.user!.id);
  sendSuccess({ res, data: user });
});
