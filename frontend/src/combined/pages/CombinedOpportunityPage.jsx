import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Paper, Grid, Card, CardContent, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow,
  Button, TextField, InputAdornment, FormControl, InputLabel,
  Select, MenuItem, Chip, CircularProgress, Alert, Tooltip,
  Pagination, Stack, Divider, IconButton
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import TuneIcon from '@mui/icons-material/Tune';
import SearchIcon from '@mui/icons-material/Search';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import ShieldIcon from '@mui/icons-material/Shield';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import VerifiedIcon from '@mui/icons-material/Verified';
import PublicIcon from '@mui/icons-material/Public';
import FilterAltIcon from '@mui/icons-material/FilterAlt';

import { combinedApi } from '../api/combinedClient';
import CombinedScoreBadge from '../components/CombinedScoreBadge';
import RiskBadge from '../components/RiskBadge';
import ConfidencePill from '../components/ConfidencePill';
import WeightsConfigModal from '../components/WeightsConfigModal';
import StockCombinedDetailModal from '../components/StockCombinedDetailModal';

export const CombinedOpportunityPage = ({ onSelectStock }) => {
  const [loading, setLoading] = useState(true);
  const [runningScan, setRunningScan] = useState(false);
  const [error, setError] = useState(null);

  // Data state
  const [runSummary, setRunSummary] = useState(null);
  const [results, setResults] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Filters
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [classificationFilter, setClassificationFilter] = useState('ALL');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [minConfidenceFilter, setMinConfidenceFilter] = useState('');
  const [onlyActionable, setOnlyActionable] = useState(true); // Default to Actionable Only to avoid 490 empty rows
  const [searchQuery, setSearchQuery] = useState('');
  const [syncingLiveNews, setSyncingLiveNews] = useState(false);

  // Modals
  const [configOpen, setConfigOpen] = useState(false);
  const [activeConfig, setActiveConfig] = useState(null);
  const [selectedStockForDetail, setSelectedStockForDetail] = useState(null);

  const fetchRunAndResults = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        limit,
        classification: classificationFilter !== 'ALL' ? classificationFilter : undefined,
        risk_category: riskFilter !== 'ALL' ? riskFilter : undefined,
        min_confidence: minConfidenceFilter ? Number(minConfidenceFilter) : undefined,
        only_actionable: onlyActionable ? true : undefined,
        search: searchQuery.trim() || undefined
      };

      const res = await combinedApi.getResults(params);
      setResults(res.results || []);
      setTotalPages(res.pages || 1);
      setTotalCount(res.total || 0);
      if (res.run_summary) {
        setRunSummary(res.run_summary);
      }
    } catch (err) {
      console.error('Error fetching combined opportunities:', err);
      setError('Failed to fetch combined research results. Please ensure the backend is running and click retry.');
    } finally {
      setLoading(false);
    }
  };

  const loadConfig = async () => {
    try {
      const cfg = await combinedApi.getConfig();
      setActiveConfig(cfg);
    } catch (e) {
      console.warn('Could not load config:', e);
    }
  };

  useEffect(() => {
    fetchRunAndResults();
    loadConfig();
  }, [page, limit, classificationFilter, riskFilter, minConfidenceFilter, onlyActionable]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchRunAndResults();
  };

  const handleTriggerRun = async () => {
    setRunningScan(true);
    try {
      const newRun = await combinedApi.triggerRun({ strategy_type: 'SWING' });
      setRunSummary(newRun);
      setPage(1);
      await fetchRunAndResults();
    } catch (err) {
      setError('Failed to trigger combined analysis run.');
    } finally {
      setRunningScan(false);
    }
  };

  const handleSyncLiveNews = async () => {
    setSyncingLiveNews(true);
    try {
      await combinedApi.syncLiveNewsAndRecalculate();
      setPage(1);
      await fetchRunAndResults();
    } catch (err) {
      setError('Failed to fetch live web news & calculate catalysts.');
    } finally {
      setSyncingLiveNews(false);
    }
  };

  const handleSaveConfig = async (newWeights) => {
    await combinedApi.updateConfig(newWeights);
    await loadConfig();
    await fetchRunAndResults();
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Title & Top Action Bar */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AutoAwesomeIcon sx={{ color: '#8b5cf6' }} />
            Combined AI Filtering & Opportunity Engine
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Multi-dimensional quantitative synthesis across Technical, Fundamental, News, and Institutional Flow with independent risk scoring.
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            color="secondary"
            startIcon={syncingLiveNews ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : <PublicIcon />}
            onClick={handleSyncLiveNews}
            disabled={syncingLiveNews}
            sx={{ textTransform: 'none', fontWeight: 700, bgcolor: '#7c3aed', '&:hover': { bgcolor: '#6d28d9' } }}
          >
            {syncingLiveNews ? 'Fetching Live News & AI Catalysts...' : '🌐 Fetch Live News & AI Catalysts'}
          </Button>

          <Button
            variant="outlined"
            startIcon={<TuneIcon />}
            onClick={() => setConfigOpen(true)}
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            Scoring Weights ({activeConfig ? `v${activeConfig.version}` : 'Config'})
          </Button>

          <Button
            variant="contained"
            color="primary"
            startIcon={<PlayArrowIcon />}
            onClick={handleTriggerRun}
            disabled={runningScan}
            sx={{ textTransform: 'none', fontWeight: 700 }}
          >
            {runningScan ? 'Synthesizing...' : 'Run Opportunity Scan'}
          </Button>
        </Box>
      </Box>

      {/* Latest Run Status Banner */}
      {runSummary && (
        <Paper sx={{ p: 2, mb: 3, borderRadius: 2, bgcolor: 'rgba(255, 255, 255, 0.02)', border: '1px solid divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Chip
              size="small"
              label={runSummary.status}
              color={runSummary.status === 'COMPLETED' ? 'success' : 'warning'}
              variant="outlined"
              sx={{ fontWeight: 700 }}
            />
            <Typography variant="caption" color="text.secondary">
              Run Snapshot: <strong>{runSummary.run_uuid}</strong> • Date: {runSummary.run_date} • Completed: {runSummary.completed_at ? new Date(runSummary.completed_at).toLocaleTimeString() : 'In Progress'}
            </Typography>
          </Box>
          <Typography variant="caption" color="text.secondary">
            Engine Version: <strong>{runSummary.engine_version}</strong> • Config: v{runSummary.config_version}
          </Typography>
        </Paper>
      )}

      {/* KPI Overview Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={4} md={2}>
          <Card sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)', border: '1px solid divider', borderRadius: 2 }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary">Total Analysed</Typography>
              <Typography variant="h5" fontWeight={800}>
                {runSummary ? runSummary.total_stocks : totalCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={4} md={2}>
          <Card sx={{ bgcolor: 'rgba(56, 189, 248, 0.05)', border: '1px solid rgba(56, 189, 248, 0.2)', borderRadius: 2 }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary">Eligible Stocks</Typography>
              <Typography variant="h5" fontWeight={800} color="#38bdf8">
                {runSummary ? runSummary.eligible_stocks : '—'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={4} md={2}>
          <Card sx={{ bgcolor: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 2 }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary">Bullish Opportunities</Typography>
              <Typography variant="h5" fontWeight={800} color="#10b981">
                {runSummary ? runSummary.bullish_count : '—'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={4} md={2}>
          <Card sx={{ bgcolor: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 2 }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary">Bearish Opportunities</Typography>
              <Typography variant="h5" fontWeight={800} color="#ef4444">
                {runSummary ? runSummary.bearish_count : '—'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={4} md={2}>
          <Card sx={{ bgcolor: 'rgba(245, 158, 11, 0.05)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: 2 }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary">High-Risk / Pledges</Typography>
              <Typography variant="h5" fontWeight={800} color="#f59e0b">
                {runSummary ? runSummary.high_risk_count : '—'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={4} md={2}>
          <Card sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)', border: '1px solid divider', borderRadius: 2 }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary">Insufficient Data</Typography>
              <Typography variant="h5" fontWeight={800} color="text.secondary">
                {runSummary ? runSummary.insufficient_data_count : '—'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Filter Toolbar */}
      <Paper sx={{ p: 2, mb: 3, borderRadius: 2, border: '1px solid divider', display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <Box component="form" onSubmit={handleSearchSubmit} sx={{ flex: 1, minWidth: 240 }}>
          <TextField
            size="small"
            fullWidth
            placeholder="Search by Symbol, Company, or Sector..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                </InputAdornment>
              )
            }}
          />
        </Box>

        <FormControl size="small" sx={{ minWidth: 220 }}>
          <InputLabel>Classification & News</InputLabel>
          <Select
            value={classificationFilter}
            label="Classification & News"
            onChange={(e) => { setClassificationFilter(e.target.value); setPage(1); }}
          >
            <MenuItem value="ALL">All Classifications</MenuItem>
            <MenuItem value="BULLISH">Bullish Opportunities</MenuItem>
            <MenuItem value="BEARISH">Bearish Opportunities</MenuItem>
            <MenuItem value="NEUTRAL">Neutral / Balanced</MenuItem>
            <Divider sx={{ my: 0.5 }} />
            <MenuItem value="HIGH_NEWS_CATALYST">🔥 High News Catalyst (Sort by News)</MenuItem>
            <MenuItem value="BULLISH_NEWS">📈 Bullish News / Sentiment</MenuItem>
            <MenuItem value="BEARISH_NEWS">📉 Bearish News / Sentiment</MenuItem>
            <MenuItem value="NEWS_LEVEL">📰 Sort by News Level</MenuItem>
            <Divider sx={{ my: 0.5 }} />
            <MenuItem value="INSUFFICIENT_EVIDENCE">Insufficient Evidence</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Risk Category</InputLabel>
          <Select
            value={riskFilter}
            label="Risk Category"
            onChange={(e) => { setRiskFilter(e.target.value); setPage(1); }}
          >
            <MenuItem value="ALL">All Risk Levels</MenuItem>
            <MenuItem value="LOW">Low Risk</MenuItem>
            <MenuItem value="MODERATE">Moderate Risk</MenuItem>
            <MenuItem value="HIGH">High Risk</MenuItem>
            <MenuItem value="VERY_HIGH">Very High Risk</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>Min Confidence</InputLabel>
          <Select
            value={minConfidenceFilter}
            label="Min Confidence"
            onChange={(e) => { setMinConfidenceFilter(e.target.value); setPage(1); }}
          >
            <MenuItem value="">Any Confidence</MenuItem>
            <MenuItem value="75">High (≥75%)</MenuItem>
            <MenuItem value="50">Medium (≥50%)</MenuItem>
            <MenuItem value="40">Acceptable (≥40%)</MenuItem>
          </Select>
        </FormControl>

        <Chip
          icon={<FilterAltIcon />}
          label={onlyActionable ? "Actionable Only (Hiding Incomplete)" : "Showing All 500 Stocks"}
          color={onlyActionable ? "primary" : "default"}
          variant={onlyActionable ? "filled" : "outlined"}
          onClick={() => { setOnlyActionable(!onlyActionable); setPage(1); }}
          sx={{ fontWeight: 700, cursor: 'pointer', height: 38, px: 1 }}
        />
      </Paper>

      {/* Main Paginated Results Table */}
      {loading ? (
        <Box sx={{ p: 6, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <CircularProgress />
          <Typography variant="body2" sx={{ mt: 2 }} color="text.secondary">
            Loading combined opportunity rankings and multi-pillar scores...
          </Typography>
        </Box>
      ) : error ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={fetchRunAndResults} sx={{ fontWeight: 700 }}>
              Retry Connection
            </Button>
          }
          sx={{ mb: 3 }}
        >
          {error}
        </Alert>
      ) : (
        <Paper sx={{ borderRadius: 2, border: '1px solid divider', overflow: 'hidden' }}>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255, 255, 255, 0.04)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Rank & Stock</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Sector</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Combined Score</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Technical</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Fundamental</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>News</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Ownership</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Sector</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Risk Score</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Data Confidence</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Classification</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {results.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} align="center" sx={{ py: 5, color: 'text.secondary', fontSize: '0.95rem' }}>
                      No stocks matched the selected filter criteria.
                    </TableCell>
                  </TableRow>
                ) : (
                  results.map((row) => (
                    <TableRow key={row.symbol} hover>
                      {/* Rank & Symbol */}
                      <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          {row.opportunity_rank ? (
                            <Chip size="small" label={`#${row.opportunity_rank}`} sx={{ fontSize: '0.75rem', height: 22, bgcolor: 'rgba(255,255,255,0.06)' }} />
                          ) : (
                            <Chip size="small" label="—" sx={{ fontSize: '0.75rem', height: 22 }} />
                          )}
                          <Box>
                            <Typography variant="body2" fontWeight={800} color="#38bdf8" sx={{ fontSize: '0.925rem' }}>
                              {row.symbol}
                            </Typography>
                            {row.company_name && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.75rem' }}>
                                {row.company_name}
                              </Typography>
                            )}
                          </Box>
                        </Box>
                      </TableCell>

                      {/* Sector */}
                      <TableCell sx={{ fontSize: '0.875rem' }}>
                        {row.sector || '—'}
                      </TableCell>

                      {/* Combined Score */}
                      <TableCell align="center">
                        <CombinedScoreBadge score={row.combined_score} classification={row.classification} size="small" />
                      </TableCell>

                      {/* Tech Score */}
                      <TableCell align="center" sx={{ fontSize: '0.875rem', fontWeight: 600 }}>
                        {row.technical_score !== null ? `${Number(row.technical_score).toFixed(0)}` : '—'}
                      </TableCell>

                      {/* Fund Score */}
                      <TableCell align="center" sx={{ fontSize: '0.875rem', fontWeight: 600 }}>
                        {row.fundamental_score !== null ? `${Number(row.fundamental_score).toFixed(0)}` : '—'}
                      </TableCell>

                      {/* News Score with Hover Tooltip */}
                      <TableCell align="center" sx={{ fontSize: '0.875rem', fontWeight: 600 }}>
                        <Tooltip
                          arrow
                          placement="top"
                          componentsProps={{
                            tooltip: {
                              sx: {
                                bgcolor: '#1e293b',
                                color: '#f8fafc',
                                border: '1px solid rgba(255,255,255,0.15)',
                                boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
                                p: 1.5,
                                maxWidth: 380,
                                borderRadius: 2
                              }
                            }
                          }}
                          title={
                            <Box>
                              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1, pb: 0.5, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                                <Typography variant="subtitle2" fontWeight={800} color="#38bdf8">
                                  📰 Live News & AI Catalysts ({row.symbol})
                                </Typography>
                                <Chip
                                  size="small"
                                  label={`Score: ${row.news_score !== null ? Number(row.news_score).toFixed(0) : '—'}/100`}
                                  color={row.news_score >= 60 ? 'success' : row.news_score <= 40 ? 'error' : 'default'}
                                  sx={{ height: 18, fontSize: '0.68rem', fontWeight: 800 }}
                                />
                              </Box>

                              {row.latest_news_items && row.latest_news_items.length > 0 ? (
                                row.latest_news_items.map((news, idx) => (
                                  <Box key={idx} sx={{ mb: 1, pb: 0.75, borderBottom: idx < row.latest_news_items.length - 1 ? '1px dashed rgba(255,255,255,0.1)' : 'none' }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.3 }}>
                                      <Chip
                                        size="small"
                                        label={news.sentiment || 'NEUTRAL'}
                                        color={news.sentiment === 'POSITIVE' ? 'success' : (news.sentiment === 'NEGATIVE' ? 'error' : 'default')}
                                        sx={{ height: 16, fontSize: '0.62rem', fontWeight: 700 }}
                                      />
                                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                                        {news.source_name || 'Market Feed'} • {news.published_at || 'Recent'}
                                      </Typography>
                                    </Box>
                                    <Typography variant="caption" fontWeight={700} sx={{ display: 'block', color: '#fff', lineHeight: 1.35 }}>
                                      {news.headline}
                                    </Typography>
                                    {news.transmission_channel && (
                                      <Typography variant="caption" color="#a78bfa" sx={{ display: 'block', fontSize: '0.68rem', mt: 0.2 }}>
                                        ⚡ Catalyst Channel: {news.transmission_channel}
                                      </Typography>
                                    )}
                                  </Box>
                                ))
                              ) : row.latest_news_headline ? (
                                <Box>
                                  <Typography variant="caption" fontWeight={700} sx={{ display: 'block', color: '#fff' }}>
                                    {row.latest_news_headline}
                                  </Typography>
                                  {row.key_catalysts && row.key_catalysts.length > 0 && (
                                    <Typography variant="caption" color="#a78bfa" sx={{ display: 'block', fontSize: '0.68rem', mt: 0.5 }}>
                                      ⚡ Catalyst: {row.key_catalysts[0]}
                                    </Typography>
                                  )}
                                </Box>
                              ) : (
                                <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                                  No breaking single-stock headlines indexed yet. News score incorporates sector and macroeconomic sentiment. Click "Deep Dive" for complete analysis.
                                </Typography>
                              )}
                            </Box>
                          }
                        >
                          <Box sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 0.5,
                            cursor: 'pointer',
                            px: 1,
                            py: 0.25,
                            borderRadius: 1,
                            bgcolor: row.news_score >= 65 ? 'rgba(16, 185, 129, 0.1)' : (row.news_score <= 40 ? 'rgba(239, 68, 68, 0.1)' : 'transparent'),
                            '&:hover': { bgcolor: 'rgba(56, 189, 248, 0.15)' }
                          }}>
                            <Typography variant="body2" fontWeight={700} sx={{ color: row.news_score >= 65 ? '#10b981' : (row.news_score <= 40 ? '#ef4444' : 'text.primary') }}>
                              {row.news_score !== null ? `${Number(row.news_score).toFixed(0)}` : '—'}
                            </Typography>
                            {row.latest_news_items && row.latest_news_items.length > 0 && (
                              <Chip size="small" label="News" sx={{ height: 16, fontSize: '0.62rem', px: 0.2, bgcolor: 'rgba(56, 189, 248, 0.2)', color: '#38bdf8', fontWeight: 800 }} />
                            )}
                          </Box>
                        </Tooltip>
                      </TableCell>

                      {/* Ownership Score */}
                      <TableCell align="center" sx={{ fontSize: '0.875rem', fontWeight: 600 }}>
                        {row.ownership_score !== null ? `${Number(row.ownership_score).toFixed(0)}` : '—'}
                      </TableCell>

                      {/* Sector Status (N/A) */}
                      <TableCell align="center">
                        <Chip size="small" label="N/A" variant="outlined" sx={{ fontSize: '0.75rem', height: 22, color: 'text.secondary' }} />
                      </TableCell>

                      {/* Risk Score */}
                      <TableCell align="center">
                        <RiskBadge riskScore={row.risk_score} riskCategory={row.risk_category} size="small" />
                      </TableCell>

                      {/* Data Confidence */}
                      <TableCell align="center">
                        <ConfidencePill confidenceScore={row.confidence_score} confidenceCategory={row.confidence_category} completenessPct={row.completeness_pct} size="small" />
                      </TableCell>

                      {/* Classification Badge */}
                      <TableCell align="center">
                        <Chip
                          size="small"
                          label={row.classification}
                          color={row.classification === 'BULLISH' ? 'success' : row.classification === 'BEARISH' ? 'error' : 'default'}
                          variant="outlined"
                          sx={{ fontSize: '0.78rem', fontWeight: 700 }}
                        />
                      </TableCell>

                      {/* Actions */}
                      <TableCell align="center">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => setSelectedStockForDetail(row.symbol)}
                          sx={{ fontSize: '0.8rem', textTransform: 'none', py: 0.35, px: 1.2 }}
                        >
                          Deep-Dive
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>

          {/* Pagination Footer */}
          <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid divider', flexWrap: 'wrap', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Showing {totalCount > 0 ? (page - 1) * limit + 1 : 0} - {Math.min(page * limit, totalCount)} of {totalCount} stocks
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="caption" color="text.secondary">Per page:</Typography>
                <Select
                  size="small"
                  value={limit}
                  onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                  sx={{ height: 28, fontSize: '0.75rem' }}
                >
                  <MenuItem value={25}>25</MenuItem>
                  <MenuItem value={50}>50</MenuItem>
                  <MenuItem value={100}>100</MenuItem>
                  <MenuItem value={250}>250</MenuItem>
                  <MenuItem value={500}>All (500)</MenuItem>
                </Select>
              </Box>
            </Box>

            <Pagination
              count={totalPages}
              page={page}
              onChange={(e, val) => setPage(val)}
              color="primary"
              size="small"
            />
          </Box>
        </Paper>
      )}

      {/* Weights Configuration Modal */}
      <WeightsConfigModal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        currentConfig={activeConfig}
        onSave={handleSaveConfig}
      />

      {/* Stock Combined Detail Modal */}
      <StockCombinedDetailModal
        open={Boolean(selectedStockForDetail)}
        onClose={() => setSelectedStockForDetail(null)}
        symbol={selectedStockForDetail}
        onNavigateToStockDetail={onSelectStock}
      />
    </Box>
  );
};

export default CombinedOpportunityPage;

