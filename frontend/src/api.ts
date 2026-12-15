const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
export const ACCESS_TOKEN_KEY = 'access_token';
export const SESSION_EXPIRED = 'cinepass:session-expired';

export async function apiFetch(path: string, options: RequestInit = {}, authenticated = true): Promise<Response> {
  const token = authenticated ? localStorage.getItem(ACCESS_TOKEN_KEY) : null;
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (response.status === 401 && token && localStorage.getItem(ACCESS_TOKEN_KEY) === token) {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.dispatchEvent(new Event(SESSION_EXPIRED));
  }
  return response;
}
