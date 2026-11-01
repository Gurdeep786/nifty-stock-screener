import React, { useState, useEffect } from 'react';
import {
  Box, Grid, Paper, Typography, Chip, CircularProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  ToggleButtonGroup, ToggleButton, Stack, Button, Tooltip, Alert
} from '@mui/material';
import HubIcon from '@mui/icons-material/Hub';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import PsychologyIcon from '@mui/icons-material/Psychology';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import LayersIcon from '@mui/icons-material/Layers';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';

import { newsApi } from '../api/newsClient';
import { TriFactorMatrixBadge } from '../components/TriFactorMatrixBadge';
import { NewsSentimentBadge } from '../components/NewsSentimentBadge';

export const TriFactorResearchPage = ({ onSelectTechnicalStock, onSelectFundamentalStock, onSelectNewsStock }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedAlignment, setSelectedAlignment] = useState('ALL');
  const [error, setError] = useState(null);

  const fetchTriFactor = async (alignment) => {
    setLoading(true);
    setError(null);
    try {
      const res = await newsApi.getTriFactorMatrix({
        alignment: alignment !== 'ALL' ? alignment : undefined,
        limit: 100
      });
      setData(res);
    } catch (e) {
      setError(`Failed to retrieve Tri-Factor research matrix: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTriFactor(selectedAlignment);
  }, [selectedAlignment]);

  const dist = data?.alignment_distribution || {};

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1400, mx: 'auto' }}>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" fontWeight={800}>
          Tri-Factor Research Matrix (Technical + Fundamental + News)
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Integrated multi-dimensional synthesis. Validates whether price momentum, earnings quality, and news flow confirm or contradict one another.
        </Typography>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

      {/* Alignment Summary Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={4} md={2}>
          <Paper
            variant="outlined"
            onClick={() => setSelectedAlignment('TRIPLE_BULLISH_ALIGNMENT')}
            sx={{
              p: 1.5,
              cursor: 'pointer',
              borderTop: '3px solid #10b981',
              bgcolor: selectedAlignment === 'TRIPLE_BULLISH_ALIGNMENT' ? 'rgba(16, 185, 129, 0.12)' : 'background.paper',
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={600}>Triple Expansion</Typography>
            <Typography variant="h5" fontWeight={800} color="#10b981">
              {dist.TRIPLE_BULLISH_ALIGNMENT || 0}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={6} sm={4} md={2}>
          <Paper
            variant="outlined"
            onClick={() => setSelectedAlignment('VALUE_CONSOLIDATION')}
            sx={{
              p: 1.5,
              cursor: 'pointer',
              borderTop: '3px solid #38bdf8',
              bgcolor: selectedAlignment === 'VALUE_CONSOLIDATION' ? 'rgba(56, 189, 248, 0.12)' : 'background.paper',
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={600}>Value Accumulation</Typography>
            <Typography variant="h5" fontWeight={800} color="#38bdf8">
              {dist.VALUE_CONSOLIDATION || 0}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={6} sm={4} md={2}>
          <Paper
            variant="outlined"
            onClick={() => setSelectedAlignment('SPECULATIVE_MOMENTUM_DIVERGENCE')}
            sx={{
              p: 1.5,
              cursor: 'pointer',
              borderTop: '3px solid #f59e0b',
              bgcolor: selectedAlignment === 'SPECULATIVE_MOMENTUM_DIVERGENCE' ? 'rgba(245, 158, 11, 0.12)' : 'background.paper',
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={600}>Speculative Divergence</Typography>
            <Typography variant="h5" fontWeight={800} color="#f59e0b">
              {dist.SPECULATIVE_MOMENTUM_DIVERGENCE || 0}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={6} sm={4} md={2}>
          <Paper
            variant="outlined"
            onClick={() => setSelectedAlignment('CONTRARIAN_CATALYST')}
            sx={{
              p: 1.5,
              cursor: 'pointer',
              borderTop: '3px solid #a855f7',
              bgcolor: selectedAlignment === 'CONTRARIAN_CATALYST' ? 'rgba(168, 85, 247, 0.12)' : 'background.paper',
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={600}>Catalyst Reversal</Typography>
            <Typography variant="h5" fontWeight={800} color="#a855f7">
              {dist.CONTRARIAN_CATALYST || 0}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={6} sm={4} md={2}>
          <Paper
            variant="outlined"
            onClick={() => setSelectedAlignment('TRIPLE_BEARISH_ALIGNMENT')}
            sx={{
              p: 1.5,
              cursor: 'pointer',
              borderTop: '3px solid #ef4444',
              bgcolor: selectedAlignment === 'TRIPLE_BEARISH_ALIGNMENT' ? 'rgba(239, 68, 68, 0.12)' : 'background.paper',
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={600}>Triple Breakdown</Typography>
            <Typography variant="h5" fontWeight={800} color="#ef4444">
              {dist.TRIPLE_BEARISH_ALIGNMENT || 0}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={6} sm={4} md={2}>
          <Paper
            variant="outlined"
            onClick={() => setSelectedAlignment('ALL')}
            sx={{
              p: 1.5,
              cursor: 'pointer',
              borderTop: '3px solid #94a3b8',
              bgcolor: selectedAlignment === 'ALL' ? 'rgba(148, 163, 184, 0.12)' : 'background.paper',
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={600}>All Scanned Stocks</Typography>
            <Typography variant="h5" fontWeight={800} color="text.primary">
              {data?.total || 0}
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Main Table Paper */}
      <Paper variant="outlined" sx={{ borderRadius: 2 }}>
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.06)', flexWrap: 'wrap', gap: 1.5 }}>
          <Typography variant="subtitle1" fontWeight={700}>
            Consolidated Evidence & Conviction Ranking ({data?.candidates?.length || 0} Stocks)
          </Typography>

          <ToggleButtonGroup
            value={selectedAlignment}
            exclusive
            onChange={(e, val) => val && setSelectedAlignment(val)}
            size="small"
            sx={{
              '& .MuiToggleButton-root': {
                fontSize: '0.75rem',
                textTransform: 'none',
                fontWeight: 600,
                px: 1.25,
                py: 0.5
              }
            }}
          >
            <ToggleButton value="ALL">All Setups</ToggleButton>
            <ToggleButton value="TRIPLE_BULLISH_ALIGNMENT">Triple Bullish</ToggleButton>
            <ToggleButton value="VALUE_CONSOLIDATION">Value Basing</ToggleButton>
            <ToggleButton value="CONTRARIAN_CATALYST">Catalyst Trigger</ToggleButton>
            <ToggleButton value="SPECULATIVE_MOMENTUM_DIVERGENCE">Speculative</ToggleButton>
          </ToggleButtonGroup>
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress />
          </Box>
        ) : !data?.candidates || data.candidates.length === 0 ? (
          <Box sx={{ p: 6, textAlign: 'center' }}>
            <Typography variant="body1" color="text.secondary">
              No stocks found matching the selected alignment criteria.
            </Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                  <TableCell sx={{ fontWeight: 700 }}>Symbol</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700 }}>Tri-Factor Alignment</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Conviction</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Tech Score</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Fund Score</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700 }}>News Sentiment</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Multi-Factor Synthesis Rationale</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Inspect</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.candidates.map((c) => (
                  <TableRow key={c.symbol} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700} color="primary.main">
                        {c.symbol}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {c.trading_date}
                      </Typography>
                    </TableCell>

                    <TableCell align="center">
                      <TriFactorMatrixBadge alignment={c.tri_factor_alignment} size="small" />
                    </TableCell>

                    <TableCell align="right">
                      <Box sx={{ display: 'inline-block', px: 1, py: 0.25, borderRadius: 1, bgcolor: 'rgba(16, 185, 129, 0.15)', color: '#10b981', fontWeight: 800 }}>
                        {c.combined_conviction_score.toFixed(1)}
                      </Box>
                    </TableCell>

                    <TableCell align="right">
                      {c.technical_score !== null ? `${c.technical_score.toFixed(1)}` : 'N/A'}
                    </TableCell>

                    <TableCell align="right">
                      {c.fundamental_score !== null ? `${c.fundamental_score.toFixed(1)}` : 'N/A'}
                    </TableCell>

                    <TableCell align="center">
                      <NewsSentimentBadge sentiment={c.news_sentiment} />
                    </TableCell>

                    <TableCell sx={{ maxWidth: 380 }}>
                      <Typography variant="caption" sx={{ display: 'block', color: 'text.primary', lineHeight: 1.4, mb: 0.5 }}>
                        {c.synthesis_rationale}
                      </Typography>
                      {c.key_risks && (
                        <Typography variant="caption" sx={{ display: 'block', color: '#f59e0b', fontSize: '0.7rem' }}>
                          <strong>Risk:</strong> {c.key_risks}
                        </Typography>
                      )}
                    </TableCell>

                    <TableCell align="right">
                      <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => onSelectTechnicalStock && onSelectTechnicalStock(c.symbol)}
                          sx={{ textTransform: 'none', fontSize: '0.7rem', py: 0.25, px: 0.75 }}
                        >
                          Tech
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => onSelectFundamentalStock && onSelectFundamentalStock(c.symbol)}
                          sx={{ textTransform: 'none', fontSize: '0.7rem', py: 0.25, px: 0.75 }}
                        >
                          Fund
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          onClick={() => onSelectNewsStock && onSelectNewsStock(c.symbol)}
                          sx={{ textTransform: 'none', fontSize: '0.7rem', py: 0.25, px: 0.75 }}
                        >
                          News
                        </Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
    </Box>
  );
};

export default TriFactorResearchPage;

