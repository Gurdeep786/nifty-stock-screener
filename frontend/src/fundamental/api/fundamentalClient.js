import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:8000/api/v1/fundamental',
  timeout: 30000,
});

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

