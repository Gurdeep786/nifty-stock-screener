import axios from 'axios';

const rawBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081/api').replace(/\/+$/, '');
const API_BASE = rawBase.endsWith('/v1') ? `${rawBase}/news` : `${rawBase}/v1/news`;

export const newsApi = {
  getDashboard: async () => {
    const res = await axios.get(`${API_BASE}/dashboard`);
    return res.data;
  },

  getFeed: async (params = {}) => {
    const res = await axios.get(`${API_BASE}/feed`, { params });
    return res.data;
  },

  getArticleDetail: async (articleId) => {
    const res = await axios.get(`${API_BASE}/article/${articleId}`);
    return res.data;
  },

  getEvents: async (limit = 25) => {
    const res = await axios.get(`${API_BASE}/events`, { params: { limit } });
    return res.data;
  },

  getGlobalEvents: async () => {
    const res = await axios.get(`${API_BASE}/global-events`);
    return res.data;
  },

  getStockNews: async (symbol) => {
    const res = await axios.get(`${API_BASE}/stock/${symbol}`);
    return res.data;
  },

  getTriFactorMatrix: async (params = {}) => {
    const res = await axios.get(`${API_BASE}/tri-factor`, { params });
    return res.data;
  },

  triggerIngest: async (maxPerFeed = 15) => {
    const res = await axios.post(`${API_BASE}/ingest`, null, { params: { max_per_feed: maxPerFeed } });
    return res.data;
  },

  fetchLiveWebNews: async (symbols = null) => {
    const params = symbols ? { symbols } : {};
    const res = await axios.post(`${API_BASE}/fetch-live-web`, null, { params });
    return res.data;
  },

  aiAnalyzeStock: async (symbol) => {
    const res = await axios.post(`${API_BASE}/ai-analyze-stock`, null, { params: { symbol } });
    return res.data;
  }
};

