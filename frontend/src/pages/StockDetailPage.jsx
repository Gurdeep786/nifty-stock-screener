import React, { useState, useEffect } from 'react';
import {
  Box, Grid, Paper, Typography, Chip, Alert, Divider,
  List, ListItem, ListItemIcon, ListItemText, CircularProgress,
  TextField, InputAdornment, Button
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import SearchIcon from '@mui/icons-material/Search';
import {
  ResponsiveContainer, ComposedChart, Line, Bar, XAxis, YAxis,
  Tooltip, ReferenceLine, CartesianGrid, AreaChart, Area
} from 'recharts';
import { discoveryApi } from '../api/client';
import { ScoreBadge } from '../components/ScoreBadge';
import { TrendPill } from '../components/TrendPill';
import { BreakoutPill } from '../components/BreakoutPill';
import { StockNewsSection } from '../news/components/StockNewsSection';
import { StockOwnershipSection } from '../ownership/components/StockOwnershipSection';

export const StockDetailPage = ({ symbol: initialSymbol, onNavigateToFundamental }) => {
  const [symbol, setSymbol] = useState(initialSymbol || 'RELIANCE');
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [explanation, setExplanation] = useState(null);
  const [candles, setCandles] = useState([]);
  const [indicators, setIndicators] = useState(null);
  const [error, setError] = useState(null);

  const loadData = async (sym) => {
    if (!sym) return;
    setLoading(true);
    setError(null);
    try {
      const [expRes, candleRes, indRes] = await Promise.all([
        discoveryApi.getStockExplanation(sym).catch(() => null),
        discoveryApi.getStockCandles(sym, 60).catch(() => []),
        discoveryApi.getIndicators(sym).catch(() => null)
      ]);
      setExplanation(expRes);
      setCandles(candleRes || []);
      setIndicators(indRes);
    } catch (err) {
      setError(`Failed to fetch stock research data for ${sym}: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialSymbol) {
      setSymbol(initialSymbol);
      loadData(initialSymbol);
    } else {
      loadData(symbol);
    }
  }, [initialSymbol]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchInput.trim()) {
      const s = searchInput.trim().toUpperCase();
      setSymbol(s);
      loadData(s);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      {/* Top Search & Symbol Header */}
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#38BDF8' }}>
            {symbol}
          </Typography>
          {explanation && (
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <ScoreBadge score={explanation.opportunity_score} type="opportunity" label="Opportunity" />
              <ScoreBadge score={explanation.risk_score} type="risk" label="Risk" />
              <ScoreBadge score={explanation.confidence_score} type="confidence" label="Confidence" />
            </Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          {onNavigateToFundamental && (
            <Button
              variant="outlined"
              color="primary"
              size="small"
              onClick={() => onNavigateToFundamental(symbol)}
              sx={{ fontWeight: 600, textTransform: 'none' }}
            >
              Fundamental Report 📊
            </Button>
          )}

          <Box component="form" onSubmit={handleSearch} sx={{ display: 'flex', gap: 1 }}>
            <TextField
              size="small"
              placeholder="Inspect Symbol (e.g. TCS)..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                  </InputAdornment>
                ),
              }}
              sx={{ width: 200 }}
            />
            <Button variant="outlined" type="submit">Inspect</Button>
          </Box>
        </Box>
      </Box>

      {/* Intraday Limitation Alert */}
      <Alert severity="info" sx={{ mb: 3, bgcolor: 'rgba(6, 182, 212, 0.1)', color: '#67E8F9', borderColor: 'rgba(6, 182, 212, 0.3)' }}>
        <strong>Intraday Notice:</strong> Screening models are computed on completed daily historical OHLCV sessions. 
        Live intraday tick and opening range breakout tracking requires an authorised real-time data provider.
      </Alert>

      {loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      )}

      {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

      {!loading && (
        <Grid container spacing={3}>
          {/* Left Column: Charts */}
          <Grid item xs={12} lg={8}>
            {/* Price Chart */}
            <Paper sx={{ p: 2.5, mb: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                  Historical Price & Moving Average Structure (60 Days)
                </Typography>
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Typography variant="caption" sx={{ color: '#38BDF8' }}>● Close</Typography>
                  <Typography variant="caption" sx={{ color: '#F59E0B' }}>● EMA 20</Typography>
                  <Typography variant="caption" sx={{ color: '#10B981' }}>● EMA 50</Typography>
                </Box>
              </Box>

              <Box sx={{ height: 320 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={candles} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="date" stroke="#64748B" fontSize={13} tickFormatter={(d) => d.slice(5)} />
                    <YAxis domain={['auto', 'auto']} stroke="#64748B" fontSize={13} orientation="right" />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1E293B', borderColor: 'rgba(255,255,255,0.1)', fontSize: 13 }}
                    />
                    <Line type="monotone" dataKey="close" stroke="#38BDF8" strokeWidth={2} dot={false} name="Close Price" />
                    {indicators?.high_20d && (
                      <ReferenceLine y={indicators.high_20d} stroke="#EF4444" strokeDasharray="3 3" label="20d Resistance" />
                    )}
                    {indicators?.low_20d && (
                      <ReferenceLine y={indicators.low_20d} stroke="#10B981" strokeDasharray="3 3" label="20d Support" />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </Box>
            </Paper>

            {/* Volume Subchart */}
            <Paper sx={{ p: 2.5 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5 }}>
                Daily Volume & Participation
              </Typography>
              <Box sx={{ height: 160 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={candles} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="date" stroke="#64748B" fontSize={12} tickFormatter={(d) => d.slice(5)} />
                    <YAxis stroke="#64748B" fontSize={12} orientation="right" />
                    <Tooltip contentStyle={{ backgroundColor: '#1E293B', fontSize: 12 }} />
                    <Bar dataKey="volume" fill="#06B6D4" name="Volume" />
                  </ComposedChart>
                </ResponsiveContainer>
              </Box>
            </Paper>
          </Grid>

          {/* Right Column: Evidence Tree & Indicators */}
          <Grid item xs={12} lg={4}>
            {/* Selection Evidence Card */}
            <Paper sx={{ p: 2.5, mb: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                Selection Evidence Tree
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
                {explanation?.summary || 'No evaluation summary recorded.'}
              </Typography>

              <Divider sx={{ my: 1.5 }} />

              <Typography variant="subtitle2" sx={{ color: 'primary.light', fontWeight: 600, mb: 1 }}>
                Positive Technical Drivers
              </Typography>
              <List dense sx={{ mb: 2 }}>
                {explanation?.positive_factors?.map((fact, idx) => (
                  <ListItem key={idx} disableGutters sx={{ alignItems: 'flex-start', py: 0.5 }}>
                    <ListItemIcon sx={{ minWidth: 26, mt: 0.3 }}>
                      <CheckCircleOutlineIcon sx={{ color: '#10B981', fontSize: 18 }} />
                    </ListItemIcon>
                    <ListItemText primary={<Typography variant="body2">{fact}</Typography>} />
                  </ListItem>
                ))}
                {(!explanation?.positive_factors || explanation.positive_factors.length === 0) && (
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>No positive catalysts flagged.</Typography>
                )}
              </List>

              <Divider sx={{ my: 1.5 }} />

              <Typography variant="subtitle2" sx={{ color: 'warning.light', fontWeight: 600, mb: 1 }}>
                Risk & Caution Factors
              </Typography>
              <List dense>
                {explanation?.caution_factors?.map((fact, idx) => (
                  <ListItem key={idx} disableGutters sx={{ alignItems: 'flex-start', py: 0.5 }}>
                    <ListItemIcon sx={{ minWidth: 26, mt: 0.3 }}>
                      <WarningAmberIcon sx={{ color: '#F59E0B', fontSize: 18 }} />
                    </ListItemIcon>
                    <ListItemText primary={<Typography variant="body2">{fact}</Typography>} />
                  </ListItem>
                ))}
                {(!explanation?.caution_factors || explanation.caution_factors.length === 0) && (
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>No critical risk flags.</Typography>
                )}
              </List>
            </Paper>

            {/* Key Indicators Snapshot */}
            <Paper sx={{ p: 2.5 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                Quantitative Snapshot
              </Typography>
              <Grid container spacing={1.5}>
                <Grid item xs={6}>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>RSI (14)</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>
                    {indicators?.rsi_14 ? indicators.rsi_14.toFixed(1) : '-'}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>ADX (14)</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>
                    {indicators?.adx_14 ? indicators.adx_14.toFixed(1) : '-'}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>ATR (14)</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>
                    {indicators?.atr_14 ? `₹${indicators.atr_14.toFixed(2)} (${indicators.atr_pct?.toFixed(1)}%)` : '-'}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>20d Resistance</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>
                    {indicators?.high_20d ? `₹${indicators.high_20d.toFixed(2)}` : '-'}
                  </Typography>
                </Grid>
              </Grid>
            </Paper>
          </Grid>

          {/* Full-width Stock News & Catalyst Section */}
          <Grid item xs={12}>
            <StockNewsSection symbol={symbol} />
          </Grid>

          {/* Full-width Stock Ownership & Institutional Flow Section */}
          <Grid item xs={12}>
            <StockOwnershipSection symbol={symbol} />
          </Grid>
        </Grid>
      )}
    </Box>
  );
};

