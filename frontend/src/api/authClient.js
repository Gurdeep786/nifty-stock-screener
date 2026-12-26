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

let sessionExpiredNotified = false;

export function saveAuth(authData) {
  sessionExpiredNotified = false;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(authData));
}

export function clearAuth() {
  localStorage.removeItem(STORAGE_KEY);
}

const originalCreate = axios.create.bind(axios);

// Attach only auth headers (Authorization + X-CRC32) to an Axios instance
function attachRequestHeaders(instance) {
  instance.interceptors.request.use((config) => {
    const stored = getStoredAuth();
    if (stored?.accessToken && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${stored.accessToken}`;
    }
    const method = (config.method || 'get').toUpperCase();
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      const payload =
        config.data !== undefined && config.data !== null
          ? typeof config.data === 'string'
            ? config.data
            : JSON.stringify(config.data)
          : '';
      config.headers['X-CRC32'] = computeCrc32Hex(payload);
    }
    return config;
  });
}

// authAxios MUST NOT have the refresh-retry response interceptor to avoid self-deadlock on /refresh
const authAxios = originalCreate({
  baseURL: authBase,
  timeout: 15000,
});
attachRequestHeaders(authAxios);

let isRefreshing = false;
let refreshSubscribers = [];

function onRefreshed(newToken) {
  const subs = refreshSubscribers;
  refreshSubscribers = [];
  subs.forEach((cb) => cb.resolve(newToken));
}

function onRefreshFailed(err) {
  const subs = refreshSubscribers;
  refreshSubscribers = [];
  subs.forEach((cb) => cb.reject(err));
}

function addRefreshSubscriber(resolve, reject) {
  refreshSubscribers.push({ resolve, reject });
}

let sessionExpiredCallback = null;

function triggerSessionExpired(reason = 'Your session has expired. Please sign in again to continue.') {
  clearAuth();
  if (sessionExpiredNotified) return;
  sessionExpiredNotified = true;
  sessionExpiredCallback?.(reason);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('auth:session-expired', { detail: { message: reason } }));
  }
}

function attachSecurityToInstance(instance) {
  attachRequestHeaders(instance);

  instance.interceptors.response.use(
    (res) => res,
    async (error) => {
      const originalRequest = error.config;
      const status = error.response?.status;
      const fullUrl = `${originalRequest?.baseURL || ''}${originalRequest?.url || ''}`;
      const isAuthEndpoint = fullUrl.includes('/auth/');

      if ((status === 401 || status === 403) && !originalRequest?._retry && !isAuthEndpoint) {
        const stored = getStoredAuth();
        if (!stored?.refreshToken) {
          triggerSessionExpired();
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
          const backendMsg = refreshErr?.response?.data?.error;
          triggerSessionExpired(
            backendMsg && typeof backendMsg === 'string'
              ? `Your session has ended. ${backendMsg}`
              : 'Your session has expired. Please sign in again to continue.'
          );
          return Promise.reject(refreshErr);
        }
      }
      return Promise.reject(error);
    }
  );
  return instance;
}

// Wrap axios.create so every API client in the app inherits JWT + CRC32 + refresh
axios.create = (...args) => attachSecurityToInstance(originalCreate(...args));
attachSecurityToInstance(axios);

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
  getTopNews: async (refresh = false) => (await authAxios.get(`/top-news?refresh=${refresh}`)).data,
};
