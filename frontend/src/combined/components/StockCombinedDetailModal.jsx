import React, { useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button,
  Grid, Typography, Box, Paper, Chip, Divider, CircularProgress,
  Alert, Stack, LinearProgress
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import ShieldIcon from '@mui/icons-material/Shield';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CloseIcon from '@mui/icons-material/Close';
import NewspaperIcon from '@mui/icons-material/Newspaper';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import PublicIcon from '@mui/icons-material/Public';

import CombinedScoreBadge from './CombinedScoreBadge';
import RiskBadge from './RiskBadge';
import ConfidencePill from './ConfidencePill';
import { combinedApi } from '../api/combinedClient';
import { newsApi } from '../../news/api/newsClient';

export const StockCombinedDetailModal = ({ open, onClose, symbol, onNavigateToStockDetail }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fetchingStockNews, setFetchingStockNews] = useState(false);
  const [error, setError] = useState(null);

  const loadStockDetail = () => {
    if (symbol) {
      setLoading(true);
      setError(null);
      combinedApi.getStockDetail(symbol)
        .then((res) => setData(res))
        .catch((err) => {
          console.error('Failed to load stock combined detail:', err);
          setError('Unable to load combined research dossier.');
        })
        .finally(() => setLoading(false));
    }
  };

  useEffect(() => {
    if (open && symbol) {
      loadStockDetail();
    }
  }, [open, symbol]);

  const handleFetchLiveStockNews = async () => {
    if (!symbol) return;
    setFetchingStockNews(true);
    try {
      await newsApi.aiAnalyzeStock(symbol);
      loadStockDetail();
    } catch (e) {
      console.warn('Failed to fetch live stock news:', e);
    } finally {
      setFetchingStockNews(false);
    }
  };

  if (!open) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1 }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Typography variant="h5" fontWeight={800} color="#38bdf8">
              {symbol}
            </Typography>
            {data && <CombinedScoreBadge score={data.combined_score} classification={data.classification} />}
            {data && <RiskBadge riskScore={data.risk_score} riskCategory={data.risk_category} />}
            {data && <ConfidencePill confidenceScore={data.confidence_score} confidenceCategory={data.confidence_category} completenessPct={data.completeness_pct} />}
          </Box>
          {data && (
            <Typography variant="caption" color="text.secondary">
              {data.company_name} • {data.sector || 'EQUITY'} • Evaluated as of {data.as_of_date} (Rank #{data.opportunity_rank || '—'})
            </Typography>
          )}
        </Box>
        <Button size="small" onClick={onClose} sx={{ minWidth: 32 }}>
          <CloseIcon fontSize="small" />
        </Button>
      </DialogTitle>

      <DialogContent dividers>
        {loading ? (
          <Box sx={{ p: 6, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <CircularProgress />
            <Typography variant="body2" sx={{ mt: 2 }} color="text.secondary">
              Compiling multi-module research dossier and invalidation hypotheses...
            </Typography>
          </Box>
        ) : error || !data ? (
          <Alert severity="error">{error || 'No research data available.'}</Alert>
        ) : (
          <Box>
            {/* 1. Dimension Score Cards (Active vs Effective Weights) */}
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
              Multi-Dimensional Research Breakdown (Disclosed Weights)
            </Typography>

            <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
              {/* Technical */}
              <Grid item xs={6} sm={2.4}>
                <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'rgba(56, 189, 248, 0.05)', border: '1px solid rgba(56, 189, 248, 0.2)', borderRadius: 2 }}>
                  <Typography variant="caption" color="text.secondary">Technical (30%)</Typography>
                  <Typography variant="h6" fontWeight={800} color="#38bdf8">
                    {data.technical_score !== null ? `${Number(data.technical_score).toFixed(0)}` : 'N/A'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.78rem' }}>
                    Eff: {data.effective_weights?.technical ? `${(data.effective_weights.technical * 100).toFixed(0)}%` : '0%'}
                  </Typography>
                </Paper>
              </Grid>

              {/* Fundamental */}
              <Grid item xs={6} sm={2.4}>
                <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: 2 }}>
                  <Typography variant="caption" color="text.secondary">Fundamental (30%)</Typography>
                  <Typography variant="h6" fontWeight={800} color="#10b981">
                    {data.fundamental_score !== null ? `${Number(data.fundamental_score).toFixed(0)}` : 'N/A'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.78rem' }}>
                    Eff: {data.effective_weights?.fundamental ? `${(data.effective_weights.fundamental * 100).toFixed(0)}%` : '0%'}
                  </Typography>
                </Paper>
              </Grid>

              {/* News */}
              <Grid item xs={6} sm={2.4}>
                <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'rgba(245, 158, 11, 0.05)', border: '1px solid rgba(245, 158, 11, 0.2)', borderRadius: 2 }}>
                  <Typography variant="caption" color="text.secondary">News & Catalysts (20%)</Typography>
                  <Typography variant="h6" fontWeight={800} color="#f59e0b">
                    {data.news_score !== null ? `${Number(data.news_score).toFixed(0)}` : 'N/A'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.78rem' }}>
                    Eff: {data.effective_weights?.news ? `${(data.effective_weights.news * 100).toFixed(0)}%` : '0%'}
                  </Typography>
                </Paper>
              </Grid>

              {/* Ownership */}
              <Grid item xs={6} sm={2.4}>
                <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'rgba(139, 92, 246, 0.05)', border: '1px solid rgba(139, 92, 246, 0.2)', borderRadius: 2 }}>
                  <Typography variant="caption" color="text.secondary">Ownership & Flow (20%)</Typography>
                  <Typography variant="h6" fontWeight={800} color="#8b5cf6">
                    {data.ownership_score !== null ? `${Number(data.ownership_score).toFixed(0)}` : 'N/A'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.78rem' }}>
                    Eff: {data.effective_weights?.ownership ? `${(data.effective_weights.ownership * 100).toFixed(0)}%` : '0%'}
                  </Typography>
                </Paper>
              </Grid>

              {/* Sector (Deferred) */}
              <Grid item xs={12} sm={2.4}>
                <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'rgba(255, 255, 255, 0.02)', border: '1px dashed rgba(255, 255, 255, 0.15)', borderRadius: 2 }}>
                  <Typography variant="caption" color="text.secondary">Sector Analysis (0%)</Typography>
                  <Typography variant="body2" fontWeight={700} color="text.secondary" sx={{ mt: 0.5 }}>
                    Not Available
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.78rem' }}>
                    Part 5 Pending
                  </Typography>
                </Paper>
              </Grid>
            </Grid>

            {/* Correlation Dampening Alert if applied */}
            {data.correlation_penalty > 0 && (
              <Alert severity="info" sx={{ mb: 2.5, py: 0.5 }}>
                <Typography variant="caption" fontWeight={700}>
                  Correlation Dampening Applied (-{data.correlation_penalty.toFixed(1)} pts):
                </Typography>
                {data.correlation_notes?.map((n, idx) => (
                  <Typography key={idx} variant="caption" sx={{ display: 'block' }}>
                    • {n}
                  </Typography>
                ))}
              </Alert>
            )}

            {/* 2. Structured AI Research Conclusion */}
            <Paper sx={{ p: 2, mb: 2.5, bgcolor: 'rgba(255, 255, 255, 0.02)', border: '1px solid divider', borderRadius: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <AutoAwesomeIcon fontSize="small" sx={{ color: '#8b5cf6' }} />
                <Typography variant="subtitle2" fontWeight={700}>
                  AI Research Synthesis Thesis
                </Typography>
              </Box>
              <Typography variant="body2" sx={{ lineHeight: 1.6, color: 'text.primary' }}>
                {data.ai_summary}
              </Typography>
            </Paper>

            {/* 3. Invalidation Conditions (Mandatory Section 13) */}
            <Paper sx={{ p: 2, mb: 2.5, bgcolor: 'rgba(245, 158, 11, 0.03)', border: '1px solid rgba(245, 158, 11, 0.2)', borderRadius: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <WarningAmberIcon fontSize="small" sx={{ color: '#f59e0b' }} />
                <Typography variant="subtitle2" fontWeight={700} color="#f59e0b">
                  Thesis Invalidation Criteria (What Would Disprove This Outlook)
                </Typography>
              </Box>
              <Stack spacing={0.75}>
                {data.invalidation_conditions?.map((cond, idx) => (
                  <Box key={idx} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                    <Typography variant="caption" sx={{ color: '#f59e0b', fontWeight: 700 }}>✕</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {cond}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Paper>

            {/* 4. Positive vs Negative Evidence Cards */}
            <Grid container spacing={2} sx={{ mb: 2.5 }}>
              <Grid item xs={12} md={6}>
                <Paper sx={{ p: 2, height: '100%', bgcolor: 'rgba(16, 185, 129, 0.02)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700} color="#10b981" sx={{ mb: 1 }}>
                    Strongest Positive Evidence ({data.positive_evidence?.length || 0})
                  </Typography>
                  <Stack spacing={0.75}>
                    {data.positive_evidence && data.positive_evidence.length > 0 ? (
                      data.positive_evidence.map((item, idx) => (
                        <Box key={idx} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                          <CheckCircleOutlineIcon fontSize="inherit" sx={{ color: '#10b981', mt: 0.3 }} />
                          <Typography variant="caption">{item}</Typography>
                        </Box>
                      ))
                    ) : (
                      <Typography variant="caption" color="text.secondary">No standout positive evidence detected.</Typography>
                    )}
                  </Stack>
                </Paper>
              </Grid>

              <Grid item xs={12} md={6}>
                <Paper sx={{ p: 2, height: '100%', bgcolor: 'rgba(239, 68, 68, 0.02)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700} color="#ef4444" sx={{ mb: 1 }}>
                    Caution Signals & Negative Evidence ({data.negative_evidence?.length || 0})
                  </Typography>
                  <Stack spacing={0.75}>
                    {data.negative_evidence && data.negative_evidence.length > 0 ? (
                      data.negative_evidence.map((item, idx) => (
                        <Box key={idx} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                          <WarningAmberIcon fontSize="inherit" sx={{ color: '#ef4444', mt: 0.3 }} />
                          <Typography variant="caption">{item}</Typography>
                        </Box>
                      ))
                    ) : (
                      <Typography variant="caption" color="text.secondary">No structural negative factors recorded.</Typography>
                    )}
                  </Stack>
                </Paper>
              </Grid>
            </Grid>

            {/* 4.5 AI News Intelligence & Latest Headlines Dossier */}
            <Paper sx={{ p: 2, mb: 2.5, bgcolor: 'rgba(245, 158, 11, 0.02)', border: '1px solid rgba(245, 158, 11, 0.25)', borderRadius: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <NewspaperIcon fontSize="small" sx={{ color: '#f59e0b' }} />
                  <Typography variant="subtitle2" fontWeight={800} color="#f59e0b">
                    News & AI Catalysts Dossier ({data.news_articles?.length || 0} Articles)
                  </Typography>
                  <Chip
                    size="small"
                    label={`Score: ${data.news_score !== null ? Number(data.news_score).toFixed(0) : 'N/A'}/100`}
                    color={data.news_score >= 60 ? 'success' : data.news_score <= 40 ? 'error' : 'default'}
                    sx={{ fontWeight: 800, height: 20, fontSize: '0.7rem' }}
                  />
                  {data.latest_news_sentiment && (
                    <Chip
                      size="small"
                      label={data.latest_news_sentiment}
                      variant="outlined"
                      sx={{ fontWeight: 700, height: 20, fontSize: '0.7rem' }}
                    />
                  )}
                </Box>

                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  startIcon={fetchingStockNews ? <CircularProgress size={14} /> : <PublicIcon />}
                  disabled={fetchingStockNews}
                  onClick={handleFetchLiveStockNews}
                  sx={{ textTransform: 'none', fontWeight: 700, fontSize: '0.75rem' }}
                >
                  {fetchingStockNews ? 'Crawling Web...' : '🌐 Fetch Fresh News for Stock'}
                </Button>
              </Box>

              {/* Transmission Channels & Key Catalysts Pills */}
              {data.key_catalysts && data.key_catalysts.length > 0 && (
                <Box sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Typography variant="caption" fontWeight={700} color="text.secondary">
                    Identified Catalysts:
                  </Typography>
                  {data.key_catalysts.map((cat, idx) => (
                    <Chip key={idx} size="small" label={cat} sx={{ bgcolor: 'rgba(255,255,255,0.06)', fontSize: '0.72rem' }} />
                  ))}
                </Box>
              )}

              {/* Articles List */}
              {data.news_articles && data.news_articles.length > 0 ? (
                <Stack spacing={1.5}>
                  {data.news_articles.map((art, idx) => (
                    <Box key={idx} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5, flexWrap: 'wrap', gap: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Chip
                            size="small"
                            label={art.sentiment || 'NEUTRAL'}
                            color={art.sentiment === 'POSITIVE' ? 'success' : art.sentiment === 'NEGATIVE' ? 'error' : 'default'}
                            sx={{ height: 18, fontSize: '0.65rem', fontWeight: 800 }}
                          />
                          <Typography variant="caption" color="text.secondary">
                            {art.source_name || 'Market Feed'} • {art.published_at || 'Recent'}
                          </Typography>
                        </Box>
                        {art.source_url && (
                          <Button
                            size="small"
                            href={art.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            endIcon={<OpenInNewIcon fontSize="inherit" />}
                            sx={{ fontSize: '0.72rem', py: 0, textTransform: 'none' }}
                          >
                            Read Article
                          </Button>
                        )}
                      </Box>
                      <Typography variant="body2" fontWeight={700} sx={{ color: '#fff', mb: 0.5 }}>
                        {art.headline}
                      </Typography>
                      {art.summary && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                          {art.summary}
                        </Typography>
                      )}
                      {art.transmission_channel && (
                        <Typography variant="caption" color="#a78bfa" sx={{ display: 'block', fontWeight: 600 }}>
                          ⚡ Transmission Channel: {art.transmission_channel}
                          {art.reasoning && art.reasoning !== art.summary ? ` — ${art.reasoning}` : ''}
                        </Typography>
                      )}
                    </Box>
                  ))}
                </Stack>
              ) : (
                <Box sx={{ p: 2, textAlign: 'center', bgcolor: 'rgba(255, 255, 255, 0.02)', borderRadius: 1 }}>
                  <Typography variant="body2" color="text.secondary">
                    No breaking company-specific news articles currently indexed for {symbol}.
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                    Click "Fetch Fresh News for Stock" above to crawl Google News India RSS and analyze transmission channels live.
                  </Typography>
                </Box>
              )}
            </Paper>

            {/* 5. Independent Risk Assessment Breakdown */}
            <Paper sx={{ p: 2, bgcolor: 'rgba(255, 255, 255, 0.02)', border: '1px solid divider', borderRadius: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ShieldIcon fontSize="small" sx={{ color: data.risk_score >= 65 ? '#ef4444' : '#10b981' }} />
                  <Typography variant="subtitle2" fontWeight={700}>
                    Independent Risk Breakdown ({data.risk_score.toFixed(1)}/100 — {data.risk_category})
                  </Typography>
                </Box>
              </Box>

              {data.risk_breakdown && (
                <Grid container spacing={1.5}>
                  {Object.entries(data.risk_breakdown).map(([riskKey, val]) => (
                    <Grid item xs={6} sm={3} key={riskKey}>
                      <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>
                        {riskKey.replace('_', ' ')}
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.2 }}>
                        <LinearProgress
                          variant="determinate"
                          value={Number(val)}
                          sx={{
                            flex: 1,
                            height: 6,
                            borderRadius: 3,
                            bgcolor: 'rgba(255, 255, 255, 0.08)',
                            '& .MuiLinearProgress-bar': {
                              bgcolor: Number(val) >= 70 ? '#ef4444' : Number(val) >= 40 ? '#f59e0b' : '#10b981'
                            }
                          }}
                        />
                        <Typography variant="caption" fontWeight={700}>
                          {Number(val).toFixed(0)}
                        </Typography>
                      </Box>
                    </Grid>
                  ))}
                </Grid>
              )}

              {data.major_risk_factors && data.major_risk_factors.length > 0 && (
                <Box sx={{ mt: 1.5, pt: 1.5, borderTop: '1px dashed rgba(255, 255, 255, 0.08)' }}>
                  <Typography variant="caption" fontWeight={700} color="#ef4444">
                    Key Risk Alerts:
                  </Typography>
                  {data.major_risk_factors.map((rf, idx) => (
                    <Typography key={idx} variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      • {rf}
                    </Typography>
                  ))}
                </Box>
              )}
            </Paper>
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 1.5 }}>
        <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto', fontSize: '0.78rem' }}>
          Audit Hash: {data?.evidence_hash ? data.evidence_hash.substring(0, 16) + '...' : '—'}
        </Typography>
        <Button onClick={onClose}>Close</Button>
        <Button
          variant="contained"
          onClick={() => {
            onClose();
            if (onNavigateToStockDetail) onNavigateToStockDetail(symbol);
          }}
        >
          Open Full Stock Research
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default StockCombinedDetailModal;

