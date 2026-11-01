import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Paper, Tabs, Tab, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Chip,
  Button, CircularProgress, Alert, Grid, Card, CardContent
} from '@mui/material';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import ShieldIcon from '@mui/icons-material/Shield';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';

import { ownershipApi } from '../api/ownershipClient';

const formatPP = (val) => {
  if (val === undefined || val === null || isNaN(val)) return '0.00 pp';
  const num = Number(val);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(2)} pp`;
};

export const PromoterPledgeMonitorPage = ({ onSelectStock }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(0);

  const fetchPledgeMonitor = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ownershipApi.getPromoterPledgeMonitor();
      setData(res);
    } catch (err) {
      console.error('Error fetching promoter pledge monitor:', err);
      setError('Failed to fetch promoter ownership and pledge risk data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPledgeMonitor();
  }, []);

  if (loading) {
    return (
      <Box sx={{ p: 6, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <CircularProgress />
        <Typography variant="body2" sx={{ mt: 2 }} color="text.secondary">
          Analyzing promoter holding disclosures and encumbrance / pledge risks...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error" sx={{ m: 3 }}>{error}</Alert>;
  }

  const {
    critical_pledge_alerts = [],
    promoter_buying = [],
    promoter_selling = [],
    clean_promoter_holdings = []
  } = data || {};

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ShieldIcon sx={{ color: '#8b5cf6' }} />
          Promoter Holding & Critical Pledge Risk Monitor
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Monitoring promoter confidence signals (stake increases) and detecting hazardous promoter share encumbrances (&ge; 20% pledge).
        </Typography>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Critical Pledge Alerts</Typography>
              <Typography variant="h5" fontWeight={800} color="#ef4444">
                {critical_pledge_alerts.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">&ge; 20% promoter stake pledged</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Promoter Buying</Typography>
              <Typography variant="h5" fontWeight={800} color="#10b981">
                {promoter_buying.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">Promoters increasing stake</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(245, 158, 11, 0.05)', border: '1px solid rgba(245, 158, 11, 0.2)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Promoter Selling</Typography>
              <Typography variant="h5" fontWeight={800} color="#f59e0b">
                {promoter_selling.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">Promoters trimming stake</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ bgcolor: 'rgba(6, 182, 212, 0.05)', border: '1px solid rgba(6, 182, 212, 0.2)', borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Typography variant="caption" color="text.secondary">Clean / Zero Pledge</Typography>
              <Typography variant="h5" fontWeight={800} color="#06b6d4">
                {clean_promoter_holdings.length}
              </Typography>
              <Typography variant="caption" color="text.secondary">0.00% encumbrance</Typography>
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
          <Tab icon={<WarningAmberIcon />} iconPosition="start" label={`Critical Pledge Alerts (${critical_pledge_alerts.length})`} />
          <Tab icon={<TrendingUpIcon />} iconPosition="start" label={`Promoter Buying (${promoter_buying.length})`} />
          <Tab icon={<TrendingDownIcon />} iconPosition="start" label={`Promoter Selling (${promoter_selling.length})`} />
          <Tab icon={<CheckCircleOutlineIcon />} iconPosition="start" label={`Clean / Zero Pledge (${clean_promoter_holdings.length})`} />
        </Tabs>
      </Paper>

      {/* Tab 0: Critical Pledge Alerts */}
      {activeTab === 0 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid rgba(239, 68, 68, 0.3)' }}>
          <Typography variant="subtitle1" fontWeight={700} color="#ef4444" sx={{ mb: 1 }}>
            High Encumbrance & Critical Pledge Risk Alert (&ge; 20%)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Companies where promoters have pledged a significant fraction of their equity to borrow funds. If share prices crash, lenders may liquidate pledged shares in open market margin calls.
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(239, 68, 68, 0.05)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Company Name</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Promoter Stake</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Pledged % of Promoter</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Pledged % of Total Shares</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Risk Rating</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {critical_pledge_alerts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                      No critical promoter pledge risks detected among tracked companies.
                    </TableCell>
                  </TableRow>
                ) : (
                  critical_pledge_alerts.map((row, idx) => (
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
                        <Chip size="small" label="CRITICAL RISK" color="error" sx={{ fontSize: '0.75rem' }} />
                      </TableCell>
                      <TableCell align="center">
                        <Button
                          size="small"
                          variant="outlined"
                          color="error"
                          onClick={() => onSelectStock && onSelectStock(row.symbol)}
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

      {/* Tab 1: Promoter Buying */}
      {activeTab === 1 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid divider' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
            Promoter Buying & Confidence Expansion
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Companies where promoters have increased their equity stake QoQ, signaling high insider confidence in future prospects.
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Company Name</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Current Promoter %</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Change (pp)</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Pledge %</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {promoter_buying.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                      No promoter stake increases recorded in the current quarter.
                    </TableCell>
                  </TableRow>
                ) : (
                  promoter_buying.map((row, idx) => (
                    <TableRow key={idx} hover>
                      <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{row.symbol}</TableCell>
                      <TableCell sx={{ fontSize: '0.875rem' }}>{row.company_name}</TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                        {Number(row.promoter_holding || 0).toFixed(2)}%
                      </TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 800, color: '#10b981' }}>
                        {formatPP(row.promoter_change_pp)}
                      </TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem' }}>
                        {Number(row.promoter_pledged_percent || 0).toFixed(2)}%
                      </TableCell>
                      <TableCell align="center">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => onSelectStock && onSelectStock(row.symbol)}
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

      {/* Tab 2: Promoter Selling */}
      {activeTab === 2 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid divider' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
            Promoter Selling & Stake Reduction
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Companies where promoter ownership has decreased QoQ through open market sales, OFS, or secondary placements.
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Company Name</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Current Promoter %</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Change (pp)</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Pledge %</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {promoter_selling.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                      No promoter stake reductions recorded in current filings.
                    </TableCell>
                  </TableRow>
                ) : (
                  promoter_selling.map((row, idx) => (
                    <TableRow key={idx} hover>
                      <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{row.symbol}</TableCell>
                      <TableCell sx={{ fontSize: '0.875rem' }}>{row.company_name}</TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                        {Number(row.promoter_holding || 0).toFixed(2)}%
                      </TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 800, color: '#ef4444' }}>
                        {formatPP(row.promoter_change_pp)}
                      </TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem' }}>
                        {Number(row.promoter_pledged_percent || 0).toFixed(2)}%
                      </TableCell>
                      <TableCell align="center">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => onSelectStock && onSelectStock(row.symbol)}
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

      {/* Tab 3: Clean / Zero Pledge */}
      {activeTab === 3 && (
        <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid divider' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
            Clean Promoter Balance Sheets (Zero Encumbrance)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Companies with zero promoter shares pledged, or institutionally owned corporations with professional management.
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Symbol</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Company Name</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Promoter Holding</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Pledge %</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Management Profile</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {clean_promoter_holdings.map((row, idx) => (
                  <TableRow key={idx} hover>
                    <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{row.symbol}</TableCell>
                    <TableCell sx={{ fontSize: '0.875rem' }}>{row.company_name}</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                      {Number(row.promoter_holding || 0).toFixed(2)}%
                    </TableCell>
                    <TableCell align="center">
                      <Chip size="small" label="0.00% Pledged" color="success" variant="outlined" sx={{ fontSize: '0.75rem' }} />
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.875rem' }}>
                      {Number(row.promoter_holding || 0) === 0 ? (
                        <Chip size="small" label="Professionally Managed (Institutional)" color="info" sx={{ fontSize: '0.75rem' }} />
                      ) : (
                        <Chip size="small" label="Promoter Backed (Unencumbered)" variant="outlined" sx={{ fontSize: '0.75rem' }} />
                      )}
                    </TableCell>
                    <TableCell align="center">
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => onSelectStock && onSelectStock(row.symbol)}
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
    </Box>
  );
};

export default PromoterPledgeMonitorPage;

