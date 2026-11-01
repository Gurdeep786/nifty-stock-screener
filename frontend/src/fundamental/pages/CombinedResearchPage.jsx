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
import { fundamentalApi } from '../api/fundamentalClient';
import { CombinedMatrixPill } from '../components/CombinedMatrixPill';

export const CombinedResearchPage = ({ onSelectTechnicalStock, onSelectFundamentalStock }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedQuadrant, setSelectedQuadrant] = useState('ALL');
  const [error, setError] = useState(null);

  const fetchCombined = async (matrixCategory) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fundamentalApi.getCombinedResearch({
        matrix_category: matrixCategory !== 'ALL' ? matrixCategory : undefined,
        limit: 100
      });
      setData(res);
    } catch (e) {
      setError(`Failed to retrieve combined research data: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCombined(selectedQuadrant);
  }, [selectedQuadrant]);

  const dist = data?.matrix_distribution || {};

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1400, mx: 'auto' }}>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" fontWeight={800}>
          Combined Technical + Fundamental Research Engine
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Integrated 2x2 Matrix Strategy separating High-Conviction Institutional Trends from Speculative Traps
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* 2x2 Matrix Interactive Quadrant Cards */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        {/* Quadrant 1 */}
        <Grid item xs={12} sm={6} md={3}>
          <Paper
            onClick={() => setSelectedQuadrant(selectedQuadrant === 'TECHNICALLY_STRONG_FUNDAMENTALLY_STRONG' ? 'ALL' : 'TECHNICALLY_STRONG_FUNDAMENTALLY_STRONG')}
            sx={{
              p: 2.5,
              cursor: 'pointer',
              bgcolor: 'background.paper',
              borderRadius: 2,
              border: selectedQuadrant === 'TECHNICALLY_STRONG_FUNDAMENTALLY_STRONG' ? '2px solid #10b981' : '1px solid rgba(255,255,255,0.06)',
              '&:hover': { bgcolor: 'rgba(16, 185, 129, 0.05)' }
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="caption" fontWeight={700} color="#10b981">
                QUADRANT I
              </Typography>
              <Chip label={dist['TECHNICALLY_STRONG_FUNDAMENTALLY_STRONG'] || 0} size="small" color="success" />
            </Box>
            <Typography variant="subtitle1" fontWeight={800}>
              High-Conviction Leaders
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Strong technical breakout/trend backed by robust balance sheet & cash flow quality.
            </Typography>
          </Paper>
        </Grid>

        {/* Quadrant 2 */}
        <Grid item xs={12} sm={6} md={3}>
          <Paper
            onClick={() => setSelectedQuadrant(selectedQuadrant === 'TECHNICALLY_STRONG_FUNDAMENTALLY_WEAK' ? 'ALL' : 'TECHNICALLY_STRONG_FUNDAMENTALLY_WEAK')}
            sx={{
              p: 2.5,
              cursor: 'pointer',
              bgcolor: 'background.paper',
              borderRadius: 2,
              border: selectedQuadrant === 'TECHNICALLY_STRONG_FUNDAMENTALLY_WEAK' ? '2px solid #f59e0b' : '1px solid rgba(255,255,255,0.06)',
              '&:hover': { bgcolor: 'rgba(245, 158, 11, 0.05)' }
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="caption" fontWeight={700} color="#f59e0b">
                QUADRANT II
              </Typography>
              <Chip label={dist['TECHNICALLY_STRONG_FUNDAMENTALLY_WEAK'] || 0} size="small" color="warning" />
            </Box>
            <Typography variant="subtitle1" fontWeight={800}>
              Momentum Speculation
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Strong short-term price momentum, but fragile underlying financials. Requires tight stops.
            </Typography>
          </Paper>
        </Grid>

        {/* Quadrant 3 */}
        <Grid item xs={12} sm={6} md={3}>
          <Paper
            onClick={() => setSelectedQuadrant(selectedQuadrant === 'TECHNICALLY_WEAK_FUNDAMENTALLY_STRONG' ? 'ALL' : 'TECHNICALLY_WEAK_FUNDAMENTALLY_STRONG')}
            sx={{
              p: 2.5,
              cursor: 'pointer',
              bgcolor: 'background.paper',
              borderRadius: 2,
              border: selectedQuadrant === 'TECHNICALLY_WEAK_FUNDAMENTALLY_STRONG' ? '2px solid #3b82f6' : '1px solid rgba(255,255,255,0.06)',
              '&:hover': { bgcolor: 'rgba(59, 130, 246, 0.05)' }
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="caption" fontWeight={700} color="#3b82f6">
                QUADRANT III
              </Typography>
              <Chip label={dist['TECHNICALLY_WEAK_FUNDAMENTALLY_STRONG'] || 0} size="small" color="info" />
            </Box>
            <Typography variant="subtitle1" fontWeight={800}>
              Value Accumulation
            </Typography>
            <Typography variant="caption" color="text.secondary">
              High business quality & ROE, but technical price trend is currently depressed/sideways.
            </Typography>
          </Paper>
        </Grid>

        {/* Quadrant 4 */}
        <Grid item xs={12} sm={6} md={3}>
          <Paper
            onClick={() => setSelectedQuadrant(selectedQuadrant === 'TECHNICALLY_WEAK_FUNDAMENTALLY_WEAK' ? 'ALL' : 'TECHNICALLY_WEAK_FUNDAMENTALLY_WEAK')}
            sx={{
              p: 2.5,
              cursor: 'pointer',
              bgcolor: 'background.paper',
              borderRadius: 2,
              border: selectedQuadrant === 'TECHNICALLY_WEAK_FUNDAMENTALLY_WEAK' ? '2px solid #ef4444' : '1px solid rgba(255,255,255,0.06)',
              '&:hover': { bgcolor: 'rgba(239, 68, 68, 0.05)' }
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="caption" fontWeight={700} color="#ef4444">
                QUADRANT IV
              </Typography>
              <Chip label={dist['TECHNICALLY_WEAK_FUNDAMENTALLY_WEAK'] || 0} size="small" color="error" />
            </Box>
            <Typography variant="subtitle1" fontWeight={800}>
              Capital Avoidance
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Double deterioration: broken technical price structure with weak fundamental metrics.
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Filter Toggle */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" fontWeight={700}>
          Combined Strategy Ranking ({data?.candidates?.length || 0})
        </Typography>
        <ToggleButtonGroup
          value={selectedQuadrant}
          exclusive
          onChange={(e, val) => val && setSelectedQuadrant(val)}
          size="small"
        >
          <ToggleButton value="ALL">All Setups</ToggleButton>
          <ToggleButton value="TECHNICALLY_STRONG_FUNDAMENTALLY_STRONG">High Conviction</ToggleButton>
          <ToggleButton value="TECHNICALLY_STRONG_FUNDAMENTALLY_WEAK">Speculative</ToggleButton>
          <ToggleButton value="TECHNICALLY_WEAK_FUNDAMENTALLY_STRONG">Value</ToggleButton>
          <ToggleButton value="TECHNICALLY_WEAK_FUNDAMENTALLY_WEAK">Avoid</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {/* Results Table */}
      <Paper sx={{ bgcolor: 'background.paper', borderRadius: 2, overflow: 'hidden' }}>
        {loading ? (
          <Box sx={{ p: 6, display: 'flex', justifyContent: 'center' }}>
            <CircularProgress />
          </Box>
        ) : !data?.candidates || data.candidates.length === 0 ? (
          <Box sx={{ p: 6, textAlign: 'center' }}>
            <Typography variant="body1" color="text.secondary">
              No combined records found for the selected quadrant. Ensure both technical and fundamental discovery runs have completed.
            </Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                  <TableCell sx={{ fontWeight: 700 }}>Symbol</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700 }}>Combined Matrix Setup</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Combined Score</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Tech Score</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Fund Score</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Combined Risk</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Core Drivers & Synthesis</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Actions</TableCell>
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
                      <CombinedMatrixPill category={c.matrix_category} size="small" />
                    </TableCell>

                    <TableCell align="right">
                      <Box sx={{ display: 'inline-block', px: 1, py: 0.25, borderRadius: 1, bgcolor: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6', fontWeight: 800 }}>
                        {c.combined_score.toFixed(1)}
                      </Box>
                    </TableCell>

                    <TableCell align="right">
                      {c.technical_score !== null ? `${c.technical_score.toFixed(1)}` : 'N/A'}
                    </TableCell>

                    <TableCell align="right">
                      {c.fundamental_score !== null ? `${c.fundamental_score.toFixed(1)}` : 'N/A'}
                    </TableCell>

                    <TableCell align="right" sx={{ color: c.combined_risk_score > 60 ? '#ef4444' : 'inherit' }}>
                      {c.combined_risk_score.toFixed(1)}/100
                    </TableCell>

                    <TableCell sx={{ maxWidth: 360 }}>
                      <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', lineHeight: 1.4 }}>
                        {c.summary_explanation}
                      </Typography>
                    </TableCell>

                    <TableCell align="right">
                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => onSelectTechnicalStock && onSelectTechnicalStock(c.symbol)}
                          sx={{ textTransform: 'none', fontSize: '0.825rem', py: 0.35, px: 1.2 }}
                        >
                          Technical
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          onClick={() => onSelectFundamentalStock && onSelectFundamentalStock(c.symbol)}
                          sx={{ textTransform: 'none', fontSize: '0.825rem', py: 0.35, px: 1.2 }}
                        >
                          Fundamental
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

export default CombinedResearchPage;

