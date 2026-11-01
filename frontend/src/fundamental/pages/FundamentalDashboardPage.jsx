import React, { useState, useEffect } from 'react';
import {
  Box, Grid, Paper, Typography, Button, CircularProgress, Chip,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  IconButton, Tooltip, Alert
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import MoneyOffIcon from '@mui/icons-material/MoneyOff';
import VerifiedIcon from '@mui/icons-material/Verified';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { fundamentalApi } from '../api/fundamentalClient';
import { FundamentalScoreBadge } from '../components/FundamentalScoreBadge';

export const FundamentalDashboardPage = ({ onSelectStock, onNavigateToScreener }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);

  const fetchDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fundamentalApi.getDashboard();
      setData(res);
    } catch (e) {
      setError('Failed to load fundamental dashboard data. Ensure backend is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleBatchSync = async () => {
    setSyncing(true);
    try {
      await fundamentalApi.batchSync(15);
      await fetchDashboard();
    } catch (e) {
      setError(`Batch sync failed: ${e.message}`);
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  const renderStockTable = (stocks = [], emptyText = 'No stocks in this category') => {
    if (!stocks || stocks.length === 0) {
      return (
        <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: 'center' }}>
          {emptyText}
        </Typography>
      );
    }

    return (
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
              <TableCell sx={{ fontWeight: 700 }}>Symbol</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Sector</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>Score</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>P/E</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>ROE</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>D/E</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {stocks.map((s) => (
              <TableRow
                key={s.symbol}
                hover
                onClick={() => onSelectStock && onSelectStock(s.symbol)}
                sx={{ cursor: 'pointer' }}
              >
                <TableCell>
                  <Typography variant="body2" fontWeight={700} color="primary.main">
                    {s.symbol}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 120, display: 'block' }}>
                    {s.company_name}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 100, display: 'block' }}>
                    {s.sector || 'General'}
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <FundamentalScoreBadge score={s.fundamental_score} category={s.category} size="small" />
                </TableCell>
                <TableCell align="right">{s.pe_ratio ? s.pe_ratio.toFixed(1) : 'N/A'}</TableCell>
                <TableCell align="right" sx={{ color: (s.roe || 0) >= 15 ? '#10b981' : 'inherit' }}>
                  {s.roe ? `${s.roe.toFixed(1)}%` : 'N/A'}
                </TableCell>
                <TableCell align="right" sx={{ color: (s.debt_to_equity || 0) > 1.5 ? '#ef4444' : 'inherit' }}>
                  {s.debt_to_equity !== null ? `${s.debt_to_equity.toFixed(2)}x` : 'N/A'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1400, mx: 'auto' }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h5" fontWeight={800}>
            Fundamental Discovery Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Financial Health, Solvency, Earnings Quality & Valuation Across Indian Equities
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Button
            variant="outlined"
            startIcon={syncing ? <CircularProgress size={16} /> : <RefreshIcon />}
            onClick={handleBatchSync}
            disabled={syncing}
          >
            {syncing ? 'Analyzing...' : 'Analyze NIFTY 500 Batch'}
          </Button>
          <Button
            variant="contained"
            endIcon={<ArrowForwardIcon />}
            onClick={onNavigateToScreener}
          >
            Open Fundamental Screener
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* KPI Cards */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2.5, bgcolor: 'background.paper', borderRadius: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                ANALYZED UNIVERSE
              </Typography>
              <VerifiedIcon sx={{ color: '#3b82f6' }} />
            </Box>
            <Typography variant="h4" fontWeight={800}>
              {data?.total_analyzed || 0}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Official consolidated/standalone statements
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2.5, bgcolor: 'background.paper', borderRadius: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                STRONG QUALITY STOCKS
              </Typography>
              <TrendingUpIcon sx={{ color: '#10b981' }} />
            </Box>
            <Typography variant="h4" fontWeight={800} color="#10b981">
              {(data?.strong_count || 0) + (data?.good_count || 0)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              High ROE, solid margins & conservative debt
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2.5, bgcolor: 'background.paper', borderRadius: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                HIGH DEBT EXPOSURE
              </Typography>
              <WarningAmberIcon sx={{ color: '#ef4444' }} />
            </Box>
            <Typography variant="h4" fontWeight={800} color="#ef4444">
              {data?.high_debt_count || 0}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Debt-to-Equity {'>'} 2.0x threshold
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2.5, bgcolor: 'background.paper', borderRadius: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                CASH FLOW CONCERNS
              </Typography>
              <MoneyOffIcon sx={{ color: '#f59e0b' }} />
            </Box>
            <Typography variant="h4" fontWeight={800} color="#f59e0b">
              {data?.cash_flow_concern_count || 0}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Negative CFO or cash conversion {'<'} 0.5x
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Discovery Clusters Grid */}
      <Grid container spacing={3}>
        {/* Top Fundamental Opportunities */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2.5, bgcolor: 'background.paper', borderRadius: 2, height: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" fontWeight={700}>
                Top Fundamental Opportunities
              </Typography>
              <Chip label="Highest Quality" size="small" color="success" />
            </Box>
            {renderStockTable(data?.top_fundamental_opportunities)}
          </Paper>
        </Grid>

        {/* Reasonable Valuation */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2.5, bgcolor: 'background.paper', borderRadius: 2, height: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" fontWeight={700}>
                Reasonable Valuation (P/E 10–25)
              </Typography>
              <Chip label="Fair Value" size="small" color="primary" />
            </Box>
            {renderStockTable(data?.reasonable_valuation_stocks)}
          </Paper>
        </Grid>

        {/* High Debt Risks */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2.5, bgcolor: 'background.paper', borderRadius: 2, height: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" fontWeight={700} color="#ef4444">
                High Debt & Solvency Risk
              </Typography>
              <Chip label="Debt > 2.0x" size="small" color="error" />
            </Box>
            {renderStockTable(data?.high_debt_risk_stocks)}
          </Paper>
        </Grid>

        {/* Cash Flow Concerns */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2.5, bgcolor: 'background.paper', borderRadius: 2, height: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" fontWeight={700} color="#f59e0b">
                Cash Flow & Conversion Concerns
              </Typography>
              <Chip label="Profit/Cash Gap" size="small" color="warning" />
            </Box>
            {renderStockTable(data?.cash_flow_concerns)}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default FundamentalDashboardPage;

