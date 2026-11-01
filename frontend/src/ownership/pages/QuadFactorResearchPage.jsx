import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Paper, Grid, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip, Button, CircularProgress,
  Alert, Card, CardContent, FormControl, InputLabel, Select, MenuItem,
  TextField, LinearProgress, Tooltip, IconButton, Dialog, DialogTitle,
  DialogContent, DialogActions
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import SearchIcon from '@mui/icons-material/Search';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';

import { ownershipApi } from '../api/ownershipClient';
import QuadFactorBadge from '../components/QuadFactorBadge';

export const QuadFactorResearchPage = ({ onSelectStock }) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [alignmentFilter, setAlignmentFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStockForDetail, setSelectedStockForDetail] = useState(null);

  const fetchMatrix = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (alignmentFilter !== 'ALL') {
        params.alignment = alignmentFilter;
      }
      const res = await ownershipApi.getQuadFactorMatrix(params);
      const items = res?.candidates || res?.results || (Array.isArray(res) ? res : []);
      setData(items);
    } catch (err) {
      console.error('Error fetching Quad-Factor matrix:', err);
      setError('Failed to fetch Quad-Factor research matrix.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatrix();
  }, [alignmentFilter]);

  const filteredData = data.filter((item) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (item.symbol && item.symbol.toLowerCase().includes(q)) ||
      (item.company_name && item.company_name.toLowerCase().includes(q)) ||
      (item.sector && item.sector.toLowerCase().includes(q))
    );
  });

  const getAlignment = (item) => item.quad_alignment || item.quad_factor_alignment || 'NEUTRAL_MIXED';
  const getRationale = (item) => item.synthesis_rationale || item.combined_summary || '';
  const getNewsScore = (item) => item.news_impact_score ?? item.news_sentiment_score ?? null;

  const bullishConvergences = data.filter(d => getAlignment(d) === 'QUAD_FACTOR_BULLISH_CONVERGENCE').length;
  const smartMoneyAcc = data.filter(d => getAlignment(d).includes('ACCUMULATION') || getAlignment(d).includes('BREAKOUT')).length;
  const bearishAlerts = data.filter(d => getAlignment(d) === 'QUAD_FACTOR_BEARISH_DIVERGENCE' || getAlignment(d) === 'SPECULATIVE_RETAIL_RUN').length;

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Title */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AutoAwesomeIcon sx={{ color: '#8b5cf6' }} />
          Quad-Factor Research Matrix
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Holistic synthesis of Technical Momentum, Fundamental Health, News Sentiment, and Institutional Money Flow.
        </Typography>
      </Box>

      {/* KPI Overview */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)', border: '1px solid divider', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Total Stocks Screened</Typography>
              <Typography variant="h5" fontWeight={800}>
                {data.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">Synthesized universe</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Bullish Convergences</Typography>
              <Typography variant="h5" fontWeight={800} color="#10b981">
                {bullishConvergences}
              </Typography>
              <Typography variant="caption" color="text.secondary">All 4 pillars positive</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(6, 182, 212, 0.05)', border: '1px solid rgba(6, 182, 212, 0.3)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Smart Money Inflow</Typography>
              <Typography variant="h5" fontWeight={800} color="#06b6d4">
                {smartMoneyAcc}
              </Typography>
              <Typography variant="caption" color="text.secondary">Institutional expansion</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Bearish / Trap Alerts</Typography>
              <Typography variant="h5" fontWeight={800} color="#ef4444">
                {bearishAlerts}
              </Typography>
              <Typography variant="caption" color="text.secondary">Distribution / divergence</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Filter Toolbar */}
      <Paper sx={{ p: 2, mb: 3, borderRadius: 2, border: '1px solid divider', display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          size="small"
          placeholder="Filter by Symbol or Sector..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: <SearchIcon fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
          }}
          sx={{ minWidth: 260, flex: 1 }}
        />

        <FormControl size="small" sx={{ minWidth: 260 }}>
          <InputLabel>Quad-Factor Alignment</InputLabel>
          <Select
            value={alignmentFilter}
            label="Quad-Factor Alignment"
            onChange={(e) => setAlignmentFilter(e.target.value)}
          >
            <MenuItem value="ALL">All Alignments</MenuItem>
            <MenuItem value="QUAD_FACTOR_BULLISH_CONVERGENCE">Bullish Convergence (Highest Conviction)</MenuItem>
            <MenuItem value="QUAD_FACTOR_BEARISH_DIVERGENCE">Bearish Divergence (High Risk)</MenuItem>
            <MenuItem value="INSTITUTIONAL_FUNDAMENTAL_ACCUMULATION">Fundamental + Smart Money Inflow</MenuItem>
            <MenuItem value="TECHNICAL_BREAKOUT_WITH_INSTITUTIONAL_FLOW">Technical Breakout + Institutional Flow</MenuItem>
            <MenuItem value="SPECULATIVE_RETAIL_RUN">Speculative / Retail Trap</MenuItem>
            <MenuItem value="NEUTRAL_MIXED">Neutral / Mixed</MenuItem>
          </Select>
        </FormControl>
      </Paper>

      {/* Main Table */}
      {loading ? (
        <Box sx={{ p: 6, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <CircularProgress />
          <Typography variant="body2" sx={{ mt: 2 }} color="text.secondary">
            Computing Quad-Factor convergences across Technical, Fundamental, News, and Institutional vectors...
          </Typography>
        </Box>
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : (
        <Paper sx={{ borderRadius: 2, border: '1px solid divider', overflow: 'hidden' }}>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255, 255, 255, 0.04)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Quad-Factor Alignment</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Conviction</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Technical</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Fundamental</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>News Sentiment</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Ownership Flow</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                      No stocks match the selected Quad-Factor criteria.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredData.map((row) => {
                    const conviction = Number(row.conviction_score || 0);
                    const align = getAlignment(row);
                    let barColor = '#64748b';
                    if (align === 'QUAD_FACTOR_BULLISH_CONVERGENCE') barColor = '#10b981';
                    else if (align === 'QUAD_FACTOR_BEARISH_DIVERGENCE') barColor = '#ef4444';
                    else if (align.includes('ACCUMULATION')) barColor = '#06b6d4';

                    return (
                      <TableRow key={row.symbol} hover>
                        <TableCell sx={{ fontSize: '0.75rem', fontWeight: 700 }}>
                          {row.symbol}
                          {row.company_name && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.65rem' }}>
                              {row.company_name}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.75rem' }}>
                          <QuadFactorBadge alignment={align} />
                        </TableCell>
                        <TableCell align="center" sx={{ minWidth: 100 }}>
                          <Typography variant="caption" fontWeight={800} color={barColor}>
                            {conviction.toFixed(0)}/100
                          </Typography>
                          <LinearProgress
                            variant="determinate"
                            value={conviction}
                            sx={{
                              height: 5,
                              borderRadius: 2,
                              bgcolor: 'rgba(255,255,255,0.08)',
                              '& .MuiLinearProgress-bar': { bgcolor: barColor }
                            }}
                          />
                        </TableCell>
                        <TableCell align="center" sx={{ fontSize: '0.75rem', fontWeight: 600 }}>
                          {row.technical_score !== null && row.technical_score !== undefined ? `${Number(row.technical_score).toFixed(0)}` : '—'}
                        </TableCell>
                        <TableCell align="center" sx={{ fontSize: '0.75rem', fontWeight: 600 }}>
                          {row.fundamental_score !== null && row.fundamental_score !== undefined ? `${Number(row.fundamental_score).toFixed(0)}` : '—'}
                        </TableCell>
                        <TableCell align="center" sx={{ fontSize: '0.75rem', fontWeight: 600 }}>
                          {getNewsScore(row) !== null ? `${Number(getNewsScore(row)).toFixed(0)}` : '—'}
                        </TableCell>
                        <TableCell align="center" sx={{ fontSize: '0.75rem', fontWeight: 600 }}>
                          {row.ownership_score !== null && row.ownership_score !== undefined ? `${Number(row.ownership_score).toFixed(0)}` : '—'}
                        </TableCell>
                        <TableCell align="center">
                          <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.5 }}>
                            <Tooltip title="View Quad-Factor Analysis Brief">
                              <IconButton size="small" onClick={() => setSelectedStockForDetail(row)}>
                                <InfoOutlinedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Button
                              size="small"
                              variant="outlined"
                              endIcon={<OpenInNewIcon fontSize="inherit" />}
                              onClick={() => onSelectStock && onSelectStock(row.symbol)}
                              sx={{ fontSize: '0.68rem', textTransform: 'none', py: 0.2 }}
                            >
                              Analyze
                            </Button>
                          </Box>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {/* Synthesis Dialog */}
      <Dialog
        open={Boolean(selectedStockForDetail)}
        onClose={() => setSelectedStockForDetail(null)}
        maxWidth="sm"
        fullWidth
      >
        {selectedStockForDetail && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  {selectedStockForDetail.symbol} — Quad-Factor Synthesis
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Institutional Research Evaluation Matrix
                </Typography>
              </Box>
              <QuadFactorBadge alignment={getAlignment(selectedStockForDetail)} />
            </DialogTitle>
            <DialogContent dividers>
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.5 }}>
                  Synthesized Intelligence Brief:
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                  {getRationale(selectedStockForDetail)}
                </Typography>
              </Box>

              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                  4-Factor Score Breakdown:
                </Typography>
                <Grid container spacing={1}>
                  <Grid item xs={3}>
                    <Paper sx={{ p: 1, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.02)' }}>
                      <Typography variant="caption" color="text.secondary">Technical</Typography>
                      <Typography variant="h6" fontWeight={700}>
                        {selectedStockForDetail.technical_score !== null && selectedStockForDetail.technical_score !== undefined ? `${Number(selectedStockForDetail.technical_score).toFixed(0)}` : '—'}
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid item xs={3}>
                    <Paper sx={{ p: 1, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.02)' }}>
                      <Typography variant="caption" color="text.secondary">Fundamental</Typography>
                      <Typography variant="h6" fontWeight={700}>
                        {selectedStockForDetail.fundamental_score !== null && selectedStockForDetail.fundamental_score !== undefined ? `${Number(selectedStockForDetail.fundamental_score).toFixed(0)}` : '—'}
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid item xs={3}>
                    <Paper sx={{ p: 1, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.02)' }}>
                      <Typography variant="caption" color="text.secondary">News</Typography>
                      <Typography variant="h6" fontWeight={700}>
                        {getNewsScore(selectedStockForDetail) !== null ? `${Number(getNewsScore(selectedStockForDetail)).toFixed(0)}` : '—'}
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid item xs={3}>
                    <Paper sx={{ p: 1, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.02)' }}>
                      <Typography variant="caption" color="text.secondary">Ownership</Typography>
                      <Typography variant="h6" fontWeight={700}>
                        {selectedStockForDetail.ownership_score !== null && selectedStockForDetail.ownership_score !== undefined ? `${Number(selectedStockForDetail.ownership_score).toFixed(0)}` : '—'}
                      </Typography>
                    </Paper>
                  </Grid>
                </Grid>
              </Box>

              {selectedStockForDetail.key_risks && (
                <Box>
                  <Typography variant="subtitle2" fontWeight={700} color="#f59e0b" sx={{ mb: 0.5 }}>
                    Identified Risk Factors:
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {selectedStockForDetail.key_risks}
                  </Typography>
                </Box>
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setSelectedStockForDetail(null)}>Close</Button>
              <Button
                variant="contained"
                onClick={() => {
                  const sym = selectedStockForDetail.symbol;
                  setSelectedStockForDetail(null);
                  if (onSelectStock) onSelectStock(sym);
                }}
              >
                Open Full Stock Research
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default QuadFactorResearchPage;
