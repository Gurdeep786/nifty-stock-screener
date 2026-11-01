import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Paper, Tabs, Tab, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Chip,
  Button, CircularProgress, Alert, Grid, Card, CardContent
} from '@mui/material';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import SecurityIcon from '@mui/icons-material/Security';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';

import { ownershipApi } from '../api/ownershipClient';

const formatPP = (val) => {
  if (val === undefined || val === null || isNaN(val)) return '0.00 pp';
  const num = Number(val);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(2)} pp`;
};

export const DomesticMoneyFlowPage = ({ onSelectStock }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(0);

  const fetchDomesticFlow = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ownershipApi.getDomesticMoneyFlow();
      setData(res);
    } catch (err) {
      console.error('Error fetching domestic money flow:', err);
      setError('Failed to fetch domestic institutional intelligence.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDomesticFlow();
  }, []);

  if (loading) {
    return (
      <Box sx={{ p: 6, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <CircularProgress />
        <Typography variant="body2" sx={{ mt: 2 }} color="text.secondary">
          Analyzing Domestic Institutional (Mutual Funds & Insurance) Money Flows...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error" sx={{ m: 3 }}>{error}</Alert>;
  }

  const {
    domestic_accumulation = [],
    mutual_funds_buying = [],
    insurance_buying = [],
    domestic_absorbing_foreign_exit = []
  } = data || {};

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AccountBalanceIcon sx={{ color: '#06b6d4' }} />
          Domestic Institutional Flow Intelligence (DII & Mutual Funds)
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Tracking local mutual fund SIP flows, LIC/insurance long-term investments, and domestic institutional absorption.
        </Typography>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(6, 182, 212, 0.05)', border: '1px solid rgba(6, 182, 212, 0.2)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">DII Accumulation</Typography>
              <Typography variant="h5" fontWeight={800} color="#06b6d4">
                {domestic_accumulation.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">Stocks with DII buying</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Mutual Funds Buying</Typography>
              <Typography variant="h5" fontWeight={800} color="#10b981">
                {mutual_funds_buying.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">Active MF accumulation</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(139, 92, 246, 0.05)', border: '1px solid rgba(139, 92, 246, 0.2)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Insurance / LIC Buying</Typography>
              <Typography variant="h5" fontWeight={800} color="#8b5cf6">
                {insurance_buying.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">Long-term balance sheet capital</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(245, 158, 11, 0.05)', border: '1px solid rgba(245, 158, 11, 0.2)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Domestic Absorption</Typography>
              <Typography variant="h5" fontWeight={800} color="#f59e0b">
                {domestic_absorbing_foreign_exit.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">DII buying during FII selling</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Tabs */}
      <Paper sx={{ mb: 3, borderRadius: 2, border: '1px solid divider' }}>
        <Tabs
          value={activeTab}
          onChange={(e, val) => setActiveTab(val)}
          indicatorColor="primary"
          textColor="primary"
          variant="scrollable"
          scrollButtons="auto"
        >
          <Tab icon={<TrendingUpIcon />} iconPosition="start" label={`Overall DII Inflow (${domestic_accumulation.length})`} />
          <Tab icon={<AccountBalanceIcon />} iconPosition="start" label={`Mutual Funds Accumulation (${mutual_funds_buying.length})`} />
          <Tab icon={<SecurityIcon />} iconPosition="start" label={`Insurance Holdings (${insurance_buying.length})`} />
          <Tab icon={<CompareArrowsIcon />} iconPosition="start" label={`Domestic Absorption (${domestic_absorbing_foreign_exit.length})`} />
        </Tabs>
      </Paper>

      {/* Tab 0: DII Accumulation */}
      {activeTab === 0 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid divider' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
            Domestic Institutional Investor (DII) Accumulation
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Companies recording continuous domestic capital inflows in percentage points (pp).
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Company Name</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>DII Stake</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Change (pp)</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Consecutive Quarters</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Classification</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {domestic_accumulation.map((item, idx) => (
                  <TableRow key={idx} hover>
                    <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{item.symbol}</TableCell>
                    <TableCell sx={{ fontSize: '0.875rem' }}>{item.company_name}</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                      {Number(item.dii_holding || 0).toFixed(2)}%
                    </TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#06b6d4' }}>
                      {formatPP(item.dii_change_pp)}
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        size="small"
                        label={`${item.consecutive_quarters} Quarters`}
                        color="info"
                        variant={item.consecutive_quarters >= 3 ? 'filled' : 'outlined'}
                        sx={{ fontSize: '0.75rem' }}
                      />
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.875rem' }}>
                      <Chip size="small" label={item.classification.replace(/_/g, ' ')} variant="outlined" sx={{ fontSize: '0.75rem' }} />
                    </TableCell>
                    <TableCell align="center">
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => onSelectStock && onSelectStock(item.symbol)}
                        sx={{ fontSize: '0.8rem', textTransform: 'none' }}
                      >
                        Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {/* Tab 1: Mutual Funds Buying */}
      {activeTab === 1 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid divider' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
            Mutual Funds Accumulation
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Companies where domestic equity mutual fund schemes have increased their percentage holdings.
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Company Name</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>MF Holding %</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>MF Change (pp)</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {mutual_funds_buying.map((item, idx) => (
                  <TableRow key={idx} hover>
                    <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{item.symbol}</TableCell>
                    <TableCell sx={{ fontSize: '0.875rem' }}>{item.company_name}</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                      {Number(item.mutual_funds_holding || 0).toFixed(2)}%
                    </TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#10b981' }}>
                      {formatPP(item.mutual_fund_change_pp)}
                    </TableCell>
                    <TableCell align="center">
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => onSelectStock && onSelectStock(item.symbol)}
                        sx={{ fontSize: '0.8rem', textTransform: 'none' }}
                      >
                        Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {/* Tab 2: Insurance Holdings */}
      {activeTab === 2 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid divider' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
            Insurance Companies & Long-Term Institutional Holdings
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            High insurance holding (LIC, SBI Life, HDFC Life) indicates long-term institutional stability.
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Company Name</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Insurance Holding %</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Change (pp)</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {insurance_buying.map((item, idx) => (
                  <TableRow key={idx} hover>
                    <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{item.symbol}</TableCell>
                    <TableCell sx={{ fontSize: '0.875rem' }}>{item.company_name}</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                      {Number(item.insurance_holding || 0).toFixed(2)}%
                    </TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#8b5cf6' }}>
                      {formatPP(item.insurance_change_pp)}
                    </TableCell>
                    <TableCell align="center">
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => onSelectStock && onSelectStock(item.symbol)}
                        sx={{ fontSize: '0.8rem', textTransform: 'none' }}
                      >
                        Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {/* Tab 3: Domestic Absorption */}
      {activeTab === 3 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid divider' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
            Domestic Institutional Absorption (DII Buying vs FII Selling)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Crucial divergence: Stocks where foreign investors have been net sellers, but domestic institutions are strongly absorbing supply.
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Company Name</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>DII Flow (pp)</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>FII Flow (pp)</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Net Institutional Drift</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {domestic_absorbing_foreign_exit.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                      No significant domestic absorption divergences detected in current filings.
                    </TableCell>
                  </TableRow>
                ) : (
                  domestic_absorbing_foreign_exit.map((item, idx) => (
                    <TableRow key={idx} hover>
                      <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{item.symbol}</TableCell>
                      <TableCell sx={{ fontSize: '0.875rem' }}>{item.company_name}</TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#06b6d4' }}>
                        {formatPP(item.dii_change_pp)}
                      </TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#ef4444' }}>
                        {formatPP(item.fii_change_pp)}
                      </TableCell>
                      <TableCell align="center">
                        <Chip
                          size="small"
                          label={formatPP((item.dii_change_pp || 0) + (item.fii_change_pp || 0))}
                          color={(item.dii_change_pp || 0) + (item.fii_change_pp || 0) >= 0 ? 'success' : 'warning'}
                          sx={{ fontSize: '0.75rem' }}
                        />
                      </TableCell>
                      <TableCell align="center">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => onSelectStock && onSelectStock(item.symbol)}
                          sx={{ fontSize: '0.8rem', textTransform: 'none' }}
                        >
                          Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </Box>
  );
};

export default DomesticMoneyFlowPage;

