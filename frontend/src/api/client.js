import axios from 'axios';

/** localStorage key holding { token, user }. */
export const AUTH_KEY = 'expense-tracker-auth';

const api = axios.create({ baseURL: '/api' });

// Attach the Bearer token (if any) to every request.
api.interceptors.request.use((config) => {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    const token = raw ? JSON.parse(raw)?.token : null;
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch {
    // malformed stored auth — treat as logged out
  }
  return config;
});

// Expired or invalid session on a protected call: drop credentials and
// bounce to the login page with a friendly notice.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthCall = err.config?.url?.includes('/auth/');
    if (err.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem(AUTH_KEY);
      if (window.location.pathname !== '/login') {
        window.location.assign('/login?expired=1');
      }
    }
    return Promise.reject(err);
  }
);

/** Extracts the friendly error message from an Axios error. */
export function getApiErrorMessage(err) {
  return (
    err?.response?.data?.error ||
    err?.message ||
    'Something went wrong. Please try again.'
  );
}

export default api;
