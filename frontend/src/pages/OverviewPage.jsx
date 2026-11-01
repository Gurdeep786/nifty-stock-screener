import React from 'react';
import { Box, Grid, Paper, Typography, Card, CardContent, Divider } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import WhatshotIcon from '@mui/icons-material/Whatshot';
import FlashOnIcon from '@mui/icons-material/FlashOn';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import StorageIcon from '@mui/icons-material/Storage';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export const OverviewPage = ({ candidates = [], onNavigateToScreener }) => {
  const totalScanned = candidates.length || 0;
  const selectedCandidates = candidates.filter(c => c.is_selected);
  const rejectedCandidates = candidates.filter(c => !c.is_selected);

  const bullishCount = candidates.filter(c => c.rank_category === 'BULLISH_TREND').length;
  const bearishCount = candidates.filter(c => c.rank_category === 'BEARISH_TREND').length;
  const breakoutCount = candidates.filter(c => c.rank_category === 'MOMENTUM_BREAKOUT' || (c.breakout_state && c.breakout_state.includes('BREAKOUT'))).length;
  const highVolumeCount = candidates.filter(c => c.rank_category === 'VOLUME_EXPANSION' || (c.rvol_20 && c.rvol_20 >= 1.5)).length;
  const lowLiquidityCount = candidates.filter(c => (c.turnover_cr && c.turnover_cr < 1.0) || (c.rejection_reason && c.rejection_reason.includes('liquidity'))).length;

  const dataCompleteness = totalScanned > 0 ? Math.round((selectedCandidates.length / totalScanned) * 100) : 100;

  const categoryChartData = [
    { name: 'Bullish Trend', count: bullishCount, color: '#10B981' },
    { name: 'Bearish Trend', count: bearishCount, color: '#EF4444' },
    { name: 'Breakouts', count: breakoutCount, color: '#F59E0B' },
    { name: 'Volume Surge', count: highVolumeCount, color: '#06B6D4' },
    { name: 'Rejected / Stale', count: rejectedCandidates.length, color: '#64748B' },
  ];

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
            Discovery Intelligence Overview
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            NIFTY 500 Market State & Relative Baseline Anomaly Scan
          </Typography>
        </Box>
        <Box sx={{ textAlign: 'right' }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
            Data Quality & Completeness
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 700, color: 'primary.main' }}>
            {dataCompleteness}% Valid Coverage
          </Typography>
        </Box>
      </Box>

      {/* Metric Cards Grid */}
      <Grid container spacing={2} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(59, 130, 246, 0.15)', color: '#3B82F6' }}>
              <StorageIcon />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>Total Stocks Scanned</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>{totalScanned}</Typography>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(16, 185, 129, 0.15)', color: '#10B981' }}>
              <TrendingUpIcon />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>Bullish Candidates</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: '#10B981' }}>{bullishCount}</Typography>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(245, 158, 11, 0.15)', color: '#F59E0B' }}>
              <FlashOnIcon />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>Breakout Candidates</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: '#F59E0B' }}>{breakoutCount}</Typography>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(6, 182, 212, 0.15)', color: '#06B6D4' }}>
              <WhatshotIcon />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>Unusual Volume Activity</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: '#06B6D4' }}>{highVolumeCount}</Typography>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(239, 68, 68, 0.15)', color: '#EF4444' }}>
              <TrendingDownIcon />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>Bearish Candidates</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: '#EF4444' }}>{bearishCount}</Typography>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(245, 158, 11, 0.15)', color: '#F59E0B' }}>
              <WarningAmberIcon />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>Low Liquidity Tiers</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>{lowLiquidityCount}</Typography>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(100, 116, 139, 0.15)', color: '#94A3B8' }}>
              <CheckCircleIcon />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>Valid Clean Stocks</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>{selectedCandidates.length}</Typography>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(239, 68, 68, 0.15)', color: '#EF4444' }}>
              <WarningAmberIcon />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>Rejected with Reasons</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>{rejectedCandidates.length}</Typography>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Distribution Chart */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
          Technical Candidate Distribution
        </Typography>
        <Box sx={{ height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryChartData} layout="vertical" margin={{ top: 10, right: 30, left: 100, bottom: 5 }}>
              <XAxis type="number" stroke="#64748B" />
              <YAxis dataKey="name" type="category" stroke="#94A3B8" />
              <Tooltip
                contentStyle={{ backgroundColor: '#1E293B', borderColor: 'rgba(255,255,255,0.1)', color: '#fff' }}
              />
              <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                {categoryChartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Box>
      </Paper>
    </Box>
  );
};

