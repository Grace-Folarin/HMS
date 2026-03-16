const API_BASE = '/api/v1';

function getTokens() {
  const accessToken = localStorage.getItem('accessToken');
  return { accessToken };
}

function setTokens(accessToken: string) {
  localStorage.setItem('accessToken', accessToken);
}

function clearTokens() {
  localStorage.removeItem('accessToken');
}

let isRefreshing = false;
let refreshQueue: Array<(token: string) => void> = [];

async function refreshTokens(): Promise<string> {
  // Refresh token is stored in httpOnly cookie — sent automatically by the browser
  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
  });

  if (!res.ok) {
    clearTokens();
    window.location.href = '/login';
    throw new Error('Session expired');
  }

  const data = await res.json();
  const accessToken = data.data.accessToken as string;
  setTokens(accessToken);
  return accessToken;
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const { accessToken } = getTokens();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  let res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    if (!isRefreshing) {
      isRefreshing = true;
      try {
        const newToken = await refreshTokens();
        isRefreshing = false;
        refreshQueue.forEach((cb) => cb(newToken));
        refreshQueue = [];
        headers['Authorization'] = `Bearer ${newToken}`;
        res = await fetch(`${API_BASE}${path}`, { ...options, headers });
      } catch {
        isRefreshing = false;
        refreshQueue = [];
        throw new Error('Session expired');
      }
    } else {
      await new Promise<void>((resolve) => {
        refreshQueue.push(() => resolve());
      });
      const { accessToken: newToken } = getTokens();
      headers['Authorization'] = `Bearer ${newToken}`;
      res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    }
  }

  let json: Record<string, unknown>;
  try {
    json = await res.json();
  } catch {
    throw new Error(`Server error (${res.status}): unexpected response format`);
  }

  if (!res.ok) {
    throw Object.assign(new Error((json.message as string) || 'Request failed'), {
      errors: json.errors,
      status: res.status,
    });
  }

  return json as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

export { setTokens, clearTokens, getTokens };
