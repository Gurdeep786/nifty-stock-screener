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
  refreshSubscribers.forEach((cb) => cb.resolve(newToken));
  refreshSubscribers = [];
}

function onRefreshFailed(err) {
  refreshSubscribers.forEach((cb) => cb.reject(err));
  refreshSubscribers = [];
}

function addRefreshSubscriber(resolve, reject) {
  refreshSubscribers.push({ resolve, reject });
}

let sessionExpiredCallback = null;

function attachSecurityToInstance(instance) {
  instance.interceptors.request.use((config) => {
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
  });

  instance.interceptors.response.use(
    (res) => res,
    async (error) => {
      const originalRequest = error.config;
      if ((error.response?.status === 401 || error.response?.status === 403) && !originalRequest?._retry && !originalRequest?.url?.includes('/auth/')) {
        const stored = getStoredAuth();
        if (!stored?.refreshToken) {
          clearAuth();
          sessionExpiredCallback?.();
          window.dispatchEvent(new CustomEvent('auth:session-expired'));
          return Promise.reject(error);
        }

        if (isRefreshing) {
          return new Promise((resolve, reject) => {
            addRefreshSubscriber(
              (token) => {
                originalRequest.headers.Authorization = `Bearer ${token}`;
                resolve(instance(originalRequest));
              },
              (err) => {
                if (err && originalRequest) {
                  try {
                    err.config = originalRequest;
                  } catch (_) {}
                }
                reject(err);
              }
            );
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
          return instance(originalRequest);
        } catch (refreshErr) {
          isRefreshing = false;
          if (refreshErr && originalRequest) {
            try {
              refreshErr.config = originalRequest;
            } catch (_) {}
          }
          onRefreshFailed(refreshErr);
          clearAuth();
          sessionExpiredCallback?.();
          window.dispatchEvent(new CustomEvent('auth:session-expired'));
          return Promise.reject(refreshErr);
        }
      }
      return Promise.reject(error);
    }
  );
  return instance;
}

// Wrap axios.create so every API client in the app inherits JWT + CRC32 + refresh
const originalCreate = axios.create.bind(axios);
axios.create = (...args) => attachSecurityToInstance(originalCreate(...args));
attachSecurityToInstance(axios);
attachSecurityToInstance(authAxios);

export function installGlobalSecurityInterceptors(onSessionExpired) {
  sessionExpiredCallback = onSessionExpired;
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

