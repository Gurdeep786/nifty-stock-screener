import React, { useState, useEffect } from 'react';
import {
  Box, Grid, Paper, Typography, Button, CircularProgress, Chip,
  Tabs, Tab, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Alert, Divider, Link
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import LanguageIcon from '@mui/icons-material/Language';
import BusinessIcon from '@mui/icons-material/Business';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import PaymentsIcon from '@mui/icons-material/Payments';
import AssessmentIcon from '@mui/icons-material/Assessment';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import PeopleIcon from '@mui/icons-material/People';
import NewspaperIcon from '@mui/icons-material/Newspaper';
import PieChartIcon from '@mui/icons-material/PieChart';

import { fundamentalApi } from '../api/fundamentalClient';
import { FundamentalScoreBadge } from '../components/FundamentalScoreBadge';
import { FinancialCharts } from '../components/FinancialCharts';
import { PeerComparisonTable } from '../components/PeerComparisonTable';
import { RedFlagsCard } from '../components/RedFlagsCard';
import { StockNewsSection } from '../../news/components/StockNewsSection';
import { StockOwnershipSection } from '../../ownership/components/StockOwnershipSection';

export const StockFundamentalDetailPage = ({ symbol = 'RELIANCE', onSelectStock, onNavigateToTechnical }) => {
  const [data, setData] = useState(null);
  const [peerData, setPeerData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [error, setError] = useState(null);

  const loadStockData = async (targetSymbol) => {
    setLoading(true);
    setError(null);
    try {
      const [detailRes, peersRes] = await Promise.all([
        fundamentalApi.getStockDetail(targetSymbol),
        fundamentalApi.getStockPeers(targetSymbol).catch(() => null),
      ]);
      setData(detailRes);
      setPeerData(peersRes);
    } catch (e) {
      setError(`Failed to retrieve fundamental report for ${targetSymbol}: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (symbol) {
      loadStockData(symbol);
    }
  }, [symbol]);

  const handleRefreshAnalysis = async () => {
    setAnalyzing(true);
    try {
      await fundamentalApi.analyzeStock(symbol);
      await loadStockData(symbol);
    } catch (e) {
      setError(`Analysis refresh failed: ${e.message}`);
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  const p = data?.profile || {};
  const m = data?.latest_metrics || {};
  const s = data?.score || {};

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1400, mx: 'auto' }}>
      {/* Header Profile Section */}
      <Paper sx={{ p: 3, mb: 3, bgcolor: 'background.paper', borderRadius: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
              <Typography variant="h4" fontWeight={800}>
                {p.symbol}
              </Typography>
              <Chip label={p.sector || 'General'} size="small" color="primary" variant="outlined" />
              <Chip label={p.industry || 'Diversified'} size="small" variant="outlined" />
            </Box>
            <Typography variant="subtitle1" color="text.secondary" fontWeight={500}>
              {p.company_name}
            </Typography>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, mt: 1.5, flexWrap: 'wrap' }}>
              <Typography variant="body2" color="text.secondary">
                Market Cap: <strong style={{ color: '#fff' }}>₹{p.market_cap_crore ? p.market_cap_crore.toLocaleString() : 'N/A'} Cr</strong>
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Price: <strong style={{ color: '#fff' }}>₹{p.current_price ? p.current_price.toFixed(2) : 'N/A'}</strong>
              </Typography>
              {p.enterprise_value_crore && (
                <Typography variant="body2" color="text.secondary">
                  EV: <strong style={{ color: '#fff' }}>₹{p.enterprise_value_crore.toLocaleString()} Cr</strong>
                </Typography>
              )}
              {p.website && (
                <Link
                  href={p.website}
                  target="_blank"
                  rel="noopener"
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.85rem' }}
                >
                  <LanguageIcon sx={{ fontSize: 16 }} /> Website <OpenInNewIcon sx={{ fontSize: 12 }} />
                </Link>
              )}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
            <FundamentalScoreBadge score={s.fundamental_score} category={s.category} size="large" />
            <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
              {onNavigateToTechnical && (
                <Button
                  variant="contained"
                  color="secondary"
                  size="small"
                  onClick={() => onNavigateToTechnical(p.symbol || symbol)}
                  sx={{ textTransform: 'none', fontWeight: 600 }}
                >
                  Technical Chart 📈
                </Button>
              )}
              <Button
                variant="outlined"
                size="small"
                startIcon={analyzing ? <CircularProgress size={14} /> : <RefreshIcon />}
                onClick={handleRefreshAnalysis}
                disabled={analyzing}
                sx={{ textTransform: 'none' }}
              >
                {analyzing ? 'Refreshing...' : 'Re-Analyze Filings'}
              </Button>
            </Stack>
          </Box>
        </Box>

        {p.business_summary && (
          <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
              {p.business_summary}
            </Typography>
          </Box>
        )}
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Top Ratio KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3} md={1.5}>
          <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'background.paper', borderRadius: 1.5 }}>
            <Typography variant="caption" color="text.secondary">ROE</Typography>
            <Typography variant="h6" fontWeight={700} color={(m.roe || 0) >= 15 ? '#10b981' : 'inherit'}>
              {m.roe ? `${m.roe.toFixed(1)}%` : 'N/A'}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={6} sm={3} md={1.5}>
          <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'background.paper', borderRadius: 1.5 }}>
            <Typography variant="caption" color="text.secondary">ROCE</Typography>
            <Typography variant="h6" fontWeight={700}>
              {m.roce ? `${m.roce.toFixed(1)}%` : 'N/A'}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={6} sm={3} md={1.5}>
          <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'background.paper', borderRadius: 1.5 }}>
            <Typography variant="caption" color="text.secondary">Trailing P/E</Typography>
            <Typography variant="h6" fontWeight={700}>
              {m.pe_ratio ? m.pe_ratio.toFixed(1) : 'N/A'}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={6} sm={3} md={1.5}>
          <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'background.paper', borderRadius: 1.5 }}>
            <Typography variant="caption" color="text.secondary">P/B Ratio</Typography>
            <Typography variant="h6" fontWeight={700}>
              {m.pb_ratio ? m.pb_ratio.toFixed(1) : 'N/A'}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={6} sm={3} md={1.5}>
          <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'background.paper', borderRadius: 1.5 }}>
            <Typography variant="caption" color="text.secondary">Debt / Equity</Typography>
            <Typography variant="h6" fontWeight={700} color={(m.debt_to_equity || 0) > 1.8 ? '#ef4444' : 'inherit'}>
              {m.debt_to_equity !== null ? `${m.debt_to_equity.toFixed(2)}x` : 'N/A'}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={6} sm={3} md={1.5}>
          <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'background.paper', borderRadius: 1.5 }}>
            <Typography variant="caption" color="text.secondary">Net Margin</Typography>
            <Typography variant="h6" fontWeight={700}>
              {m.net_profit_margin ? `${m.net_profit_margin.toFixed(1)}%` : 'N/A'}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={6} sm={3} md={1.5}>
          <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'background.paper', borderRadius: 1.5 }}>
            <Typography variant="caption" color="text.secondary">YoY Rev Growth</Typography>
            <Typography variant="h6" fontWeight={700} color={(m.revenue_growth_yoy || 0) > 0 ? '#10b981' : '#ef4444'}>
              {m.revenue_growth_yoy ? (m.revenue_growth_yoy > 0 ? `+${m.revenue_growth_yoy.toFixed(1)}%` : `${m.revenue_growth_yoy.toFixed(1)}%`) : 'N/A'}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={6} sm={3} md={1.5}>
          <Paper sx={{ p: 1.5, textAlign: 'center', bgcolor: 'background.paper', borderRadius: 1.5 }}>
            <Typography variant="caption" color="text.secondary">Free Cash Flow</Typography>
            <Typography variant="h6" fontWeight={700} color={(m.free_cash_flow_crore || 0) > 0 ? '#10b981' : 'inherit'}>
              {m.free_cash_flow_crore ? `₹${Math.round(m.free_cash_flow_crore)} Cr` : 'N/A'}
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Tabs */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={activeTab} onChange={(e, val) => setActiveTab(val)}>
          <Tab icon={<TrendingUpIcon />} iconPosition="start" label="Performance & Charts" />
          <Tab icon={<AccountBalanceIcon />} iconPosition="start" label="Balance Sheet & Solvency" />
          <Tab icon={<PaymentsIcon />} iconPosition="start" label="Cash Flow & Quality" />
          <Tab icon={<PeopleIcon />} iconPosition="start" label="Peer Comparison" />
          <Tab icon={<WarningAmberIcon />} iconPosition="start" label="Risks & Red Flags" />
          <Tab icon={<AssessmentIcon />} iconPosition="start" label="Final Assessment" />
          <Tab icon={<NewspaperIcon />} iconPosition="start" label="News & Catalysts" />
          <Tab icon={<PieChartIcon />} iconPosition="start" label="Ownership & Institutions" />
        </Tabs>
      </Box>

      {/* Tab 0: Performance Charts */}
      {activeTab === 0 && (
        <Box>
          <FinancialCharts
            annualMetrics={data?.annual_metrics || []}
            quarterlyMetrics={data?.quarterly_metrics || []}
          />
        </Box>
      )}

      {/* Tab 1: Balance Sheet */}
      {activeTab === 1 && (
        <Paper sx={{ p: 3, bgcolor: 'background.paper', borderRadius: 2 }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
            Balance Sheet & Solvency Profile
          </Typography>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Table size="small">
                <TableBody>
                  <TableRow><TableCell>Total Assets</TableCell><TableCell align="right">₹{m.total_assets_crore ? m.total_assets_crore.toLocaleString() : 'N/A'} Cr</TableCell></TableRow>
                  <TableRow><TableCell>Total Liabilities</TableCell><TableCell align="right">₹{m.total_liabilities_crore ? m.total_liabilities_crore.toLocaleString() : 'N/A'} Cr</TableCell></TableRow>
                  <TableRow><TableCell>Net Worth (Equity)</TableCell><TableCell align="right">₹{m.net_worth_crore ? m.net_worth_crore.toLocaleString() : 'N/A'} Cr</TableCell></TableRow>
                  <TableRow><TableCell>Net Working Capital</TableCell><TableCell align="right">₹{m.working_capital_crore ? m.working_capital_crore.toLocaleString() : 'N/A'} Cr</TableCell></TableRow>
                </TableBody>
              </Table>
            </Grid>
            <Grid item xs={12} md={6}>
              <Table size="small">
                <TableBody>
                  <TableRow><TableCell>Total Debt</TableCell><TableCell align="right">₹{m.total_debt_crore ? m.total_debt_crore.toLocaleString() : 'N/A'} Cr</TableCell></TableRow>
                  <TableRow><TableCell>Debt-to-Equity</TableCell><TableCell align="right">{m.debt_to_equity !== null ? `${m.debt_to_equity.toFixed(2)}x` : 'N/A'}</TableCell></TableRow>
                  <TableRow><TableCell>Current Ratio</TableCell><TableCell align="right">{m.current_ratio ? `${m.current_ratio.toFixed(2)}x` : 'N/A'}</TableCell></TableRow>
                  <TableRow><TableCell>Quick Ratio</TableCell><TableCell align="right">{m.quick_ratio ? `${m.quick_ratio.toFixed(2)}x` : 'N/A'}</TableCell></TableRow>
                </TableBody>
              </Table>
            </Grid>
          </Grid>
        </Paper>
      )}

      {/* Tab 2: Cash Flow */}
      {activeTab === 2 && (
        <Paper sx={{ p: 3, bgcolor: 'background.paper', borderRadius: 2 }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
            Cash Flow & Earnings Quality Audit
          </Typography>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Table size="small">
                <TableBody>
                  <TableRow><TableCell>Operating Cash Flow (CFO)</TableCell><TableCell align="right" sx={{ color: (m.operating_cash_flow_crore || 0) > 0 ? '#10b981' : '#ef4444', fontWeight: 700 }}>₹{m.operating_cash_flow_crore ? m.operating_cash_flow_crore.toLocaleString() : 'N/A'} Cr</TableCell></TableRow>
                  <TableRow><TableCell>Capital Expenditure (CapEx)</TableCell><TableCell align="right">₹{m.capex_crore ? m.capex_crore.toLocaleString() : 'N/A'} Cr</TableCell></TableRow>
                  <TableRow><TableCell>Free Cash Flow (FCF)</TableCell><TableCell align="right" sx={{ color: (m.free_cash_flow_crore || 0) > 0 ? '#10b981' : '#ef4444', fontWeight: 700 }}>₹{m.free_cash_flow_crore ? m.free_cash_flow_crore.toLocaleString() : 'N/A'} Cr</TableCell></TableRow>
                </TableBody>
              </Table>
            </Grid>
            <Grid item xs={12} md={6}>
              <Table size="small">
                <TableBody>
                  <TableRow><TableCell>Reported Net Profit (PAT)</TableCell><TableCell align="right">₹{m.net_profit_crore ? m.net_profit_crore.toLocaleString() : 'N/A'} Cr</TableCell></TableRow>
                  <TableRow><TableCell>Cash Conversion Ratio (CFO / PAT)</TableCell><TableCell align="right" sx={{ fontWeight: 700, color: (m.cash_conversion_ratio || 0) >= 0.8 ? '#10b981' : '#f59e0b' }}>{m.cash_conversion_ratio !== null ? `${(m.cash_conversion_ratio * 100).toFixed(1)}%` : 'N/A'}</TableCell></TableRow>
                  <TableRow><TableCell>Quality Verdict</TableCell><TableCell align="right">{m.cash_conversion_ratio && m.cash_conversion_ratio >= 0.8 ? 'High (Profits backed by cash)' : 'Moderate/Low Conversion'}</TableCell></TableRow>
                </TableBody>
              </Table>
            </Grid>
          </Grid>
        </Paper>
      )}

      {/* Tab 3: Peer Comparison */}
      {activeTab === 3 && (
        <Box>
          <PeerComparisonTable peerData={peerData} onSelectStock={onSelectStock} />
        </Box>
      )}

      {/* Tab 4: Red Flags */}
      {activeTab === 4 && (
        <Box>
          <RedFlagsCard redFlags={data?.red_flags || []} />
        </Box>
      )}

      {/* Tab 5: Final Assessment */}
      {activeTab === 5 && (
        <Paper sx={{ p: 3, bgcolor: 'background.paper', borderRadius: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Box>
              <Typography variant="h6" fontWeight={700}>
                Comprehensive Fundamental Assessment
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Data Confidence: {s.data_confidence_score?.toFixed(0)}% • Risk Score: {s.fundamental_risk_score?.toFixed(1)}/100
              </Typography>
            </Box>
            <FundamentalScoreBadge score={s.fundamental_score} category={s.category} size="large" />
          </Box>

          <Typography variant="body1" sx={{ mb: 3, p: 2, bgcolor: 'rgba(255,255,255,0.03)', borderRadius: 1.5 }}>
            {s.detailed_explanation?.summary || 'Fundamental audit evaluation complete.'}
          </Typography>

          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" fontWeight={700} color="#10b981" sx={{ mb: 1.5 }}>
                Key Fundamental Strengths ({s.strengths?.length || 0})
              </Typography>
              {s.strengths && s.strengths.length > 0 ? (
                <Stack spacing={1}>
                  {s.strengths.map((str, idx) => (
                    <Paper key={idx} sx={{ p: 1.5, bgcolor: 'rgba(16, 185, 129, 0.08)', borderLeft: '3px solid #10b981' }}>
                      <Typography variant="body2">{str}</Typography>
                    </Paper>
                  ))}
                </Stack>
              ) : (
                <Typography variant="body2" color="text.secondary">No standout strengths detected.</Typography>
              )}
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" fontWeight={700} color="#f59e0b" sx={{ mb: 1.5 }}>
                Key Caution Factors & Weaknesses ({s.weaknesses?.length || 0})
              </Typography>
              {s.weaknesses && s.weaknesses.length > 0 ? (
                <Stack spacing={1}>
                  {s.weaknesses.map((w, idx) => (
                    <Paper key={idx} sx={{ p: 1.5, bgcolor: 'rgba(245, 158, 11, 0.08)', borderLeft: '3px solid #f59e0b' }}>
                      <Typography variant="body2">{w}</Typography>
                    </Paper>
                  ))}
                </Stack>
              ) : (
                <Typography variant="body2" color="text.secondary">No structural weaknesses detected.</Typography>
              )}
            </Grid>
          </Grid>
        </Paper>
      )}

      {/* Tab 6: News & Intelligence */}
      {activeTab === 6 && (
        <StockNewsSection symbol={p.symbol || symbol} />
      )}

      {/* Tab 7: Ownership & Institutions */}
      {activeTab === 7 && (
        <StockOwnershipSection symbol={p.symbol || symbol} />
      )}
    </Box>
  );
};

export default StockFundamentalDetailPage;
