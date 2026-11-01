import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Grid, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip, Button, CircularProgress,
  Alert, Card, CardContent, Divider, Stack
} from '@mui/material';
import SyncIcon from '@mui/icons-material/Sync';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import PublicIcon from '@mui/icons-material/Public';
import ShowChartIcon from '@mui/icons-material/ShowChart';

import { ownershipApi } from '../api/ownershipClient';
import OwnershipSignalBadge from '../components/OwnershipSignalBadge';

const formatPP = (val) => {
  if (val === undefined || val === null || isNaN(val)) return '0.00 pp';
  const num = Number(val);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(2)} pp`;
};

const formatINR = (val) => {
  if (val === undefined || val === null || isNaN(val)) return '₹0 Cr';
  const num = Number(val);
  const sign = num > 0 ? '+' : '';
  return `${sign}₹${num.toLocaleString('en-IN', { maximumFractionDigits: 1 })} Cr`;
};

export const OwnershipOverviewDashboard = ({ onSelectStock }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);

  const fetchDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ownershipApi.getDashboard();
      setData(res);
    } catch (err) {
      console.error('Error fetching ownership dashboard:', err);
      setError('Failed to load institutional ownership dashboard.');
    } finally {
      setLoading(false);
    }
  };

  const handleBatchSync = async () => {
    setSyncing(true);
    try {
      await ownershipApi.batchSyncOwnership();
      await fetchDashboard();
    } catch (err) {
      console.error('Error batch syncing ownership:', err);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <Box sx={{ p: 6, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <CircularProgress />
        <Typography variant="body2" sx={{ mt: 2 }} color="text.secondary">
          Loading institutional money flow intelligence & filings...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ my: 3 }}>
        {error}
      </Alert>
    );
  }

  const {
    market_flows_recent = [],
    latest_market_cash_flows = [],
    sector_flows = [],
    top_foreign_accumulation = [],
    top_foreign_distribution = [],
    critical_pledge_alerts = []
  } = data || {};

  const marketFlows = market_flows_recent.length > 0 ? market_flows_recent : latest_market_cash_flows;

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Title & Batch Action */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AccountBalanceIcon sx={{ color: '#10b981' }} />
            Institutional Ownership & Foreign Money Flow Intelligence
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Tracking quarterly FII/FPI & DII shareholding disclosures and daily exchange cash market activity across Indian equities.
          </Typography>
        </Box>

        <Button
          variant="contained"
          color="primary"
          startIcon={<SyncIcon />}
          onClick={handleBatchSync}
          disabled={syncing}
          sx={{ textTransform: 'none', fontWeight: 600 }}
        >
          {syncing ? 'Syncing Filings...' : 'Batch Sync Shareholdings'}
        </Button>
      </Box>

      {/* Section 1: Daily Exchange Cash Flow (Separate from Quarterly Holdings) */}
      <Paper sx={{ p: 2.5, mb: 3, borderRadius: 2, border: '1px solid rgba(255, 255, 255, 0.08)' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
          <Box>
            <Typography variant="subtitle1" fontWeight={700}>
              Daily Exchange-Wide Institutional Cash Market Activity (₹ Crores)
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Strictly aggregated exchange net turnover from NSE/BSE daily disclosures. Kept strictly distinct from quarterly company filings.
            </Typography>
          </Box>
          <Chip size="small" label="Daily Cash Market" color="info" variant="outlined" />
        </Box>

        <TableContainer sx={{ maxHeight: 240 }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Trading Date</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>FII Gross Buy</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>FII Gross Sell</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>FII Net Flow</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>DII Gross Buy</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>DII Gross Sell</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>DII Net Flow</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {marketFlows.map((row, idx) => {
                const fiiNet = Number(row.fii_net_crores || 0);
                const diiNet = Number(row.dii_net_crores || 0);

                return (
                  <TableRow key={idx} hover>
                    <TableCell sx={{ fontSize: '0.875rem', fontWeight: 600 }}>{row.trade_date}</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem' }}>₹{Number(row.fii_buy_crores || 0).toFixed(1)} Cr</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem' }}>₹{Number(row.fii_sell_crores || 0).toFixed(1)} Cr</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: fiiNet >= 0 ? '#10b981' : '#ef4444' }}>
                      {formatINR(fiiNet)}
                    </TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem' }}>₹{Number(row.dii_buy_crores || 0).toFixed(1)} Cr</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem' }}>₹{Number(row.dii_sell_crores || 0).toFixed(1)} Cr</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: diiNet >= 0 ? '#10b981' : '#ef4444' }}>
                      {formatINR(diiNet)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Section 2: Sector-wise Institutional Flow Aggregation */}
      <Paper sx={{ p: 2.5, mb: 3, borderRadius: 2, border: '1px solid rgba(255, 255, 255, 0.08)' }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 0.5 }}>
          Sector-Wise Institutional Money Flow Aggregation
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
          Quarterly change in weighted institutional stakes across primary sectors.
        </Typography>

        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Sector Name</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Avg FII Stake</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>FII Flow (pp)</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Avg DII Stake</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>DII Flow (pp)</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Total Institutional Stake</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sector_flows.map((sec, idx) => (
                <TableRow key={idx} hover>
                  <TableCell sx={{ fontSize: '0.875rem', fontWeight: 600 }}>{sec.sector}</TableCell>
                  <TableCell align="right" sx={{ fontSize: '0.875rem' }}>{Number(sec.avg_fii_holding || 0).toFixed(2)}%</TableCell>
                  <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: (sec.fii_change_pp || 0) >= 0 ? '#10b981' : '#ef4444' }}>
                    {formatPP(sec.fii_change_pp)}
                  </TableCell>
                  <TableCell align="right" sx={{ fontSize: '0.875rem' }}>{Number(sec.avg_dii_holding || 0).toFixed(2)}%</TableCell>
                  <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: (sec.dii_change_pp || 0) >= 0 ? '#10b981' : '#ef4444' }}>
                    {formatPP(sec.dii_change_pp)}
                  </TableCell>
                  <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#10b981' }}>
                    {(Number(sec.avg_fii_holding || 0) + Number(sec.avg_dii_holding || 0)).toFixed(2)}%
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Section 3: Foreign Accumulation vs Distribution Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        {/* Top Foreign Inflows */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid rgba(16, 185, 129, 0.3)', bgcolor: 'rgba(16, 185, 129, 0.02)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <TrendingUpIcon sx={{ color: '#10b981' }} />
              <Typography variant="subtitle1" fontWeight={700} color="#10b981">
                Foreign Money Coming In (Top FII Inflows)
              </Typography>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
              Stocks recording the highest foreign institutional accumulation in percentage points (pp).
            </Typography>

            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>FII Stake</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Change (pp)</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {top_foreign_accumulation.map((item, idx) => (
                    <TableRow key={idx} hover>
                      <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                        {item.symbol}
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.75rem' }}>
                          {item.company_name}
                        </Typography>
                      </TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem' }}>{Number(item.fii_holding || 0).toFixed(2)}%</TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#10b981' }}>
                        {formatPP(item.fii_change_pp)}
                      </TableCell>
                      <TableCell align="center">
                        <Button
                          size="small"
                          variant="text"
                          onClick={() => onSelectStock && onSelectStock(item.symbol)}
                          sx={{ fontSize: '0.8rem', textTransform: 'none' }}
                        >
                          Analyze
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>

        {/* Top Foreign Outflows */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid rgba(239, 68, 68, 0.3)', bgcolor: 'rgba(239, 68, 68, 0.02)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <TrendingDownIcon sx={{ color: '#ef4444' }} />
              <Typography variant="subtitle1" fontWeight={700} color="#ef4444">
                Foreign Money Going Out (Top FII Outflows)
              </Typography>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
              Stocks recording notable foreign institutional selling and exposure reduction.
            </Typography>

            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>FII Stake</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Change (pp)</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {top_foreign_distribution.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} align="center" sx={{ py: 3, color: 'text.secondary', fontSize: '0.875rem' }}>
                        No sharp foreign distributions detected in current filings.
                      </TableCell>
                    </TableRow>
                  ) : (
                    top_foreign_distribution.map((item, idx) => (
                      <TableRow key={idx} hover>
                        <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                          {item.symbol}
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.75rem' }}>
                            {item.company_name}
                          </Typography>
                        </TableCell>
                        <TableCell align="right" sx={{ fontSize: '0.875rem' }}>{Number(item.fii_holding || 0).toFixed(2)}%</TableCell>
                        <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#ef4444' }}>
                          {formatPP(item.fii_change_pp)}
                        </TableCell>
                        <TableCell align="center">
                          <Button
                            size="small"
                            variant="text"
                            onClick={() => onSelectStock && onSelectStock(item.symbol)}
                            sx={{ fontSize: '0.8rem', textTransform: 'none' }}
                          >
                            Analyze
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>
      </Grid>

      {/* Section 4: Critical Promoter Pledge Alerts */}
      {critical_pledge_alerts.length > 0 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid rgba(239, 68, 68, 0.4)', bgcolor: 'rgba(239, 68, 68, 0.03)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <WarningAmberIcon sx={{ color: '#ef4444' }} />
            <Typography variant="subtitle1" fontWeight={700} color="#ef4444">
              Critical Promoter Pledge Risk Monitor (&ge; 20% Promoter Encumbrance)
            </Typography>
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            High promoter encumbrance introduces severe liquidation vulnerability during market stress.
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Company Name</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Promoter Holding</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Pledged % of Promoter</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Pledged % of Total</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {critical_pledge_alerts.map((row, idx) => (
                  <TableRow key={idx} hover>
                    <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{row.symbol}</TableCell>
                    <TableCell sx={{ fontSize: '0.875rem' }}>{row.company_name}</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem' }}>{Number(row.promoter_holding || 0).toFixed(2)}%</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 800, color: '#ef4444' }}>
                      {Number(row.promoter_pledged_percent || 0).toFixed(2)}%
                    </TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#ef4444' }}>
                      {Number(row.pledged_shares_percent_of_total || 0).toFixed(2)}%
                    </TableCell>
                    <TableCell align="center">
                      <Chip size="small" label="High Pledge Alert" color="error" sx={{ fontSize: '0.75rem' }} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </Box>
  );
};

export default OwnershipOverviewDashboard;
