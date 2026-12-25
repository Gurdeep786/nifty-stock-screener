import axios from 'axios';
import './authClient';
import { attachGlobalLoader } from '../utils/apiLoader';

const rawBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081/api').replace(/\/+$/, '');
const technicalBase = rawBase.endsWith('/v1') ? `${rawBase}/technical` : `${rawBase}/v1/technical`;

const api = attachGlobalLoader(axios.create({
  baseURL: technicalBase,
  timeout: 30000,
}));

export const discoveryApi = {
  getDiscoveryCandidates: async (strategy = 'SWING', limit = 500) => {
    const res = await api.get(`/discovery?strategy=${strategy}&limit=${limit}`);
    return res.data;
  },

  getBullishCandidates: async (limit = 500) => {
    const res = await api.get(`/discovery/bullish?limit=${limit}`);
    return res.data;
  },

  getBearishCandidates: async (limit = 500) => {
    const res = await api.get(`/discovery/bearish?limit=${limit}`);
    return res.data;
  },

  getIntradayWatchlist: async (limit = 500) => {
    const res = await api.get(`/discovery/intraday?limit=${limit}`);
    return res.data;
  },

  runScan: async (strategy = 'SWING') => {
    const res = await api.post(`/discovery/scan?strategy=${strategy}`);
    return res.data;
  },

  getUniverse: async () => {
    const res = await api.get('/universe?limit=500');
    return res.data;
  },

  syncUniverse: async () => {
    const res = await api.post('/universe/sync');
    return res.data;
  },

  getIndicators: async (symbol) => {
    const res = await api.get(`/indicators/${symbol}`);
    return res.data;
  },

  getVolume: async (symbol) => {
    const res = await api.get(`/volume/${symbol}`);
    return res.data;
  },

  getLiquidity: async (symbol) => {
    const res = await api.get(`/liquidity/${symbol}`);
    return res.data;
  },

  getTrend: async (symbol) => {
    const res = await api.get(`/trend/${symbol}`);
    return res.data;
  },

  getBreakouts: async (symbol) => {
    const res = await api.get(`/breakouts/${symbol}`);
    return res.data;
  },

  getStockExplanation: async (symbol) => {
    const res = await api.get(`/stock/${symbol}/explanation`);
    return res.data;
  },

  getStockCandles: async (symbol, limit = 90) => {
    const res = await api.get(`/stock/${symbol}/candles?limit=${limit}`);
    return res.data;
  },

  getConfig: async () => {
    const res = await api.get('/config');
    return res.data;
  },

  updateConfig: async (configPayload) => {
    const res = await api.put('/config', configPayload);
    return res.data;
  },

  getStrategies: async () => {
    const res = await api.get('/strategies');
    return res.data;
  }
};

export const customScanApi = {
  getPresets: async () => {
    const res = await api.get('/scan/presets');
    return res.data;
  },

  runCustomScan: async (payload, signal) => {
    const res = await api.post('/scan/run', payload, {
      timeout: 120000,
      signal,
    });
    return res.data;
  },

  getMarketEnvironment: async (limit = 500, forceRefresh = false, signal) => {
    const res = await api.get(`/scan/market-environment?limit=${limit}&forceRefresh=${forceRefresh}`, {
      timeout: 120000,
      signal,
    });
    return res.data;
  },

  getQuickChart: async (symbol, days = 120, interval = '1d') => {
    const res = await api.get(
      `/scan/candles/${encodeURIComponent(symbol)}?days=${days}&interval=${encodeURIComponent(interval)}`,
      { timeout: 30000 }
    );
    return res.data;
  },

  searchStocks: async (q) => {
    const res = await api.get(`/scan/search?q=${encodeURIComponent(q)}`, { timeout: 10000 });
    return res.data;
  },
};

export const watchlistApi = {
  getCategories: async () => {
    const res = await api.get('/watchlist/categories');
    return res.data;
  },
  createCategory: async (name) => {
    const res = await api.post('/watchlist/categories', { name });
    return res.data;
  },
  getItems: async (categoryId) => {
    const res = await api.get(`/watchlist/items?categoryId=${categoryId}`, { timeout: 60000 });
    return res.data;
  },
  addItem: async ({ categoryId, symbol, companyName, sector }) => {
    const res = await api.post('/watchlist/items', { categoryId, symbol, companyName, sector });
    return res.data;
  },
  removeItem: async (id) => {
    await api.delete(`/watchlist/items/${id}`);
  },
};

