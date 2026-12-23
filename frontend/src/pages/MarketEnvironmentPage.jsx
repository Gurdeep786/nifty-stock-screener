import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Grid,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import RadarIcon from '@mui/icons-material/Radar';
import SpeedIcon from '@mui/icons-material/Speed';
import { customScanApi } from '../api/client';

function DonutChart({ title, subtitle, segments, centerLabel, centerSub }) {
  const total = segments.reduce((acc, s) => acc + (s.value || 0), 0);
  const size = 148;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let offsetAcc = 0;

  return (
    <Paper
      elevation={0}
      sx={{
        p: 2.25,
        height: '100%',
        bgcolor: 'rgba(12, 18, 34, 0.85)',
        border: '1px solid rgba(148, 163, 184, 0.16)',
        borderRadius: 2.5,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <Box sx={{ mb: 1.5 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
          {title}
        </Typography>
        <Typography variant="caption" sx={{ color: '#94A3B8' }}>
          {subtitle}
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5, flexWrap: 'wrap' }}>
        <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
          <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke="rgba(148, 163, 184, 0.12)"
              strokeWidth={strokeWidth}
            />
            {total > 0 &&
              segments.map((seg, idx) => {
                const frac = (seg.value || 0) / total;
                const dash = frac * circumference;
                const dashOffset = -offsetAcc * circumference;
                offsetAcc += frac;
                if (dash <= 0) return null;
                return (
                  <circle
                    key={idx}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="butt"
                  />
                );
              })}
          </svg>
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            <Typography variant="h6" sx={{ fontWeight: 800, color: '#F8FAFC', lineHeight: 1.1 }}>
              {centerLabel}
            </Typography>
            <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.68rem' }}>
              {centerSub}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.9, flex: 1, minWidth: 110 }}>
          {segments.map((seg, idx) => {
            const pct = total > 0 ? Math.round(((seg.value || 0) * 100) / total) : 0;
            return (
              <Box key={idx} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.85 }}>
                  <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: seg.color }} />
                  <Typography variant="caption" sx={{ color: '#CBD5E1', fontWeight: 600 }}>
                    {seg.label}
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ color: '#F8FAFC', fontWeight: 700 }}>
                  {seg.value} ({pct}%)
                </Typography>
              </Box>
            );
          })}
        </Box>
      </Box>
    </Paper>
  );
}

export function MarketEnvironmentPage({ onOpenScreener, userName }) {
  const [limit, setLimit] = useState(150);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);
  const reqIdRef = useRef(0);

  const loadEnvironment = async (forceRefresh = false, targetLimit = limit) => {
    const reqId = ++reqIdRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const res = await customScanApi.getMarketEnvironment(targetLimit, forceRefresh, controller.signal);
      if (reqIdRef.current !== reqId || controller.signal.aborted) return;
      setData(res);
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || controller.signal.aborted) {
        return;
      }
      if (reqIdRef.current === reqId) {
        setError(err?.response?.data?.detail || err?.message || 'Failed to load market environment.');
      }
    } finally {
      if (reqIdRef.current === reqId) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    loadEnvironment(false, limit);
    return () => {
      reqIdRef.current += 1;
      abortRef.current?.abort();
    };
  }, [limit]);

  const regimeColor =
    data?.regime === 'RISK-ON' ? '#00E5A3' : data?.regime === 'RISK-OFF' ? '#F87171' : '#FBBF24';

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2.5, md: 3 }, maxWidth: 1680, mx: 'auto', display: 'flex', flexDirection: 'column', gap: { xs: 2, md: 2.5 } }}>
      {/* Hero Regime Banner */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2, md: 2.75 },
          borderRadius: 3,
          background: 'linear-gradient(135deg, rgba(12, 18, 34, 0.96) 0%, rgba(17, 26, 46, 0.92) 100%)',
          border: `1px solid ${data ? `${regimeColor}44` : 'rgba(0, 194, 255, 0.22)'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 2,
        }}
      >
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 0.5, flexWrap: 'wrap' }}>
            <SpeedIcon sx={{ color: regimeColor, fontSize: 24 }} />
            <Typography variant="h5" sx={{ fontWeight: 800, color: '#F8FAFC', letterSpacing: '-0.02em', fontSize: { xs: '1.15rem', sm: '1.35rem', md: '1.5rem' } }}>
              Welcome, {userName || 'Trader'} — Market Environment
            </Typography>
            {data && (
              <Chip
                size="small"
                label={data.regime}
                sx={{
                  bgcolor: `${regimeColor}22`,
                  color: regimeColor,
                  border: `1px solid ${regimeColor}55`,
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                }}
              />
            )}
          </Box>
          <Typography variant="body2" sx={{ color: '#94A3B8' }}>
            Breadth-first regime check: % of stocks above 20/50/200 SMA, 52W High leadership, and sector rotation.
          </Typography>
          {data && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1.25, flexWrap: 'wrap' }}>
              <Chip
                size="small"
                label={`Suggested Exposure: ${data.suggested_exposure}`}
                sx={{ bgcolor: 'rgba(56, 189, 248, 0.12)', color: '#38BDF8', fontWeight: 700 }}
              />
              {data.index_close != null && (
                <Chip
                  size="small"
                  icon={data.index_above_20_sma ? <TrendingUpIcon /> : <TrendingDownIcon />}
                  label={`${data.index_name}: ${data.index_close} (20 SMA: ${data.index_sma_20})`}
                  sx={{
                    bgcolor: data.index_above_20_sma ? 'rgba(0, 229, 163, 0.12)' : 'rgba(248, 113, 113, 0.12)',
                    color: data.index_above_20_sma ? '#00E5A3' : '#F87171',
                    fontWeight: 700,
                    '& .MuiChip-icon': { color: 'inherit' },
                  }}
                />
              )}
              <Typography variant="caption" sx={{ color: '#64748B' }}>
                As of {data.as_of_date} • {data.total_evaluated} equities evaluated
              </Typography>
            </Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
          <Select
            size="small"
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            sx={{
              minWidth: 145,
              bgcolor: '#0B1120',
              color: '#F8FAFC',
              fontSize: '0.82rem',
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(148,163,184,0.25)' },
            }}
          >
            <MenuItem value={150}>Top 150 Equities</MenuItem>
            <MenuItem value={500}>NIFTY 500</MenuItem>
            <MenuItem value={2500}>All NSE (2000+)</MenuItem>
          </Select>

          <Tooltip title="Refresh live market breadth">
            <span>
              <Button
                size="small"
                variant="outlined"
                startIcon={loading ? <CircularProgress size={14} color="inherit" /> : <RefreshIcon />}
                disabled={loading}
                onClick={() => loadEnvironment(true, limit)}
                sx={{
                  borderColor: 'rgba(148, 163, 184, 0.3)',
                  color: '#CBD5E1',
                  textTransform: 'none',
                  fontWeight: 600,
                }}
              >
                Refresh
              </Button>
            </span>
          </Tooltip>

          {onOpenScreener && (
            <Button
              size="small"
              variant="contained"
              startIcon={<RadarIcon />}
              onClick={onOpenScreener}
              sx={{
                bgcolor: '#00E5A3',
                color: '#060913',
                fontWeight: 800,
                textTransform: 'none',
                '&:hover': { bgcolor: '#00C98E' },
              }}
            >
              Open Screener
            </Button>
          )}
        </Box>
      </Paper>

      {loading && !data && (
        <Paper sx={{ p: 4, textAlign: 'center', bgcolor: 'rgba(12, 18, 34, 0.85)', borderRadius: 2.5 }}>
          <CircularProgress size={28} sx={{ color: '#00E5A3', mb: 1.5 }} />
          <Typography variant="body2" sx={{ color: '#94A3B8' }}>
            Computing market breadth &amp; sector momentum...
          </Typography>
        </Paper>
      )}

      {error && (
        <Paper sx={{ p: 2.5, bgcolor: 'rgba(248, 113, 113, 0.1)', border: '1px solid rgba(248, 113, 113, 0.35)', borderRadius: 2 }}>
          <Typography variant="body2" sx={{ color: '#FCA5A5' }}>{error}</Typography>
        </Paper>
      )}

      {data && (
        <>
          {/* 5 KPI Cards */}
          <Grid container spacing={2}>
            {[
              {
                label: 'Above 20 SMA',
                value: `${data.pct_above_20_sma}%`,
                sub: `${data.above_20_sma_count} / ${data.total_evaluated} stocks`,
                color: data.pct_above_20_sma >= 50 ? '#00E5A3' : '#F59E0B',
              },
              {
                label: 'Above 50 SMA',
                value: `${data.pct_above_50_sma}%`,
                sub: `${data.above_50_sma_count} / ${data.total_evaluated} stocks`,
                color: data.pct_above_50_sma >= 50 ? '#38BDF8' : '#F59E0B',
              },
              {
                label: 'Above 200 SMA',
                value: `${data.pct_above_200_sma}%`,
                sub: `${data.above_200_sma_count} / ${data.total_evaluated} stocks`,
                color: data.pct_above_200_sma >= 50 ? '#A78BFA' : '#F87171',
              },
              {
                label: 'Within 25% of 52W High',
                value: `${data.pct_near_52w_high}%`,
                sub: 'Stage-2 leadership zone',
                color: '#00E5A3',
              },
              {
                label: 'Advance / Decline',
                value: `${data.advancing_count} / ${data.declining_count}`,
                sub: data.advancing_count >= data.declining_count ? 'Positive breadth' : 'Negative breadth',
                color: data.advancing_count >= data.declining_count ? '#00E5A3' : '#F87171',
              },
            ].map((kpi, idx) => (
              <Grid item xs={6} sm={4} md={2.4} key={idx}>
                <Paper
                  elevation={0}
                  sx={{
                    p: 2,
                    bgcolor: 'rgba(12, 18, 34, 0.85)',
                    border: '1px solid rgba(148, 163, 184, 0.16)',
                    borderRadius: 2.5,
                  }}
                >
                  <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>
                    {kpi.label}
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800, color: kpi.color, my: 0.4 }}>
                    {kpi.value}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#64748B' }}>
                    {kpi.sub}
                  </Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>

          {/* 4 Donut / Pie Charts */}
          <Grid container spacing={2}>
            <Grid item xs={12} md={6} lg={3}>
              <DonutChart
                title="Short-Term Momentum"
                subtitle="Stocks vs 20-Day SMA"
                centerLabel={`${data.pct_above_20_sma}%`}
                centerSub="> 20 SMA"
                segments={[
                  { label: 'Above 20 SMA', value: data.above_20_sma_count, color: '#00E5A3' },
                  { label: 'Below 20 SMA', value: data.below_20_sma_count, color: '#334155' },
                ]}
              />
            </Grid>
            <Grid item xs={12} md={6} lg={3}>
              <DonutChart
                title="Structural Health"
                subtitle="Stocks vs 200-Day SMA"
                centerLabel={`${data.pct_above_200_sma}%`}
                centerSub="> 200 SMA"
                segments={[
                  { label: 'Above 200 SMA', value: data.above_200_sma_count, color: '#A78BFA' },
                  { label: 'Below 200 SMA', value: data.below_200_sma_count, color: '#334155' },
                ]}
              />
            </Grid>
            <Grid item xs={12} md={6} lg={3}>
              <DonutChart
                title="Daily Breadth"
                subtitle="Advancing vs Declining"
                centerLabel={`${data.advancing_count}`}
                centerSub="Advancing"
                segments={[
                  { label: 'Advancing', value: data.advancing_count, color: '#00E5A3' },
                  { label: 'Declining', value: data.declining_count, color: '#F87171' },
                ]}
              />
            </Grid>
            <Grid item xs={12} md={6} lg={3}>
              <DonutChart
                title="Cap Distribution"
                subtitle="Evaluated Universe"
                centerLabel={`${data.total_evaluated}`}
                centerSub="Stocks"
                segments={(data.cap_breakdown || []).map((c) => ({
                  label: c.cap,
                  value: c.count,
                  color:
                    c.cap === 'Large'
                      ? '#38BDF8'
                      : c.cap === 'Mid'
                      ? '#F59E0B'
                      : c.cap === 'Small'
                      ? '#A78BFA'
                      : '#64748B',
                }))}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <DonutChart
                title="Top Performing Sectors (1M)"
                subtitle="Share of positive 1-Month sector momentum"
                centerLabel={`${(data.sectors || []).filter((s) => s.avg_1m_pct > 0).length}`}
                centerSub="Green Sectors"
                segments={(data.sectors || [])
                  .filter((s) => s.avg_1m_pct > 0)
                  .slice(0, 6)
                  .map((s, idx) => ({
                    label: `${s.sector} (+${s.avg_1m_pct}%)`,
                    value: Math.max(1, Math.round(s.avg_1m_pct * 10)),
                    color: ['#00E5A3', '#38BDF8', '#A78BFA', '#F59E0B', '#34D399', '#EC4899'][idx % 6],
                  }))}
              />
            </Grid>
          </Grid>

          {/* Sector Rotation & Momentum Table */}
          <Paper
            elevation={0}
            sx={{
              bgcolor: 'rgba(12, 18, 34, 0.85)',
              border: '1px solid rgba(148, 163, 184, 0.16)',
              borderRadius: 2.5,
              overflow: 'hidden',
            }}
          >
            <Box sx={{ p: 2, borderBottom: '1px solid rgba(148, 163, 184, 0.14)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
                  Sector Momentum &amp; Rotation
                </Typography>
                <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                  Ranked by 1-Month average return • Identify leading sectors for Stage-2 breakouts
                </Typography>
              </Box>
              <Chip size="small" label={`${(data.sectors || []).length} Sectors`} sx={{ bgcolor: 'rgba(56, 189, 248, 0.12)', color: '#38BDF8', fontWeight: 700 }} />
            </Box>
            <TableContainer sx={{ maxHeight: 420 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ bgcolor: '#0B1120', color: '#94A3B8', fontWeight: 700 }}>Sector</TableCell>
                    <TableCell align="right" sx={{ bgcolor: '#0B1120', color: '#94A3B8', fontWeight: 700 }}>Stocks</TableCell>
                    <TableCell align="right" sx={{ bgcolor: '#0B1120', color: '#94A3B8', fontWeight: 700 }}>Avg 1D %</TableCell>
                    <TableCell align="right" sx={{ bgcolor: '#0B1120', color: '#94A3B8', fontWeight: 700 }}>Avg 1W %</TableCell>
                    <TableCell align="right" sx={{ bgcolor: '#0B1120', color: '#94A3B8', fontWeight: 700 }}>Avg 1M %</TableCell>
                    <TableCell sx={{ bgcolor: '#0B1120', color: '#94A3B8', fontWeight: 700, minWidth: 180 }}>% Above 20 SMA</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(data.sectors || []).map((sec) => (
                    <TableRow key={sec.sector} hover>
                      <TableCell sx={{ color: '#F8FAFC', fontWeight: 600 }}>{sec.sector}</TableCell>
                      <TableCell align="right" sx={{ color: '#CBD5E1' }}>{sec.count}</TableCell>
                      <TableCell align="right" sx={{ color: sec.avg_1d_pct >= 0 ? '#34D399' : '#F87171', fontWeight: 700 }}>
                        {sec.avg_1d_pct >= 0 ? '+' : ''}{sec.avg_1d_pct}%
                      </TableCell>
                      <TableCell align="right" sx={{ color: sec.avg_1w_pct >= 0 ? '#34D399' : '#F87171', fontWeight: 700 }}>
                        {sec.avg_1w_pct >= 0 ? '+' : ''}{sec.avg_1w_pct}%
                      </TableCell>
                      <TableCell align="right" sx={{ color: sec.avg_1m_pct >= 0 ? '#00E5A3' : '#F87171', fontWeight: 800 }}>
                        {sec.avg_1m_pct >= 0 ? '+' : ''}{sec.avg_1m_pct}%
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                          <LinearProgress
                            variant="determinate"
                            value={sec.pct_above_20_sma}
                            sx={{
                              flex: 1,
                              height: 7,
                              borderRadius: 4,
                              bgcolor: 'rgba(148, 163, 184, 0.14)',
                              '& .MuiLinearProgress-bar': {
                                bgcolor: sec.pct_above_20_sma >= 50 ? '#00E5A3' : '#F59E0B',
                                borderRadius: 4,
                              },
                            }}
                          />
                          <Typography variant="caption" sx={{ color: '#CBD5E1', fontWeight: 700, minWidth: 38 }}>
                            {sec.pct_above_20_sma}%
                          </Typography>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </>
      )}
    </Box>
  );
}

