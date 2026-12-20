import axios from 'axios';

let activeRequests = 0;
const listeners = new Set();

const notify = () => {
  const isLoading = activeRequests > 0;
  listeners.forEach((cb) => {
    try {
      cb(isLoading, activeRequests);
    } catch (_) {}
  });
};

const increment = () => {
  activeRequests += 1;
  notify();
};

const decrement = () => {
  activeRequests = Math.max(0, activeRequests - 1);
  notify();
};

export function attachGlobalLoader(axiosInstance) {
  if (!axiosInstance || axiosInstance.__globalLoaderAttached) return axiosInstance;
  axiosInstance.__globalLoaderAttached = true;

  axiosInstance.interceptors.request.use(
    (config) => {
      if (!config.__loaderTracked) {
        config.__loaderTracked = true;
        increment();
      }
      return config;
    },
    (error) => {
      if (error?.config?.__loaderTracked) {
        error.config.__loaderTracked = false;
        decrement();
      }
      return Promise.reject(error);
    }
  );

  axiosInstance.interceptors.response.use(
    (response) => {
      if (response?.config?.__loaderTracked) {
        response.config.__loaderTracked = false;
        decrement();
      }
      return response;
    },
    (error) => {
      if (error?.config?.__loaderTracked) {
        error.config.__loaderTracked = false;
        decrement();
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
  callback(activeRequests > 0, activeRequests);
  return () => listeners.delete(callback);
}

