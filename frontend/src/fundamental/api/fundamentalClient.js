import axios from 'axios';
import { attachGlobalLoader } from '../../utils/apiLoader';

const rawBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081/api').replace(/\/+$/, '');
const fundamentalBase = rawBase.endsWith('/v1') ? `${rawBase}/fundamental` : `${rawBase}/v1/fundamental`;

const api = attachGlobalLoader(axios.create({
  baseURL: fundamentalBase,
  timeout: 30000,
}));

export const fundamentalApi = {
  getDashboard: async () => {
    const res = await api.get('/dashboard');
    return res.data;
  },

  getStocks: async (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, v);
      }
    });
    const res = await api.get(`/stocks?${query.toString()}`);
    return res.data;
  },

  getStockDetail: async (symbol) => {
    const res = await api.get(`/stock/${symbol}`);
    return res.data;
  },

  getStockPeers: async (symbol) => {
    const res = await api.get(`/stock/${symbol}/peers`);
    return res.data;
  },

  analyzeStock: async (symbol) => {
    const res = await api.post(`/analyze/${symbol}`);
    return res.data;
  },

  batchSync: async (maxStocks = 15) => {
    const res = await api.post(`/batch-sync?max_stocks=${maxStocks}`);
    return res.data;
  },

  getCombinedResearch: async (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, v);
      }
    });
    const res = await api.get(`/combined?${query.toString()}`);
    return res.data;
  }
};

