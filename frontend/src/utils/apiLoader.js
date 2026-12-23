import axios from 'axios';

const activeConfigs = new Map(); // config -> startedAtMs
const listeners = new Set();
let sweepTimer = null;
let lastErrorToastAt = 0;

const notify = () => {
  const count = activeConfigs.size;
  const isLoading = count > 0;
  listeners.forEach((cb) => {
    try {
      cb(isLoading, count);
    } catch (_) {}
  });
};

const ensureSweep = () => {
  if (sweepTimer || typeof window === 'undefined') return;
  sweepTimer = window.setInterval(() => {
    if (activeConfigs.size === 0) return;
    const now = Date.now();
    let changed = false;
    for (const [cfg, startedAt] of activeConfigs.entries()) {
      if (now - startedAt > 90000) {
        activeConfigs.delete(cfg);
        changed = true;
      }
    }
    if (changed) notify();
  }, 5000);
};

const trackStart = (config) => {
  if (!config) return;
  if (!config.__loaderTracked) {
    config.__loaderTracked = true;
    activeConfigs.set(config, Date.now());
    ensureSweep();
    notify();
  }
};

const trackEnd = (config) => {
  if (!config) return;
  if (config.__loaderTracked || activeConfigs.has(config)) {
    config.__loaderTracked = false;
    activeConfigs.delete(config);
    notify();
  }
};

export function resetGlobalLoader() {
  if (activeConfigs.size > 0) {
    activeConfigs.clear();
    notify();
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('auth:session-expired', () => {
    resetGlobalLoader();
  });
}

export function attachGlobalLoader(axiosInstance) {
  if (!axiosInstance || axiosInstance.__globalLoaderAttached) return axiosInstance;
  axiosInstance.__globalLoaderAttached = true;

  axiosInstance.interceptors.request.use(
    (config) => {
      trackStart(config);
      return config;
    },
    (error) => {
      trackEnd(error?.config);
      return Promise.reject(error);
    }
  );

  axiosInstance.interceptors.response.use(
    (response) => {
      trackEnd(response?.config);
      return response;
    },
    (error) => {
      trackEnd(error?.config);

      // Surface server/network issues in global snackbar (throttled)
      const status = error?.response?.status;
      const isCanceled = error?.code === 'ERR_CANCELED';
      if (!isCanceled && typeof window !== 'undefined') {
        const now = Date.now();
        if ((!error?.response || status >= 500) && now - lastErrorToastAt > 4000) {
          lastErrorToastAt = now;
          const msg = !error?.response
            ? 'Connection issue or backend unreachable. Please refresh or check the server.'
            : error?.response?.data?.error || error?.response?.data?.detail || `Server error (${status}). Please refresh or try again.`;
          window.dispatchEvent(new CustomEvent('api:error', { detail: { message: msg, severity: 'error' } }));
        }
      }
      return Promise.reject(error);
    }
  );

  return axiosInstance;
}

// Attach to global axios default instance (covers newsApi, ownershipApi, combinedApi)
attachGlobalLoader(axios);

export function subscribeApiLoading(callback) {
  listeners.add(callback);
  callback(activeConfigs.size > 0, activeConfigs.size);
  return () => listeners.delete(callback);
}
