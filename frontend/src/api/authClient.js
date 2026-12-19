import axios from 'axios';
import { computeCrc32Hex } from '../utils/crc32';

const rawBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081/api').replace(/\/+$/, '');
const authBase = `${rawBase}/auth`;

const STORAGE_KEY = 'nifty_screener_auth';

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuth(authData) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(authData));
}

export function clearAuth() {
  localStorage.removeItem(STORAGE_KEY);
}

const authAxios = axios.create({
  baseURL: authBase,
  timeout: 15000,
});

let isRefreshing = false;
let refreshSubscribers = [];

function onRefreshed(newToken) {
  refreshSubscribers.forEach((cb) => cb(newToken));
  refreshSubscribers = [];
}

function addRefreshSubscriber(cb) {
  refreshSubscribers.push(cb);
}

// Attach JWT & CRC32 globally to all axios instances
let interceptorsInstalled = false;
export function installGlobalSecurityInterceptors(onSessionExpired) {
  if (interceptorsInstalled) return;
  interceptorsInstalled = true;

  const attachRequest = (config) => {
    const stored = getStoredAuth();
    if (stored?.accessToken && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${stored.accessToken}`;
    }
    const method = (config.method || 'get').toUpperCase();
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      const payload = config.data !== undefined ? JSON.stringify(config.data) : '';
      config.headers['X-CRC32'] = computeCrc32Hex(payload);
    }
    return config;
  };

  axios.interceptors.request.use(attachRequest);
  authAxios.interceptors.request.use(attachRequest);

  axios.interceptors.response.use(
    (res) => res,
    async (error) => {
      const originalRequest = error.config;
      if (error.response?.status === 401 && !originalRequest?._retry && !originalRequest?.url?.includes('/auth/')) {
        const stored = getStoredAuth();
        if (!stored?.refreshToken) {
          clearAuth();
          onSessionExpired?.();
          return Promise.reject(error);
        }

        if (isRefreshing) {
          return new Promise((resolve) => {
            addRefreshSubscriber((token) => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              resolve(axios(originalRequest));
            });
          });
        }

        originalRequest._retry = true;
        isRefreshing = true;
        try {
          const res = await authAxios.post('/refresh', { refreshToken: stored.refreshToken });
          saveAuth(res.data);
          isRefreshing = false;
          onRefreshed(res.data.accessToken);
          originalRequest.headers.Authorization = `Bearer ${res.data.accessToken}`;
          return axios(originalRequest);
        } catch (refreshErr) {
          isRefreshing = false;
          clearAuth();
          onSessionExpired?.();
          return Promise.reject(refreshErr);
        }
      }
      return Promise.reject(error);
    }
  );
}

export const authApi = {
  getCaptcha: async () => (await authAxios.get('/captcha')).data,
  register: async (payload) => (await authAxios.post('/register', payload)).data,
  login: async (payload) => (await authAxios.post('/login', payload)).data,
  refresh: async (refreshToken) => (await authAxios.post('/refresh', { refreshToken })).data,
  forgotPassword: async (email) => (await authAxios.post('/forgot-password', { email })).data,
  resetPassword: async (payload) => (await authAxios.post('/reset-password', payload)).data,
  getMe: async () => (await authAxios.get('/me')).data,
  changePassword: async (payload) => (await authAxios.post('/change-password', payload)).data,
  getTopNews: async () => (await authAxios.get('/top-news')).data,
};

