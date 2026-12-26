import axios from 'axios';

const rawBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081/api').replace(/\/+$/, '');
const API_BASE = rawBase.endsWith('/v1') ? `${rawBase}/combined` : `${rawBase}/v1/combined`;

export const combinedApi = {
  triggerRun: async (params = {}) => {
    const res = await axios.post(`${API_BASE}/runs`, params);
    return res.data;
  },

  getLatestRun: async () => {
    const res = await axios.get(`${API_BASE}/runs/latest`);
    return res.data;
  },

  getRunById: async (runId) => {
    const res = await axios.get(`${API_BASE}/runs/${runId}`);
    return res.data;
  },

  getResults: async (params = {}) => {
    const res = await axios.get(`${API_BASE}/results`, { params });
    return res.data;
  },

  getStockDetail: async (symbol) => {
    const res = await axios.get(`${API_BASE}/stock/${symbol}`);
    return res.data;
  },

  getStockHistory: async (symbol, limit = 10) => {
    const res = await axios.get(`${API_BASE}/stock/${symbol}/history`, { params: { limit } });
    return res.data;
  },

  compareStockRuns: async (symbol, currentRunId = null, previousRunId = null) => {
    const params = {};
    if (currentRunId) params.current_run_id = currentRunId;
    if (previousRunId) params.previous_run_id = previousRunId;
    const res = await axios.get(`${API_BASE}/stock/${symbol}/compare`, { params });
    return res.data;
  },

  getBullishOpportunities: async (limit = 20) => {
    const res = await axios.get(`${API_BASE}/opportunities/bullish`, { params: { limit } });
    return res.data;
  },

  getBearishOpportunities: async (limit = 20) => {
    const res = await axios.get(`${API_BASE}/opportunities/bearish`, { params: { limit } });
    return res.data;
  },

  getHighRiskStocks: async (limit = 20) => {
    const res = await axios.get(`${API_BASE}/opportunities/high-risk`, { params: { limit } });
    return res.data;
  },

  getConfig: async () => {
    const res = await axios.get(`${API_BASE}/config`);
    return res.data;
  },

  updateConfig: async (payload) => {
    const res = await axios.put(`${API_BASE}/config`, payload);
    return res.data;
  },

  syncLiveNewsAndRecalculate: async () => {
    const res = await axios.post(`${API_BASE}/sync-live-news-and-recalculate`);
    return res.data;
  }
};

