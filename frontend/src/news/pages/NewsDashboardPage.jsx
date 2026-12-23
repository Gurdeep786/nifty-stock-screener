import React, { useState, useEffect } from 'react';
import {
  Box, Grid, Paper, Typography, Button, CircularProgress, Chip,
  Tabs, Tab, Stack, TextField, InputAdornment, Select, MenuItem,
  FormControl, InputLabel, TablePagination, Alert, Link, Divider
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import PublicIcon from '@mui/icons-material/Public';
import BusinessIcon from '@mui/icons-material/Business';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import FlashOnIcon from '@mui/icons-material/FlashOn';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import NewspaperIcon from '@mui/icons-material/Newspaper';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';

import { newsApi } from '../api/newsClient';
import { NewsSentimentBadge } from '../components/NewsSentimentBadge';
import { NewsImportanceBadge } from '../components/NewsImportanceBadge';
import { GlobalEventCard } from '../components/GlobalEventCard';

export const NewsDashboardPage = ({ onSelectStock }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ingesting, setIngesting] = useState(false);
  const [fetchingWeb, setFetchingWeb] = useState(false);
  const [webSuccessMsg, setWebSuccessMsg] = useState(null);
  const [customSymbol, setCustomSymbol] = useState('');
  const [analyzingSymbol, setAnalyzingSymbol] = useState(false);
  const [stockAiInsight, setStockAiInsight] = useState(null);
  const [currentTab, setCurrentTab] = useState(0); // Default Tab 0: Indian Market & Corporate News
  const [error, setError] = useState(null);

  // Feed Filter States
  const [feedArticles, setFeedArticles] = useState([]);
  const [feedTotal, setFeedTotal] = useState(0);
  const [feedPage, setFeedPage] = useState(0);
  const [feedLimit, setFeedLimit] = useState(15);
  const [feedSearch, setFeedSearch] = useState('');
  const [feedCategory, setFeedCategory] = useState('');
  const [feedSentiment, setFeedSentiment] = useState('');
  const [feedLoading, setFeedLoading] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await newsApi.getDashboard();
      setData(res);
    } catch (e) {
      setError(`Failed to retrieve market intelligence data: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const loadFeed = async () => {
    setFeedLoading(true);
    try {
      const res = await newsApi.getFeed({
        search: feedSearch || undefined,
        category: feedCategory || undefined,
        sentiment: feedSentiment || undefined,
        page: feedPage + 1,
        limit: feedLimit
      });
      setFeedArticles(res.articles || []);
      setFeedTotal(res.total || 0);
    } catch (e) {
      console.warn('Feed fetch error:', e);
    } finally {
      setFeedLoading(false);
    }
  };

  // Load both dashboard summary and live feed on initial mount
  useEffect(() => {
    loadDashboard();
    loadFeed();
  }, []);

  // Re-fetch feed whenever pagination or filters change
  useEffect(() => {
    loadFeed();
  }, [feedPage, feedLimit, feedCategory, feedSentiment]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setFeedPage(0);
    loadFeed();
  };

  const handleIngestNews = async () => {
    setIngesting(true);
    try {
      await newsApi.triggerIngest(15);
      await loadDashboard();
      await loadFeed();
    } catch (e) {
      setError(`News ingestion failed: ${e.message}`);
    } finally {
      setIngesting(false);
    }
  };

  const handleFetchWebNews = async () => {
    setFetchingWeb(true);
    setWebSuccessMsg(null);
    setError(null);
    try {
      const res = await newsApi.fetchLiveWebNews();
      setWebSuccessMsg(`Live Web Crawl Complete! ${res.articles_ingested || 0} live articles fetched from Google News RSS & AI analyzed.`);
      await loadDashboard();
      await loadFeed();
    } catch (e) {
      setError(`Failed to fetch web news: ${e.message}`);
    } finally {
      setFetchingWeb(false);
    }
  };

  const handleAiAnalyzeStock = async (e) => {
    e?.preventDefault();
    const sym = customSymbol.trim().toUpperCase();
    if (!sym) return;
    setAnalyzingSymbol(true);
    setStockAiInsight(null);
    setError(null);
    try {
      const res = await newsApi.aiAnalyzeStock(sym);
      setStockAiInsight(res);
      await loadFeed();
    } catch (e) {
      setError(`Stock AI research failed for ${sym}: ${e.message}`);
    } finally {
      setAnalyzingSymbol(false);
    }
  };

  if (loading && feedArticles.length === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  const sentimentSummary = data?.market_sentiment_summary || {};
  const globalEvents = data?.global_macro_events || [];
  const sectorTrends = data?.sector_trends || [];
  const breakingEvents = data?.breaking_events || [];

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2, md: 3 }, maxWidth: 1400, mx: 'auto' }}>
      {/* Top Header Banner */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="h5" fontWeight={800} sx={{ fontSize: { xs: '1.2rem', md: '1.5rem' } }}>
              AI News Analysis & Indian Market Intelligence
            </Typography>
            <Chip label="Live NSE/BSE & Financial Feeds" size="small" color="primary" sx={{ fontWeight: 700, fontSize: '0.75rem' }} />
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Real-time corporate disclosures, SEBI regulatory updates, quarterly results & transmission channels for NIFTY 500 stocks.
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, flexWrap: 'wrap' }}>
          {/* Sentiment Gauge Pill */}
          <Paper
            variant="outlined"
            sx={{
              px: 2,
              py: 0.75,
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              borderRadius: 2
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              Market Sentiment:
            </Typography>
            <Chip
              label={`${sentimentSummary.market_state || 'BALANCED'} (${sentimentSummary.overall_sentiment_score || 50}/100)`}
              size="small"
              color={sentimentSummary.overall_sentiment_score > 55 ? 'success' : (sentimentSummary.overall_sentiment_score < 45 ? 'error' : 'default')}
              sx={{ fontWeight: 800, fontSize: '0.78rem' }}
            />
          </Paper>

          <Button
            variant="contained"
            color="secondary"
            size="small"
            startIcon={fetchingWeb ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : <PublicIcon />}
            disabled={fetchingWeb}
            onClick={handleFetchWebNews}
            sx={{ fontWeight: 700, textTransform: 'none', px: 1.75, bgcolor: '#7c3aed', '&:hover': { bgcolor: '#6d28d9' } }}
          >
            {fetchingWeb ? 'Fetching Google RSS & AI...' : '🌐 Fetch All News from Net'}
          </Button>

          <Button
            variant="outlined"
            color="primary"
            size="small"
            startIcon={ingesting ? <CircularProgress size={16} /> : <RefreshIcon />}
            disabled={ingesting}
            onClick={handleIngestNews}
            sx={{ fontWeight: 700, textTransform: 'none', px: 1.75 }}
          >
            {ingesting ? 'Crawling Feeds...' : 'Refresh RSS'}
          </Button>
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>{error}</Alert>}
      {webSuccessMsg && <Alert severity="success" sx={{ mb: 3 }} onClose={() => setWebSuccessMsg(null)}>{webSuccessMsg}</Alert>}

      {/* Live AI Web Search Bar for Any Stock */}
      <Paper sx={{ p: 2, mb: 3, borderRadius: 2, border: '1px solid rgba(139, 92, 246, 0.3)', bgcolor: 'rgba(139, 92, 246, 0.04)' }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={7}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
              <AutoAwesomeIcon sx={{ color: '#8b5cf6', fontSize: '1.2rem' }} />
              <Typography variant="subtitle2" fontWeight={800}>
                Live AI Web Crawler & Catalyst Analyzer
              </Typography>
            </Box>
            <Typography variant="caption" color="text.secondary">
              Search real-time Google News India & run multi-channel AI catalyst extraction for any NIFTY 500 or listed stock.
            </Typography>
          </Grid>
          <Grid item xs={12} md={5}>
            <Box component="form" onSubmit={handleAiAnalyzeStock} sx={{ display: 'flex', gap: 1 }}>
              <TextField
                size="small"
                fullWidth
                placeholder="Enter symbol (e.g. RELIANCE, ZOMATO, SBIN)..."
                value={customSymbol}
                onChange={(e) => setCustomSymbol(e.target.value)}
              />
              <Button
                type="submit"
                variant="contained"
                disabled={analyzingSymbol || !customSymbol.trim()}
                sx={{ bgcolor: '#8b5cf6', '&:hover': { bgcolor: '#7c3aed' }, fontWeight: 700, textTransform: 'none', minWidth: 120 }}
              >
                {analyzingSymbol ? <CircularProgress size={18} sx={{ color: '#fff' }} /> : 'AI Analyze'}
              </Button>
            </Box>
          </Grid>
        </Grid>

        {/* AI Insight Card for Analyzed Stock */}
        {stockAiInsight && (
          <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="body1" fontWeight={800} color="#38bdf8">
                  {stockAiInsight.symbol}
                </Typography>
                <Chip
                  size="small"
                  label={`Catalyst Score: ${stockAiInsight.catalyst_score || 50}/100`}
                  color={stockAiInsight.catalyst_score >= 60 ? 'success' : stockAiInsight.catalyst_score <= 40 ? 'error' : 'default'}
                  sx={{ fontWeight: 800 }}
                />
                <Chip
                  size="small"
                  label={stockAiInsight.sentiment || 'NEUTRAL'}
                  variant="outlined"
                  sx={{ fontWeight: 700 }}
                />
              </Box>
              <Typography variant="caption" color="text.secondary">
                Engine: <strong>{stockAiInsight.engine_used || 'Gemini 1.5 Flash / AI NLP'}</strong> • Articles Analyzed: {stockAiInsight.articles_analyzed_count || 0}
              </Typography>
            </Box>

            <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'text.primary', mb: 1 }}>
              "{stockAiInsight.ai_summary || 'No recent material news discovered.'}"
            </Typography>

            {stockAiInsight.transmission_channels && stockAiInsight.transmission_channels.length > 0 && (
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                {stockAiInsight.transmission_channels.map((ch, idx) => (
                  <Chip key={idx} size="small" label={ch} sx={{ fontSize: '0.72rem', bgcolor: 'rgba(255,255,255,0.06)' }} />
                ))}
              </Stack>
            )}
          </Box>
        )}
      </Paper>

      {/* Tabs: Indian News is FRONT AND CENTER at Tab 0 */}
      <Tabs
        value={currentTab}
        onChange={(e, v) => setCurrentTab(v)}
        textColor="primary"
        indicatorColor="primary"
        sx={{
          mb: 3,
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          '& .MuiTab-root': { fontWeight: 700, textTransform: 'none', fontSize: '0.9rem', py: 1.2 }
        }}
      >
        <Tab icon={<NewspaperIcon sx={{ fontSize: 20 }} />} iconPosition="start" label={`Indian Market & Corporate News (${feedTotal || feedArticles.length})`} />
        <Tab icon={<BusinessIcon sx={{ fontSize: 20 }} />} iconPosition="start" label="Indian Sector Trends & Drivers" />
        <Tab icon={<PublicIcon sx={{ fontSize: 20 }} />} iconPosition="start" label="Global Macro Transmission (US Fed, Crude, China)" />
        <Tab icon={<FlashOnIcon sx={{ fontSize: 20 }} />} iconPosition="start" label={`Breaking Clusters (${breakingEvents.length})`} />
      </Tabs>

      {/* ========================================================================= */}
      {/* TAB 0: INDIAN MARKET & CORPORATE NEWS STREAM (PRIMARY DEFAULT VIEW)      */}
      {/* ========================================================================= */}
      {currentTab === 0 && (
        <Box>
          {/* Filters & Quick Search Bar */}
          <Paper sx={{ p: 2, mb: 3, bgcolor: 'background.paper', borderRadius: 2 }}>
            <Grid container spacing={2} alignItems="center">
              {/* Search Keywords */}
              <Grid item xs={12} md={5}>
                <Box component="form" onSubmit={handleSearchSubmit}>
                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Search Indian stocks (e.g. TCS, Reliance, NTPC) or keywords..."
                    value={feedSearch}
                    onChange={(e) => setFeedSearch(e.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                        </InputAdornment>
                      ),
                    }}
                    sx={{
                      '& .MuiInputBase-input': { fontSize: '0.9rem' }
                    }}
                  />
                </Box>
              </Grid>

              {/* Category Selector */}
              <Grid item xs={6} md={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Category</InputLabel>
                  <Select
                    value={feedCategory}
                    label="Category"
                    onChange={(e) => { setFeedCategory(e.target.value); setFeedPage(0); }}
                  >
                    <MenuItem value="">All Indian Categories</MenuItem>
                    <MenuItem value="COMPANY_SPECIFIC">Company Specific</MenuItem>
                    <MenuItem value="FINANCIAL_RESULTS">Quarterly Results & Earnings</MenuItem>
                    <MenuItem value="CORPORATE_ACTION">Corporate Actions & Deals</MenuItem>
                    <MenuItem value="REGULATORY">SEBI & Regulatory</MenuItem>
                    <MenuItem value="INDIAN_MARKET">Indian Market & Indices</MenuItem>
                    <MenuItem value="ECONOMIC_POLICY">Economic Policy</MenuItem>
                    <MenuItem value="COMMODITY">Commodity & Energy</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              {/* Sentiment Selector */}
              <Grid item xs={6} md={2.5}>
                <FormControl fullWidth size="small">
                  <InputLabel>Sentiment</InputLabel>
                  <Select
                    value={feedSentiment}
                    label="Sentiment"
                    onChange={(e) => { setFeedSentiment(e.target.value); setFeedPage(0); }}
                  >
                    <MenuItem value="">All Sentiments</MenuItem>
                    <MenuItem value="POSITIVE">Bullish / Positive</MenuItem>
                    <MenuItem value="NEGATIVE">Bearish / Negative</MenuItem>
                    <MenuItem value="MIXED">Mixed Signals</MenuItem>
                    <MenuItem value="UNCERTAIN">Uncertain</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              {/* Submit Filter Button */}
              <Grid item xs={12} md={1.5}>
                <Button
                  fullWidth
                  variant="outlined"
                  onClick={loadFeed}
                  sx={{ height: 40, textTransform: 'none', fontWeight: 700 }}
                >
                  Apply Filter
                </Button>
              </Grid>
            </Grid>

            {/* Quick Category Filter Pills */}
            <Box sx={{ mt: 2, pt: 1.5, borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ mr: 0.5 }}>
                Quick Filters:
              </Typography>
              <Chip
                label="All News"
                size="small"
                variant={feedCategory === '' ? 'filled' : 'outlined'}
                color={feedCategory === '' ? 'primary' : 'default'}
                onClick={() => { setFeedCategory(''); setFeedPage(0); }}
                sx={{ fontSize: '0.78rem', cursor: 'pointer' }}
              />
              <Chip
                label="Quarterly Results & Earnings"
                size="small"
                variant={feedCategory === 'FINANCIAL_RESULTS' ? 'filled' : 'outlined'}
                color={feedCategory === 'FINANCIAL_RESULTS' ? 'primary' : 'default'}
                onClick={() => { setFeedCategory('FINANCIAL_RESULTS'); setFeedPage(0); }}
                sx={{ fontSize: '0.78rem', cursor: 'pointer' }}
              />
              <Chip
                label="Company Specific"
                size="small"
                variant={feedCategory === 'COMPANY_SPECIFIC' ? 'filled' : 'outlined'}
                color={feedCategory === 'COMPANY_SPECIFIC' ? 'primary' : 'default'}
                onClick={() => { setFeedCategory('COMPANY_SPECIFIC'); setFeedPage(0); }}
                sx={{ fontSize: '0.78rem', cursor: 'pointer' }}
              />
              <Chip
                label="SEBI & Regulatory"
                size="small"
                variant={feedCategory === 'REGULATORY' ? 'filled' : 'outlined'}
                color={feedCategory === 'REGULATORY' ? 'primary' : 'default'}
                onClick={() => { setFeedCategory('REGULATORY'); setFeedPage(0); }}
                sx={{ fontSize: '0.78rem', cursor: 'pointer' }}
              />
              <Chip
                label="Corporate Actions & M&A"
                size="small"
                variant={feedCategory === 'CORPORATE_ACTION' ? 'filled' : 'outlined'}
                color={feedCategory === 'CORPORATE_ACTION' ? 'primary' : 'default'}
                onClick={() => { setFeedCategory('CORPORATE_ACTION'); setFeedPage(0); }}
                sx={{ fontSize: '0.78rem', cursor: 'pointer' }}
              />
              <Chip
                label="Indian Market & Indices"
                size="small"
                variant={feedCategory === 'INDIAN_MARKET' ? 'filled' : 'outlined'}
                color={feedCategory === 'INDIAN_MARKET' ? 'primary' : 'default'}
                onClick={() => { setFeedCategory('INDIAN_MARKET'); setFeedPage(0); }}
                sx={{ fontSize: '0.78rem', cursor: 'pointer' }}
              />
            </Box>
          </Paper>

          {/* News Feed Stream */}
          {feedLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : feedArticles.length === 0 ? (
            <Paper sx={{ p: 6, textAlign: 'center', borderRadius: 2 }}>
              <Typography variant="body1" color="text.secondary">
                No Indian news articles found matching the selected filter criteria.
              </Typography>
              <Button
                variant="outlined"
                size="small"
                onClick={() => { setFeedSearch(''); setFeedCategory(''); setFeedSentiment(''); }}
                sx={{ mt: 2, textTransform: 'none' }}
              >
                Clear All Filters
              </Button>
            </Paper>
          ) : (
            <Stack spacing={2}>
              {feedArticles.map((art) => (
                <Paper
                  key={art.id}
                  variant="outlined"
                  sx={{
                    p: 2.5,
                    borderRadius: 2,
                    bgcolor: 'background.paper',
                    transition: 'all 0.2s ease',
                    borderLeft: art.sentiment === 'POSITIVE'
                      ? '4px solid #10b981'
                      : (art.sentiment === 'NEGATIVE' ? '4px solid #ef4444' : '4px solid rgba(255,255,255,0.1)'),
                    '&:hover': {
                      bgcolor: 'rgba(255, 255, 255, 0.02)',
                      borderColor: 'rgba(255, 255, 255, 0.18)'
                    }
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1, gap: 1.5, flexWrap: 'wrap' }}>
                    <Box sx={{ flex: 1 }}>
                      <Link
                        href={art.source_url}
                        target="_blank"
                        rel="noopener"
                        sx={{
                          color: '#F8FAFC',
                          fontWeight: 700,
                          fontSize: '1.025rem',
                          lineHeight: 1.4,
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 0.75,
                          '&:hover': { color: 'primary.light', textDecoration: 'underline' }
                        }}
                      >
                        {art.headline}
                        <OpenInNewIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
                      </Link>
                    </Box>

                    <Stack direction="row" spacing={1} alignItems="center" flexShrink={0}>
                      <NewsSentimentBadge sentiment={art.sentiment} score={art.sentiment_score} />
                      <NewsImportanceBadge importance={art.importance_score} freshness={art.freshness_status} />
                    </Stack>
                  </Box>

                  {/* Summary */}
                  {art.summary && (
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, lineHeight: 1.55 }}>
                      {art.summary}
                    </Typography>
                  )}

                  {/* Metadata Footer: Source, Published Date, Category, Mapped Stocks */}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1, borderTop: '1px solid rgba(255,255,255,0.06)', flexWrap: 'wrap', gap: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                      <Chip
                        label={art.source_name || art.source_id}
                        size="small"
                        sx={{ fontWeight: 700, fontSize: '0.75rem', bgcolor: 'rgba(56, 189, 248, 0.1)', color: '#38bdf8' }}
                      />
                      <Chip
                        label={art.category.replace('_', ' ')}
                        size="small"
                        variant="outlined"
                        sx={{ fontSize: '0.75rem' }}
                      />
                      <Typography variant="caption" color="text.secondary">
                        Published: <strong>{new Date(art.published_at).toLocaleString()}</strong>
                      </Typography>
                    </Box>

                    {/* Mapped Indian Stocks */}
                    {art.mapped_symbols && art.mapped_symbols.length > 0 && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>
                          Tagged Stocks:
                        </Typography>
                        {art.mapped_symbols.map((sym, sIdx) => (
                          <Chip
                            key={sIdx}
                            label={sym}
                            size="small"
                            onClick={() => onSelectStock && onSelectStock(sym)}
                            deleteIcon={<ArrowForwardIcon sx={{ fontSize: 12 }} />}
                            onDelete={() => onSelectStock && onSelectStock(sym)}
                            sx={{
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              cursor: onSelectStock ? 'pointer' : 'default',
                              bgcolor: 'rgba(16, 185, 129, 0.12)',
                              color: '#34d399',
                              border: '1px solid rgba(16, 185, 129, 0.3)'
                            }}
                          />
                        ))}
                      </Box>
                    )}
                  </Box>
                </Paper>
              ))}

              {/* Pagination */}
              <Paper sx={{ mt: 2, borderRadius: 2 }}>
                <TablePagination
                  component="div"
                  count={feedTotal}
                  page={feedPage}
                  onPageChange={(e, newPage) => setFeedPage(newPage)}
                  rowsPerPage={feedLimit}
                  onRowsPerPageChange={(e) => { setFeedLimit(parseInt(e.target.value, 10)); setFeedPage(0); }}
                  rowsPerPageOptions={[10, 15, 25, 50]}
                />
              </Paper>
            </Stack>
          )}
        </Box>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: INDIAN SECTOR TRENDS & DRIVERS                                     */}
      {/* ========================================================================= */}
      {currentTab === 1 && (
        <Box>
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              Indian Equities Sector Sentiment & Catalyst Matrix
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Aggregated sector sentiment derived from real-time company disclosures and industry policy changes.
            </Typography>
          </Box>

          <Grid container spacing={2.5}>
            {sectorTrends.map((st, idx) => {
              const isNetPos = st.net_sentiment > 0.05;
              const isNetNeg = st.net_sentiment < -0.05;
              const cardColor = isNetPos ? '#10b981' : (isNetNeg ? '#ef4444' : '#94a3b8');

              return (
                <Grid item xs={12} md={6} lg={4} key={idx}>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 2.5,
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      borderRadius: 2,
                      borderLeft: `4px solid ${cardColor}`
                    }}
                  >
                    <Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Typography variant="h6" fontWeight={800} fontSize="1.05rem">
                          {st.sector}
                        </Typography>
                        <Chip
                          label={isNetPos ? 'Bullish' : (isNetNeg ? 'Bearish' : 'Neutral')}
                          size="small"
                          sx={{
                            fontWeight: 700,
                            color: cardColor,
                            bgcolor: `${cardColor}15`,
                            border: `1px solid ${cardColor}30`,
                            fontSize: '0.75rem'
                          }}
                        />
                      </Box>

                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5, minHeight: 36, fontSize: '0.825rem' }}>
                        <strong>Top Catalyst Driver:</strong> {st.top_driver}
                      </Typography>

                      <Stack direction="row" spacing={1.5} sx={{ mb: 2 }}>
                        <Typography variant="caption" color="#10b981" sx={{ fontSize: '0.825rem' }}>
                          Positive: <strong>{st.positive_count}</strong>
                        </Typography>
                        <Typography variant="caption" color="#ef4444" sx={{ fontSize: '0.825rem' }}>
                          Negative: <strong>{st.negative_count}</strong>
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.825rem' }}>
                          Neutral: <strong>{st.neutral_count}</strong>
                        </Typography>
                      </Stack>
                    </Box>

                    {st.affected_stocks && st.affected_stocks.length > 0 && (
                      <Box sx={{ pt: 1.5, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
                          Key Monitored Constituents:
                        </Typography>
                        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                          {st.affected_stocks.map((sym, sIdx) => (
                            <Chip
                              key={sIdx}
                              label={sym}
                              size="small"
                              onClick={() => onSelectStock && onSelectStock(sym)}
                              sx={{ fontSize: '0.75rem', cursor: onSelectStock ? 'pointer' : 'default', fontWeight: 700 }}
                            />
                          ))}
                        </Stack>
                      </Box>
                    )}
                  </Paper>
                </Grid>
              );
            })}
          </Grid>
        </Box>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: GLOBAL MACRO TRANSMISSION TO INDIA                                 */}
      {/* ========================================================================= */}
      {currentTab === 2 && (
        <Box>
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              Global Macro & Geopolitical Transmission Channels to Indian Markets
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Detailed empirical evaluation of US Federal Reserve policy, Crude Oil, China Stimulus, and Indian Infrastructure Capex.
            </Typography>
          </Box>

          {globalEvents.map((evt) => (
            <GlobalEventCard
              key={evt.id}
              event={evt}
              onSelectStock={onSelectStock}
            />
          ))}
        </Box>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: BREAKING EVENT CLUSTERS                                            */}
      {/* ========================================================================= */}
      {currentTab === 3 && (
        <Box>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>
            Clustered Breaking News & Corporate Developments
          </Typography>

          {breakingEvents.length === 0 ? (
            <Paper sx={{ p: 4, textAlign: 'center', borderRadius: 2 }}>
              <Typography variant="body2" color="text.secondary">
                No active breaking event clusters currently recorded.
              </Typography>
            </Paper>
          ) : (
            <Grid container spacing={2}>
              {breakingEvents.map((evt) => (
                <Grid item xs={12} key={evt.id}>
                  <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Chip label="CLUSTER" size="small" color="secondary" sx={{ fontWeight: 800, fontSize: '0.725rem' }} />
                        <Typography variant="subtitle1" fontWeight={700}>
                          {evt.title}
                        </Typography>
                      </Box>
                      <Chip label={`${evt.article_count} Sources`} size="small" variant="outlined" sx={{ fontSize: '0.78rem' }} />
                    </Box>

                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5, fontSize: '0.825rem' }}>
                      Category: <strong>{evt.event_category}</strong> • Last Updated: <strong>{new Date(evt.last_updated_at).toLocaleString()}</strong>
                    </Typography>

                    {evt.articles && evt.articles.length > 0 && (
                      <Stack spacing={1}>
                        {evt.articles.map((art) => (
                          <Paper key={art.id} variant="outlined" sx={{ p: 1.5, bgcolor: 'rgba(255,255,255,0.02)' }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                              <Typography variant="body2" fontWeight={600}>
                                {art.headline}
                              </Typography>
                              <NewsSentimentBadge sentiment={art.sentiment} score={art.sentiment_score} />
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.8rem' }}>
                                Source: {art.source_name || art.source_id}
                              </Typography>
                              <Link href={art.source_url} target="_blank" rel="noopener" sx={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                Original Article <OpenInNewIcon sx={{ fontSize: 13 }} />
                              </Link>
                            </Box>
                          </Paper>
                        ))}
                      </Stack>
                    )}
                  </Paper>
                </Grid>
              ))}
            </Grid>
          )}
        </Box>
      )}
    </Box>
  );
};

export default NewsDashboardPage;
