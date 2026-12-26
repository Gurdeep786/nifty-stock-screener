import axios from 'axios';

const rawBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081/api').replace(/\/+$/, '');
const API_BASE = rawBase.endsWith('/v1') ? `${rawBase}/ownership` : `${rawBase}/v1/ownership`;

export const ownershipApi = {
  getDashboard: async () => {
    const res = await axios.get(`${API_BASE}/dashboard`);
    return res.data;
  },

  getForeignMoneyFlow: async () => {
    const res = await axios.get(`${API_BASE}/foreign-flow`);
    return res.data;
  },

  getDomesticMoneyFlow: async () => {
    const res = await axios.get(`${API_BASE}/domestic-flow`);
    return res.data;
  },

  getPromoterPledgeMonitor: async () => {
    const res = await axios.get(`${API_BASE}/promoter-pledge`);
    return res.data;
  },

  getSectorFlows: async () => {
    const res = await axios.get(`${API_BASE}/sector-flows`);
    return res.data;
  },

  getMarketCashFlows: async (limit = 30) => {
    const res = await axios.get(`${API_BASE}/market-cash-flows`, { params: { limit } });
    return res.data;
  },

  getStockOwnership: async (symbol) => {
    const res = await axios.get(`${API_BASE}/stock/${symbol}`);
    return res.data;
  },

  getQuadFactorMatrix: async (params = {}) => {
    const res = await axios.get(`${API_BASE}/quad-factor`, { params });
    return res.data;
  },

  syncStockOwnership: async (symbol) => {
    const res = await axios.post(`${API_BASE}/sync/${symbol}`);
    return res.data;
  },

  batchSyncOwnership: async () => {
    const res = await axios.post(`${API_BASE}/batch-sync`);
    return res.data;
  }
};

