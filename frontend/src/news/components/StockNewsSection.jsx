import React, { useState, useEffect } from 'react';
import {
  Box, Paper, Typography, Grid, CircularProgress, Chip, Stack,
  Link, Divider, Alert, Button
} from '@mui/material';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import NewspaperIcon from '@mui/icons-material/Newspaper';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';

import { newsApi } from '../api/newsClient';
import { NewsSentimentBadge } from './NewsSentimentBadge';
import { NewsImportanceBadge } from './NewsImportanceBadge';

export const StockNewsSection = ({ symbol = 'RELIANCE' }) => {
  const [newsData, setNewsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const fetchNews = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await newsApi.getStockNews(symbol);
        if (isMounted) setNewsData(res);
      } catch (e) {
        if (isMounted) setError(`Failed to load news for ${symbol}: ${e.message}`);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    if (symbol) fetchNews();
    return () => { isMounted = false; };
  }, [symbol]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress size={32} />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="warning" sx={{ my: 2 }}>{error}</Alert>;
  }

  const articles = newsData?.articles || [];
  const synthesis = newsData?.ai_synthesis || {};

  return (
    <Box sx={{ my: 2 }}>
      {/* AI Synthesis Dossier Card */}
      <Paper
        variant="outlined"
        sx={{
          p: 3,
          mb: 3,
          bgcolor: 'background.paper',
          borderRadius: 2,
          borderColor: 'rgba(56, 189, 248, 0.25)',
          borderLeft: '4px solid #38bdf8'
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AutoAwesomeIcon sx={{ color: '#38bdf8', fontSize: 22 }} />
            <Typography variant="h6" fontWeight={700}>
              AI News & Catalyst Intelligence Synthesis
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} alignItems="center">
            <NewsSentimentBadge sentiment={newsData?.net_sentiment} score={newsData?.net_sentiment_score} />
            <Chip
              label={`${newsData?.active_articles_count || 0} Recent Articles`}
              size="small"
              variant="outlined"
              sx={{ fontWeight: 600 }}
            />
          </Stack>
        </Box>

        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <Paper variant="outlined" sx={{ p: 2, bgcolor: 'rgba(255,255,255,0.02)', height: '100%' }}>
              <Typography variant="caption" fontWeight={700} color="primary.main" sx={{ display: 'block', mb: 0.5 }}>
                1. What Happened:
              </Typography>
              <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: 'text.primary', lineHeight: 1.5, mb: 1.5 }}>
                {synthesis.what_happened}
              </Typography>

              <Typography variant="caption" fontWeight={700} color="primary.main" sx={{ display: 'block', mb: 0.5 }}>
                2. Why Does It Matter:
              </Typography>
              <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: 'text.secondary', lineHeight: 1.5 }}>
                {synthesis.why_it_matters}
              </Typography>
            </Paper>
          </Grid>

          <Grid item xs={12} md={6}>
            <Paper variant="outlined" sx={{ p: 2, bgcolor: 'rgba(255,255,255,0.02)', height: '100%' }}>
              <Typography variant="caption" fontWeight={700} color="#10b981" sx={{ display: 'block', mb: 0.5 }}>
                3. Business & Financial Impact:
              </Typography>
              <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: 'text.primary', lineHeight: 1.5, mb: 1.5 }}>
                {synthesis.business_impact}
              </Typography>

              <Typography variant="caption" fontWeight={700} color="#f59e0b" sx={{ display: 'block', mb: 0.5 }}>
                4. Risks & Uncertainties:
              </Typography>
              <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: 'text.secondary', lineHeight: 1.5 }}>
                {synthesis.risks_and_uncertainties}
              </Typography>
            </Paper>
          </Grid>
        </Grid>
      </Paper>

      {/* Articles Feed */}
      <Box sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>
          Recent Announcements & Filtered Coverage ({articles.length})
        </Typography>
      </Box>

      {articles.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            No breaking or high-impact news coverage recorded for {symbol} in the last 72 hours.
          </Typography>
        </Paper>
      ) : (
        <Stack spacing={2}>
          {articles.map((art) => (
            <Paper key={art.id} variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1, flexWrap: 'wrap', gap: 1 }}>
                <Box sx={{ maxWidth: '75%' }}>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ fontSize: '0.95rem' }}>
                    {art.headline}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Source: <strong>{art.source_name || art.source_id}</strong> • Category: <strong>{art.category.replace('_', ' ')}</strong> • Published: <strong>{new Date(art.published_at).toLocaleString()}</strong>
                  </Typography>
                </Box>

                <Stack direction="row" spacing={1} alignItems="center">
                  <NewsSentimentBadge sentiment={art.sentiment} score={art.sentiment_score} />
                  <NewsImportanceBadge importance={art.importance_score} freshness={art.freshness_status} />
                </Stack>
              </Box>

              {art.summary && (
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8125rem', lineHeight: 1.45, mb: 1.5 }}>
                  {art.summary}
                </Typography>
              )}

              {/* Economic Transmission note if any */}
              {art.company_mappings && art.company_mappings.length > 0 && (
                <Paper variant="outlined" sx={{ p: 1.25, mb: 1.5, bgcolor: 'rgba(255,255,255,0.02)' }}>
                  <Typography variant="caption" sx={{ display: 'block', color: 'primary.main', fontWeight: 600 }}>
                    Transmission Mechanism: {art.company_mappings[0].transmission_channel || 'Direct Corporate Filing'}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    {art.company_mappings[0].reasoning}
                  </Typography>
                </Paper>
              )}

              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Link
                  href={art.source_url}
                  target="_blank"
                  rel="noopener"
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.85rem', fontWeight: 600 }}
                >
                  View Original Filing / Article <OpenInNewIcon sx={{ fontSize: 14 }} />
                </Link>
              </Box>
            </Paper>
          ))}
        </Stack>
      )}
    </Box>
  );
};

export default StockNewsSection;

