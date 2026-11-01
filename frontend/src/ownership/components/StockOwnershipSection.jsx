import React, { useState, useEffect } from 'react';
import {
  Box, Card, CardContent, Typography, Grid, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Paper, Chip,
  CircularProgress, Alert, Button, Stack, Divider
} from '@mui/material';
import SyncIcon from '@mui/icons-material/Sync';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import RemoveIcon from '@mui/icons-material/Remove';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import PublicIcon from '@mui/icons-material/Public';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';

import { ownershipApi } from '../api/ownershipClient';
import OwnershipDonutChart from './OwnershipDonutChart';
import OwnershipTrendChart from './OwnershipTrendChart';
import PromoterPledgeGauge from './PromoterPledgeGauge';
import OwnershipSignalBadge from './OwnershipSignalBadge';

const formatPP = (val) => {
  if (val === undefined || val === null || isNaN(val)) return '0.00 pp';
  const num = Number(val);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(2)} pp`;
};

const getPPColor = (val) => {
  const num = Number(val || 0);
  if (num > 0.05) return '#10b981';
  if (num < -0.05) return '#ef4444';
  return 'text.secondary';
};

export const StockOwnershipSection = ({ symbol }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);

  const fetchOwnership = async () => {
    if (!symbol) return;
    setLoading(true);
    setError(null);
    try {
      const res = await ownershipApi.getStockOwnership(symbol);
      setData(res);
    } catch (err) {
      console.error('Failed to fetch ownership data:', err);
      setError('Unable to load institutional ownership data for this stock.');
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await ownershipApi.syncStockOwnership(symbol);
      await fetchOwnership();
    } catch (err) {
      console.error('Failed to sync ownership:', err);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    fetchOwnership();
  }, [symbol]);

  const cur = data?.latest_pattern || data?.current_pattern;

  if (loading) {
    return (
      <Box sx={{ p: 4, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <CircularProgress size={32} />
        <Typography variant="body2" sx={{ ml: 2 }} color="text.secondary">
          Loading institutional ownership & shareholding patterns...
        </Typography>
      </Box>
    );
  }

  if (error || !data || !cur) {
    return (
      <Alert
        severity="info"
        action={
          <Button color="inherit" size="small" onClick={handleSync} disabled={syncing}>
            {syncing ? 'Syncing...' : 'Sync Filings'}
          </Button>
        }
        sx={{ my: 2 }}
      >
        {error || `No quarterly shareholding data recorded for ${symbol}. Click Sync Filings to retrieve public regulatory disclosures.`}
      </Alert>
    );
  }

  const prev = data.previous_pattern || (data.historical_patterns && data.historical_patterns.length > 1 ? data.historical_patterns[0] : null);
  const score = data.score || data.latest_score;
  const changes = data.changes_pp || {};

  const fiiChangePP = changes.fii_change_pp ?? data.fii_change_pp ?? (prev ? (cur.fii_holding - prev.fii_holding) : 0);
  const diiChangePP = changes.dii_change_pp ?? data.dii_change_pp ?? (prev ? (cur.dii_holding - prev.dii_holding) : 0);
  const promoterChangePP = changes.promoter_change_pp ?? data.promoter_change_pp ?? (prev ? (cur.promoter_holding - prev.promoter_holding) : 0);
  const publicChangePP = prev ? (cur.public_holding - prev.public_holding) : 0;
  const mfChangePP = prev ? (cur.mutual_funds_holding - prev.mutual_funds_holding) : 0;
  const insChangePP = prev ? (cur.insurance_holding - prev.insurance_holding) : 0;
  const bkChangePP = prev ? (cur.banks_fi_holding - prev.banks_fi_holding) : 0;

  const fiiConsecutive = score?.fii_consecutive_quarters ?? data.consecutive_fii_accumulation_quarters ?? 0;
  const diiConsecutive = score?.dii_consecutive_quarters ?? data.consecutive_dii_accumulation_quarters ?? 0;
  const promoterPledgeRisk = score?.promoter_pledge_status ?? data.promoter_classification ?? 'NO_PLEDGE';

  const pledgedOfPromoter = cur.promoter_pledged_pct ?? cur.promoter_pledged_percent ?? 0;
  const pledgedOfTotal = cur.promoter_pledged_total_pct ?? cur.pledged_shares_percent_of_total ?? 0;

  const shareholders = data.top_shareholders || data.disclosed_shareholders || [];
  const signals = score?.signals || data.signals || [];
  const intelligenceSummary = score?.rationale || data.intelligence_summary;

  const categories = [
    { label: 'Promoter & Promoter Group', curVal: cur.promoter_holding, prevVal: prev?.promoter_holding, pp: promoterChangePP, color: '#8b5cf6' },
    { label: 'Foreign Institutional Investors (FII/FPI)', curVal: cur.fii_holding, prevVal: prev?.fii_holding, pp: fiiChangePP, color: '#10b981' },
    { label: 'Domestic Institutional Investors (DII)', curVal: cur.dii_holding, prevVal: prev?.dii_holding, pp: diiChangePP, color: '#06b6d4' },
    { label: '— Mutual Funds', curVal: cur.mutual_funds_holding, prevVal: prev?.mutual_funds_holding, pp: mfChangePP, isSub: true },
    { label: '— Insurance Companies', curVal: cur.insurance_holding, prevVal: prev?.insurance_holding, pp: insChangePP, isSub: true },
    { label: '— Banks & Financial Institutions', curVal: cur.banks_fi_holding, prevVal: prev?.banks_fi_holding, pp: bkChangePP, isSub: true },
    { label: 'Government & Sovereign Holdings', curVal: cur.government_holding, prevVal: prev?.government_holding },
    { label: 'Public / Retail & Others', curVal: cur.public_holding, prevVal: prev?.public_holding, pp: publicChangePP, color: '#f59e0b' }
  ];

  return (
    <Card sx={{ mt: 3, mb: 3, borderRadius: 2, border: '1px solid rgba(255,255,255,0.08)' }}>
      <CardContent>
        {/* Header Bar */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 2 }}>
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <AccountBalanceIcon sx={{ color: '#10b981' }} />
              <Typography variant="h6" fontWeight={700}>
                Institutional Ownership & Shareholding Pattern
              </Typography>
              <Chip size="small" label={`Period: ${cur.period}`} variant="outlined" color="primary" />
            </Box>
            <Typography variant="caption" color="text.secondary">
              Quarterly regulatory disclosure as of {cur.filing_date || cur.period}. Values strictly reported in percentage points (pp).
            </Typography>
          </Box>

          <Button
            size="small"
            variant="outlined"
            startIcon={<SyncIcon />}
            onClick={handleSync}
            disabled={syncing}
            sx={{ textTransform: 'none' }}
          >
            {syncing ? 'Syncing...' : 'Refresh Filings'}
          </Button>
        </Box>

        {/* Top Summary Cards */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Paper sx={{ p: 2, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid divider' }}>
              <Typography variant="caption" color="text.secondary">Ownership Quality Score</Typography>
              <Typography variant="h5" fontWeight={800} color={score && score.ownership_score >= 65 ? '#10b981' : '#f59e0b'}>
                {score ? `${score.ownership_score.toFixed(0)}/100` : 'N/A'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Risk Score: {score ? score.ownership_risk_score.toFixed(0) : '0'}/100
              </Typography>
            </Paper>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Paper sx={{ p: 2, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid divider' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <PublicIcon fontSize="inherit" sx={{ color: '#10b981' }} />
                <Typography variant="caption" color="text.secondary">Foreign Money (FII/FPI)</Typography>
              </Box>
              <Typography variant="h6" fontWeight={700}>
                {cur.fii_holding.toFixed(2)}%
              </Typography>
              <Typography variant="caption" sx={{ color: getPPColor(fiiChangePP), fontWeight: 700 }}>
                {formatPP(fiiChangePP)} QoQ
              </Typography>
              {fiiConsecutive > 0 && (
                <Chip size="small" label={`${fiiConsecutive}Q Inflow`} color="success" sx={{ ml: 1, fontSize: '0.75rem', height: 22 }} />
              )}
            </Paper>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Paper sx={{ p: 2, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid divider' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <AccountBalanceIcon fontSize="inherit" sx={{ color: '#06b6d4' }} />
                <Typography variant="caption" color="text.secondary">Domestic Money (DII)</Typography>
              </Box>
              <Typography variant="h6" fontWeight={700}>
                {cur.dii_holding.toFixed(2)}%
              </Typography>
              <Typography variant="caption" sx={{ color: getPPColor(diiChangePP), fontWeight: 700 }}>
                {formatPP(diiChangePP)} QoQ
              </Typography>
              {diiConsecutive > 0 && (
                <Chip size="small" label={`${diiConsecutive}Q Inflow`} color="info" sx={{ ml: 1, fontSize: '0.75rem', height: 22 }} />
              )}
            </Paper>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Paper sx={{ p: 2, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid divider' }}>
              <Typography variant="caption" color="text.secondary">Total Institutional Holding</Typography>
              <Typography variant="h6" fontWeight={700} color="#10b981">
                {(cur.fii_holding + cur.dii_holding).toFixed(2)}%
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Promoter: {cur.promoter_holding.toFixed(2)}% ({formatPP(promoterChangePP)})
              </Typography>
            </Paper>
          </Grid>
        </Grid>

        {/* Signals Bar */}
        {signals && signals.length > 0 && (
          <Box sx={{ mb: 3, display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ mr: 1, fontWeight: 600 }}>
              DETECTED SIGNALS:
            </Typography>
            {signals.map((sig, idx) => (
              <OwnershipSignalBadge key={idx} signal={sig} />
            ))}
          </Box>
        )}

        {/* Visual Charts & Table Section */}
        <Grid container spacing={3} sx={{ mb: 3 }}>
          {/* Charts Left Column */}
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 2, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.01)', border: '1px solid divider', mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                Shareholding Distribution ({cur.period})
              </Typography>
              <OwnershipDonutChart pattern={cur} />
            </Paper>

            <Paper sx={{ p: 2, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.01)', border: '1px solid divider' }}>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                Historical Institutional Holdings Trend
              </Typography>
              <OwnershipTrendChart patterns={data.historical_patterns} />
            </Paper>
          </Grid>

          {/* QoQ Breakdown Table Right Column */}
          <Grid item xs={12} md={6}>
            <Paper sx={{ borderRadius: 2, overflow: 'hidden', border: '1px solid divider', mb: 2 }}>
              <TableContainer>
                <Table size="small">
                  <TableHead sx={{ bgcolor: 'rgba(255, 255, 255, 0.04)' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Shareholder Category</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Current %</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Prev %</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Change (pp)</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {categories.map((row, idx) => {
                      const curVal = Number(row.curVal || 0);
                      const prevVal = row.prevVal !== undefined && row.prevVal !== null ? Number(row.prevVal) : null;
                      const ppDiff = row.pp !== undefined && row.pp !== null ? row.pp : (prevVal !== null ? (curVal - prevVal) : 0);

                      return (
                        <TableRow key={idx} hover sx={row.isSub ? { bgcolor: 'rgba(255, 255, 255, 0.01)' } : {}}>
                          <TableCell sx={{ fontSize: '0.875rem', pl: row.isSub ? 3 : 2, fontWeight: row.isSub ? 400 : 600 }}>
                            {row.label}
                          </TableCell>
                          <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 600 }}>
                            {curVal.toFixed(2)}%
                          </TableCell>
                          <TableCell align="right" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {prevVal !== null ? `${prevVal.toFixed(2)}%` : '—'}
                          </TableCell>
                          <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700, color: getPPColor(ppDiff) }}>
                            {prevVal !== null ? formatPP(ppDiff) : '—'}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>

            {/* Promoter Pledge Monitor Gauge */}
            <PromoterPledgeGauge
              promoterHolding={cur.promoter_holding}
              pledgePercentOfPromoter={pledgedOfPromoter}
              pledgePercentOfTotal={pledgedOfTotal}
              riskCategory={promoterPledgeRisk}
            />
          </Grid>
        </Grid>

        {/* Disclosed Shareholders (>1%) Table */}
        {shareholders && shareholders.length > 0 && (
          <Paper sx={{ p: 2, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.01)', border: '1px solid divider', mb: 2 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, fontSize: '1rem' }}>
              Major Disclosed Institutional & Public Shareholders (&gt; 1% Holding)
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: 'rgba(255, 255, 255, 0.03)' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Shareholder Name</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Category</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Holding %</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {shareholders.map((sh, idx) => (
                    <TableRow key={idx} hover>
                      <TableCell sx={{ fontSize: '0.875rem', fontWeight: 600 }}>{sh.shareholder_name}</TableCell>
                      <TableCell sx={{ fontSize: '0.875rem' }}>
                        <Chip size="small" label={sh.category || sh.investor_category} variant="outlined" sx={{ fontSize: '0.75rem' }} />
                      </TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                        {Number(sh.holding_percentage).toFixed(2)}%
                      </TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.875rem' }}>
                        <Chip
                          size="small"
                          label={(sh.entry_exit_status || 'STABLE').replace(/_/g, ' ')}
                          color={sh.entry_exit_status === 'NEW_ENTRY' ? 'success' : sh.entry_exit_status === 'EXIT' ? 'error' : 'default'}
                          variant="outlined"
                          sx={{ fontSize: '0.75rem', height: 22 }}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        )}

        {/* Intelligence Summary */}
        {intelligenceSummary && (
          <Paper sx={{ p: 2, borderRadius: 2, bgcolor: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <InfoOutlinedIcon fontSize="small" sx={{ color: '#10b981' }} />
              <Typography variant="subtitle2" fontWeight={700} color="#10b981">
                Institutional Money Flow Intelligence Analysis
              </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
              {intelligenceSummary}
            </Typography>
          </Paper>
        )}
      </CardContent>
    </Card>
  );
};

export default StockOwnershipSection;
