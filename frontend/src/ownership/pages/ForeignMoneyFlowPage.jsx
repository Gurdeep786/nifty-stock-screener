import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Paper, Tabs, Tab, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Chip,
  Button, CircularProgress, Alert, Grid, Card, CardContent
} from '@mui/material';
import PublicIcon from '@mui/icons-material/Public';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import PersonRemoveIcon from '@mui/icons-material/PersonRemove';

import { ownershipApi } from '../api/ownershipClient';

const formatPP = (val) => {
  if (val === undefined || val === null || isNaN(val)) return '0.00 pp';
  const num = Number(val);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(2)} pp`;
};

export const ForeignMoneyFlowPage = ({ onSelectStock }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(0);

  const fetchForeignFlow = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ownershipApi.getForeignMoneyFlow();
      setData(res);
    } catch (err) {
      console.error('Error fetching foreign money flow:', err);
      setError('Failed to fetch foreign investor intelligence.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForeignFlow();
  }, []);

  if (loading) {
    return (
      <Box sx={{ p: 6, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <CircularProgress />
        <Typography variant="body2" sx={{ mt: 2 }} color="text.secondary">
          Analyzing foreign institutional entries, exits, and multi-quarter accumulation...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error" sx={{ m: 3 }}>{error}</Alert>;
  }

  const {
    foreign_money_in = [],
    foreign_money_out = [],
    new_foreign_entries = [],
    foreign_exits = []
  } = data || {};

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Page Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PublicIcon sx={{ color: '#10b981' }} />
          Foreign Institutional Money Flow Intelligence (FII / FPI)
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Tracking global institutional capital rotation across Indian equities. Identifying continuous accumulation and liquidation trends.
        </Typography>
      </Box>

      {/* Summary KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Foreign Inflow Stocks</Typography>
              <Typography variant="h5" fontWeight={800} color="#10b981">
                {foreign_money_in.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">FII stake increasing</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Foreign Outflow Stocks</Typography>
              <Typography variant="h5" fontWeight={800} color="#ef4444">
                {foreign_money_out.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">FII stake declining</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(6, 182, 212, 0.05)', border: '1px solid rgba(6, 182, 212, 0.2)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">New Foreign Entries</Typography>
              <Typography variant="h5" fontWeight={800} color="#06b6d4">
                {new_foreign_entries.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">New disclosed &gt; 1% stakes</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(245, 158, 11, 0.05)', border: '1px solid rgba(245, 158, 11, 0.2)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Foreign Exits</Typography>
              <Typography variant="h5" fontWeight={800} color="#f59e0b">
                {foreign_exits.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">Stakes trimmed below 1%</Typography>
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
          <Tab icon={<TrendingUpIcon />} iconPosition="start" label={`Foreign Inflow (${foreign_money_in.length})`} />
          <Tab icon={<TrendingDownIcon />} iconPosition="start" label={`Foreign Outflow (${foreign_money_out.length})`} />
          <Tab icon={<PersonAddIcon />} iconPosition="start" label={`New Foreign Entries (${new_foreign_entries.length})`} />
          <Tab icon={<PersonRemoveIcon />} iconPosition="start" label={`Foreign Exits (${foreign_exits.length})`} />
        </Tabs>
      </Paper>

      {/* Tab 0: Foreign Inflows */}
      {activeTab === 0 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid divider' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
            Foreign Money Coming In (Institutional Accumulation)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Companies where foreign institutional investors are expanding ownership. Percentage points (pp) indicate quarterly change.
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Company Name</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Current FII %</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Change (pp)</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Consecutive Quarters</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Classification</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {foreign_money_in.map((item, idx) => (
                  <TableRow key={idx} hover>
                    <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{item.symbol}</TableCell>
                    <TableCell sx={{ fontSize: '0.875rem' }}>{item.company_name}</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                      {Number(item.fii_holding || 0).toFixed(2)}%
                    </TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#10b981' }}>
                      {formatPP(item.fii_change_pp)}
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        size="small"
                        label={`${item.consecutive_quarters} Quarters`}
                        color="success"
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

      {/* Tab 1: Foreign Outflows */}
      {activeTab === 1 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid divider' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
            Foreign Money Going Out (Institutional Distribution)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Companies where foreign institutional investors are reducing exposure or liquidating positions.
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Company Name</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Current FII %</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Change (pp)</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Consecutive Quarters</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Classification</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {foreign_money_out.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                      No companies with notable foreign distribution in current filings.
                    </TableCell>
                  </TableRow>
                ) : (
                  foreign_money_out.map((item, idx) => (
                    <TableRow key={idx} hover>
                      <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{item.symbol}</TableCell>
                      <TableCell sx={{ fontSize: '0.875rem' }}>{item.company_name}</TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                        {Number(item.fii_holding || 0).toFixed(2)}%
                      </TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#ef4444' }}>
                        {formatPP(item.fii_change_pp)}
                      </TableCell>
                      <TableCell align="center">
                        <Chip size="small" label={`${item.consecutive_quarters} Quarters`} color="error" variant="outlined" sx={{ fontSize: '0.75rem' }} />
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
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {/* Tab 2: New Foreign Entries */}
      {activeTab === 2 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid divider' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
            New Disclosed Foreign Institutional Entries (&gt; 1% Holding)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Sovereign funds, global asset managers, and offshore funds newly appearing in regulatory filings.
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Foreign Shareholder</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Reported Stake</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Reporting Quarter</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Status</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {new_foreign_entries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                      No new major foreign entry disclosures in this reporting cycle.
                    </TableCell>
                  </TableRow>
                ) : (
                  new_foreign_entries.map((entry, idx) => (
                    <TableRow key={idx} hover>
                      <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{entry.symbol}</TableCell>
                      <TableCell sx={{ fontSize: '0.875rem', fontWeight: 600 }}>{entry.shareholder_name}</TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 800, color: '#10b981' }}>
                        {Number(entry.holding_percentage || 0).toFixed(2)}%
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.875rem' }}>{entry.period}</TableCell>
                      <TableCell align="center">
                        <Chip size="small" label="Fresh Entry" color="success" sx={{ fontSize: '0.75rem' }} />
                      </TableCell>
                      <TableCell align="center">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => onSelectStock && onSelectStock(entry.symbol)}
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

      {/* Tab 3: Foreign Exits */}
      {activeTab === 3 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid divider' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
            Foreign Institutional Exits & Disclosure Disappearances
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Foreign funds that have liquidated positions or trimmed holdings below the mandatory 1% public disclosure threshold.
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Exiting Shareholder</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Previous Stake</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Exit Period</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Status</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {foreign_exits.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                      No complete foreign institutional exits detected in current filings.
                    </TableCell>
                  </TableRow>
                ) : (
                  foreign_exits.map((item, idx) => (
                    <TableRow key={idx} hover>
                      <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{item.symbol}</TableCell>
                      <TableCell sx={{ fontSize: '0.875rem', fontWeight: 600 }}>{item.shareholder_name}</TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#ef4444' }}>
                        {Number(item.previous_holding || 0).toFixed(2)}%
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.875rem' }}>{item.period}</TableCell>
                      <TableCell align="center">
                        <Chip size="small" label="Exit / Dropped < 1%" color="error" sx={{ fontSize: '0.75rem' }} />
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

export default ForeignMoneyFlowPage;

