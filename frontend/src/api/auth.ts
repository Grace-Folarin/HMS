import { api, setTokens, clearTokens } from './client';
import type { ApiResponse, User, LoginCredentials } from '../types';

export const authApi = {
  login: (credentials: LoginCredentials) =>
    api.post<ApiResponse<{ user: User; accessToken: string }>>('/auth/login', credentials),

  logout: () => api.post<ApiResponse<null>>('/auth/logout', {}),

  getMe: () => api.get<ApiResponse<User>>('/auth/me'),

  changePassword: (data: { current_password: string; new_password: string }) =>
    api.post<ApiResponse<null>>('/auth/change-password', data),
};

export { setTokens, clearTokens };
