import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { MaterialReactTable } from 'material-react-table';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import RefreshIcon from '@mui/icons-material/Refresh';
import DownloadIcon from '@mui/icons-material/Download';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import CloseIcon from '@mui/icons-material/Close';
import TuneIcon from '@mui/icons-material/Tune';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  Bar,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
  Legend,
} from 'recharts';
import { customScanApi } from '../api/client';

/**
 * Each numeric parameter has an `enabled` checkbox and a default value
 * drawn directly from Manas Arora's 18-video Swing Trading Roadmap and
 * Himanshu Sharma's (EP-74) Momentum Setup video.
 */
const INITIAL_PARAM_STATE = {
  universe_limit: 150,

  // Section 1: Price, Volume & Performance (Manas Arora)
  use_min_price: true,
  min_price: 30,
  use_max_price: false,
  max_price: 5000,
  use_day_chg: false,
  min_day_change_pct: 3.0,
  use_avg_vol: true,
  min_avg_vol_30d: 200000,
  use_rvol: false,
  min_rvol_30d: 3.0,
  use_perf_1m: false,
  min_perf_1m_pct: 10.0,
  use_perf_3m: false,
  min_perf_3m_pct: 30.0,
  use_rally_4m: false,
  min_rally_4m_pct: 30.0,
  use_max_pullback: false,
  max_pullback_pct: 25.0,

  // Section 2: Moving Averages, RS, Turnover & VCP (Manas + Himanshu EP-74)
  above_10_sma: false,
  above_20_sma: false,
  sma_20_rising: false,
  above_21_ema: false,
  above_50_ema: false,
  above_200_ema: false,
  use_turnover: false,
  min_turnover_cr: 7.0,
  use_rs_score: false,
  min_rs_score: 80,
  use_purple_dots: false,
  min_purple_dots_4m: 2,
  use_last_bar_range: false,
  max_last_bar_range_pct: 4.0,
  require_vcp_contraction: false,

  // Section 3: Entry Signals (EP-74 5 Entries + Manas Entries)
  entry_signals: [],
  signal_mode: 'ANY',
};

const SIGNAL_CATALOG = [
  {
    key: 'STANDARD_BREAKOUT',
    label: 'Standard Breakout',
    source: 'EP-74',
    desc: 'Clears 60-day range resistance with expanding volume.',
  },
  {
    key: 'PIVOT_BREAKOUT',
    label: 'Pivot / Low Cheat',
    source: 'EP-74',
    desc: 'Breaks tight inside pivot box near 21/50 EMA.',
  },
  {
    key: 'PULLBACK_EMA',
    label: '21 / 50 EMA Pullback',
    source: 'EP-74',
    desc: 'Pullback resting near rising 21 or 50 EMA with green bounce.',
  },
  {
    key: 'SHAKEOUT',
    label: 'Shakeout (Bear Trap)',
    source: 'EP-74',
    desc: 'Undercuts 21/50 EMA intraday and reclaims strong close.',
  },
  {
    key: 'GAP_UP',
    label: 'Gap-Up Continuation',
    source: 'EP-74',
    desc: 'Gap >= 3% holding above gap candle low.',
  },
  {
    key: 'STRONG_START',
    label: 'Strong Start (Open ≈ Low)',
    source: 'Manas',
    desc: 'Gap-up + Open within 1% of Low + Close > Prev High.',
  },
  {
    key: 'ONE_MONTH_HIGH',
    label: '1-Month High',
    source: 'Manas',
    desc: 'New 21-trading-day closing high (turnaround scan).',
  },
  {
    key: 'CLIMAX_REVERSAL',
    label: 'Climax Reversal',
    source: 'Manas',
    desc: '4+ consecutive red bars stretched >=15% below 20 SMA.',
  },
];

const SIGNAL_COLORS = {
  STANDARD_BREAKOUT: { bg: 'rgba(16,185,129,0.18)', color: '#34D399' },
  PIVOT_BREAKOUT: { bg: 'rgba(56,189,248,0.18)', color: '#38BDF8' },
  PULLBACK_EMA: { bg: 'rgba(139,92,246,0.2)', color: '#A78BFA' },
  SHAKEOUT: { bg: 'rgba(245,158,11,0.18)', color: '#FBBF24' },
  GAP_UP: { bg: 'rgba(236,72,153,0.18)', color: '#F472B6' },
  STRONG_START: { bg: 'rgba(16,185,129,0.22)', color: '#10B981' },
  ONE_MONTH_HIGH: { bg: 'rgba(59,130,246,0.2)', color: '#60A5FA' },
  CLIMAX_REVERSAL: { bg: 'rgba(249,115,22,0.2)', color: '#FB923C' },
};

const formatVolume = (vol) => {
  if (vol === null || vol === undefined) return '-';
  if (vol >= 10000000) return `${(vol / 10000000).toFixed(2)} Cr`;
  if (vol >= 100000) return `${(vol / 100000).toFixed(2)} L`;
  return Number(vol).toLocaleString('en-IN');
};

function ParamCheckRow({ checked, onCheck, label, hint, value, onValueChange, step = 1, unit }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1,
        py: 0.55,
        px: 1,
        borderRadius: 1.5,
        border: checked ? '1px solid rgba(16,185,129,0.45)' : '1px solid rgba(148,163,184,0.12)',
        bgcolor: checked ? 'rgba(16,185,129,0.08)' : 'rgba(15,23,42,0.45)',
      }}
    >
      <Tooltip title={hint || ''} placement="top-start" arrow>
        <FormControlLabel
          sx={{ m: 0, flex: 1, minWidth: 0 }}
          control={
            <Checkbox
              size="small"
              checked={checked}
              onChange={(e) => onCheck(e.target.checked)}
              color="primary"
              sx={{ p: 0.5, mr: 0.5 }}
            />
          }
          label={
            <Typography variant="caption" sx={{ color: checked ? '#F8FAFC' : '#CBD5E1', fontWeight: checked ? 600 : 400 }}>
              {label}
            </Typography>
          }
        />
      </Tooltip>

      <TextField
        size="small"
        type="number"
        disabled={!checked}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        inputProps={{ step, style: { padding: '4px 8px', fontSize: '0.8rem', textAlign: 'right' } }}
        sx={{
          width: 102,
          '& .MuiOutlinedInput-root': {
            bgcolor: checked ? '#0B132B' : 'transparent',
          },
        }}
        InputProps={
          unit
            ? {
                endAdornment: (
                  <Typography variant="caption" sx={{ color: '#64748B', fontSize: '0.7rem', ml: 0.4 }}>
                    {unit}
                  </Typography>
                ),
              }
            : undefined
        }
      />
    </Box>
  );
}

export function CustomScanPage() {
  const [presets, setPresets] = useState([]);
  const [activePresetId, setActivePresetId] = useState('custom');
  const [params, setParams] = useState(INITIAL_PARAM_STATE);
  const [builderOpen, setBuilderOpen] = useState(true);

  const [hasScanned, setHasScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [scanData, setScanData] = useState(null);

  // Quick Chart Modal state
  const [chartSymbol, setChartSymbol] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartError, setChartError] = useState(null);
  const [selectedStockMeta, setSelectedStockMeta] = useState(null);

  useEffect(() => {
    let mounted = true;
    customScanApi
      .getPresets()
      .then((res) => {
        if (mounted && res?.presets) setPresets(res.presets);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const setField = (key, val) => {
    setActivePresetId('custom');
    setParams((prev) => ({ ...prev, [key]: val }));
  };

  const toggleSignal = (sigKey) => {
    setActivePresetId('custom');
    setParams((prev) => {
      const exists = prev.entry_signals.includes(sigKey);
      return {
        ...prev,
        entry_signals: exists
          ? prev.entry_signals.filter((s) => s !== sigKey)
          : [...prev.entry_signals, sigKey],
      };
    });
  };

  // Preset ONLY checks/populates the parameters so the user sees them before clicking Scan
  const selectPresetFields = (preset) => {
    const p = preset.params || {};
    setActivePresetId(preset.id);
    setBuilderOpen(true);
    setParams((prev) => ({
      ...prev,
      universe_limit: p.universe_limit || prev.universe_limit,
      use_min_price: p.min_price !== null && p.min_price !== undefined,
      min_price: p.min_price ?? 30,
      use_max_price: p.max_price !== null && p.max_price !== undefined,
      max_price: p.max_price ?? 5000,
      use_day_chg: p.min_day_change_pct !== null && p.min_day_change_pct !== undefined,
      min_day_change_pct: p.min_day_change_pct ?? 3.0,
      use_avg_vol: p.min_avg_vol_30d !== null && p.min_avg_vol_30d !== undefined,
      min_avg_vol_30d: p.min_avg_vol_30d ?? 200000,
      use_rvol: p.min_rvol_30d !== null && p.min_rvol_30d !== undefined,
      min_rvol_30d: p.min_rvol_30d ?? 3.0,
      use_perf_1m: p.min_perf_1m_pct !== null && p.min_perf_1m_pct !== undefined,
      min_perf_1m_pct: p.min_perf_1m_pct ?? 10.0,
      use_perf_3m: p.min_perf_3m_pct !== null && p.min_perf_3m_pct !== undefined,
      min_perf_3m_pct: p.min_perf_3m_pct ?? 30.0,
      use_rally_4m: p.min_rally_4m_pct !== null && p.min_rally_4m_pct !== undefined,
      min_rally_4m_pct: p.min_rally_4m_pct ?? 30.0,
      use_max_pullback: p.max_pullback_pct !== null && p.max_pullback_pct !== undefined,
      max_pullback_pct: p.max_pullback_pct ?? 25.0,
      use_turnover: p.min_turnover_cr !== null && p.min_turnover_cr !== undefined,
      min_turnover_cr: p.min_turnover_cr ?? 7.0,
      use_rs_score: p.min_rs_score !== null && p.min_rs_score !== undefined,
      min_rs_score: p.min_rs_score ?? 80,
      use_purple_dots: p.min_purple_dots_4m !== null && p.min_purple_dots_4m !== undefined,
      min_purple_dots_4m: p.min_purple_dots_4m ?? 2,
      use_last_bar_range: p.max_last_bar_range_pct !== null && p.max_last_bar_range_pct !== undefined,
      max_last_bar_range_pct: p.max_last_bar_range_pct ?? 4.0,
      above_10_sma: Boolean(p.above_10_sma),
      above_20_sma: Boolean(p.above_20_sma),
      sma_20_rising: Boolean(p.sma_20_rising),
      above_21_ema: Boolean(p.above_21_ema),
      above_50_ema: Boolean(p.above_50_ema),
      above_200_ema: Boolean(p.above_200_ema),
      require_vcp_contraction: Boolean(p.require_vcp_contraction),
      entry_signals: Array.isArray(p.entry_signals) ? [...p.entry_signals] : [],
      signal_mode: p.signal_mode || 'ANY',
    }));
  };

  const clearAllFields = () => {
    setActivePresetId('custom');
    setParams({
      ...INITIAL_PARAM_STATE,
      universe_limit: params.universe_limit,
      use_min_price: false,
      use_avg_vol: false,
    });
  };

  const selectedCount = useMemo(() => {
    const flags = [
      params.use_min_price,
      params.use_max_price,
      params.use_day_chg,
      params.use_avg_vol,
      params.use_rvol,
      params.use_perf_1m,
      params.use_perf_3m,
      params.use_rally_4m,
      params.use_max_pullback,
      params.use_turnover,
      params.use_rs_score,
      params.use_purple_dots,
      params.use_last_bar_range,
      params.above_10_sma,
      params.above_20_sma,
      params.sma_20_rising,
      params.above_21_ema,
      params.above_50_ema,
      params.above_200_ema,
      params.require_vcp_contraction,
    ];
    return flags.filter(Boolean).length + (params.entry_signals?.length || 0);
  }, [params]);

  const buildApiPayload = (forceRefresh = false) => ({
    universe_limit: Number(params.universe_limit) || 150,
    force_refresh: Boolean(forceRefresh),
    min_price: params.use_min_price ? Number(params.min_price) : null,
    max_price: params.use_max_price ? Number(params.max_price) : null,
    min_day_change_pct: params.use_day_chg ? Number(params.min_day_change_pct) : null,
    min_avg_vol_30d: params.use_avg_vol ? parseInt(params.min_avg_vol_30d, 10) : null,
    min_rvol_30d: params.use_rvol ? Number(params.min_rvol_30d) : null,
    min_turnover_cr: params.use_turnover ? Number(params.min_turnover_cr) : null,
    min_perf_1m_pct: params.use_perf_1m ? Number(params.min_perf_1m_pct) : null,
    min_perf_3m_pct: params.use_perf_3m ? Number(params.min_perf_3m_pct) : null,
    min_rally_4m_pct: params.use_rally_4m ? Number(params.min_rally_4m_pct) : null,
    max_pullback_pct: params.use_max_pullback ? Number(params.max_pullback_pct) : null,
    min_rs_score: params.use_rs_score ? Number(params.min_rs_score) : null,
    above_10_sma: Boolean(params.above_10_sma),
    above_20_sma: Boolean(params.above_20_sma),
    sma_20_rising: Boolean(params.sma_20_rising),
    above_21_ema: Boolean(params.above_21_ema),
    above_50_ema: Boolean(params.above_50_ema),
    above_200_ema: Boolean(params.above_200_ema),
    min_purple_dots_4m: params.use_purple_dots ? parseInt(params.min_purple_dots_4m, 10) : null,
    max_last_bar_range_pct: params.use_last_bar_range ? Number(params.max_last_bar_range_pct) : null,
    require_vcp_contraction: Boolean(params.require_vcp_contraction),
    entry_signals: params.entry_signals || [],
    signal_mode: params.signal_mode || 'ANY',
  });

  const handleRunScan = async (forceRefresh = false) => {
    setHasScanned(true);
    setLoading(true);
    setError(null);
    try {
      const payload = buildApiPayload(forceRefresh);
      const data = await customScanApi.runCustomScan(payload);
      setScanData(data);
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err?.message ||
          'Failed to run custom scan. Ensure backend is running on port 8000.'
      );
    } finally {
      setLoading(false);
    }
  };

  const openQuickChart = async (row) => {
    setChartSymbol(row.symbol);
    setSelectedStockMeta(row);
    setChartLoading(true);
    setChartError(null);
    try {
      const res = await customScanApi.getQuickChart(row.symbol, 120);
      setChartData(res.candles || []);
    } catch (err) {
      setChartError(err?.response?.data?.detail || 'Failed to load chart candles');
      setChartData([]);
    } finally {
      setChartLoading(false);
    }
  };

  const handleExportCsv = () => {
    const rows = scanData?.results || [];
    if (!rows.length) return;
    const headers = [
      'Symbol',
      'Company',
      'Close',
      '1D_Chg_%',
      'Volume',
      'AvgVol_30D',
      'RVOL_x',
      'Turnover_Cr',
      '1M_Perf_%',
      '3M_Perf_%',
      '4M_Rally_%',
      'Pullback_%',
      'RS_Score',
      'Purple_Dots_4M',
      'LastBar_Range_%',
      'VCP',
      'SL_%',
      'Pos_Size_%',
      'Entry_Signals',
    ];
    const lines = [headers.join(',')];
    rows.forEach((r) => {
      lines.push(
        [
          r.symbol,
          `"${(r.company_name || '').replace(/"/g, '""')}"`,
          r.close,
          r.day_change_pct,
          r.volume,
          r.avg_vol_30d,
          r.rvol_30d,
          r.turnover_cr,
          r.perf_1m_pct,
          r.perf_3m_pct,
          r.rally_4m_pct,
          r.pullback_pct,
          r.rs_score,
          r.purple_dots_4m,
          r.last_bar_range_pct,
          r.vcp_contracting,
          r.suggested_sl_pct,
          r.pos_size_1pct_risk,
          `"${(r.entry_signals || []).join(' | ')}"`,
        ].join(',')
      );
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nse_swing_scan_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const mrtColumns = useMemo(
    () => [
      {
        accessorKey: 'symbol',
        header: 'Stock',
        size: 165,
        Cell: ({ row }) => (
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
              {row.original.symbol}
            </Typography>
            <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', maxWidth: 155 }} noWrap>
              {row.original.company_name}
            </Typography>
          </Box>
        ),
      },
      {
        accessorKey: 'close',
        header: 'Close (₹)',
        size: 105,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => (
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 600, color: '#F8FAFC' }}>
              ₹{row.original.close.toLocaleString('en-IN')}
            </Typography>
            <Typography variant="caption" sx={{ color: '#64748B' }}>
              {row.original.turnover_cr} Cr
            </Typography>
          </Box>
        ),
      },
      {
        accessorKey: 'day_change_pct',
        header: '1D %',
        size: 90,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ cell }) => {
          const val = cell.getValue();
          return (
            <Chip
              size="small"
              label={`${val >= 0 ? '+' : ''}${val.toFixed(2)}%`}
              sx={{
                height: 22,
                fontWeight: 700,
                fontSize: '0.75rem',
                bgcolor: val >= 0 ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)',
                color: val >= 0 ? '#34D399' : '#F87171',
              }}
            />
          );
        },
      },
      {
        accessorKey: 'rvol_30d',
        header: 'Vol / RVOL',
        size: 125,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => (
          <Box>
            <Typography
              variant="body2"
              sx={{ fontWeight: 700, color: row.original.rvol_30d >= 3 ? '#34D399' : '#E2E8F0' }}
            >
              {row.original.rvol_30d.toFixed(2)}x
            </Typography>
            <Typography variant="caption" sx={{ color: '#94A3B8' }}>
              {formatVolume(row.original.volume)} / {formatVolume(row.original.avg_vol_30d)}
            </Typography>
          </Box>
        ),
      },
      {
        accessorKey: 'perf_1m_pct',
        header: '1M / 3M %',
        size: 110,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => (
          <Box>
            <Typography
              variant="caption"
              sx={{
                fontWeight: 700,
                display: 'block',
                color: row.original.perf_1m_pct >= 10 ? '#34D399' : '#CBD5E1',
              }}
            >
              1M: {row.original.perf_1m_pct >= 0 ? '+' : ''}
              {row.original.perf_1m_pct}%
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: row.original.perf_3m_pct >= 30 ? '#38BDF8' : '#94A3B8' }}
            >
              3M: {row.original.perf_3m_pct >= 0 ? '+' : ''}
              {row.original.perf_3m_pct}%
            </Typography>
          </Box>
        ),
      },
      {
        accessorKey: 'rally_4m_pct',
        header: '4M Rally / PB',
        size: 115,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => (
          <Box>
            <Typography
              variant="body2"
              sx={{ fontWeight: 700, color: row.original.rally_4m_pct >= 30 ? '#38BDF8' : '#E2E8F0' }}
            >
              +{row.original.rally_4m_pct.toFixed(1)}%
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: row.original.pullback_pct <= 25 ? '#94A3B8' : '#FBBF24' }}
            >
              PB -{row.original.pullback_pct.toFixed(1)}%
            </Typography>
          </Box>
        ),
      },
      {
        accessorKey: 'rs_score',
        header: 'RS',
        size: 75,
        muiTableHeadCellProps: { align: 'center' },
        muiTableBodyCellProps: { align: 'center' },
        Cell: ({ cell }) => {
          const val = cell.getValue();
          return (
            <Chip
              size="small"
              label={Math.round(val)}
              sx={{
                height: 22,
                minWidth: 36,
                fontWeight: 800,
                bgcolor:
                  val >= 80
                    ? 'rgba(16,185,129,0.2)'
                    : val >= 60
                    ? 'rgba(56,189,248,0.16)'
                    : 'rgba(148,163,184,0.14)',
                color: val >= 80 ? '#34D399' : val >= 60 ? '#38BDF8' : '#CBD5E1',
              }}
            />
          );
        },
      },
      {
        id: 'structure_dots',
        header: 'MAs & Dots',
        size: 155,
        enableSorting: false,
        Cell: ({ row }) => {
          const r = row.original;
          return (
            <Box sx={{ display: 'flex', gap: 0.4, flexWrap: 'wrap' }}>
              <Chip
                size="small"
                label="20S"
                sx={{
                  height: 18,
                  fontSize: '0.65rem',
                  bgcolor: r.above_20_sma ? 'rgba(16,185,129,0.16)' : 'rgba(100,116,139,0.15)',
                  color: r.above_20_sma ? '#34D399' : '#64748B',
                }}
              />
              <Chip
                size="small"
                label="21E"
                sx={{
                  height: 18,
                  fontSize: '0.65rem',
                  bgcolor: r.above_21_ema ? 'rgba(56,189,248,0.16)' : 'rgba(100,116,139,0.15)',
                  color: r.above_21_ema ? '#38BDF8' : '#64748B',
                }}
              />
              <Chip
                size="small"
                label="200E"
                sx={{
                  height: 18,
                  fontSize: '0.65rem',
                  bgcolor: r.above_200_ema ? 'rgba(59,130,246,0.18)' : 'rgba(100,116,139,0.15)',
                  color: r.above_200_ema ? '#60A5FA' : '#64748B',
                }}
              />
              {r.purple_dots_4m > 0 && (
                <Chip
                  size="small"
                  label={`${r.purple_dots_4m} PD`}
                  sx={{ height: 18, fontSize: '0.65rem', bgcolor: 'rgba(168,85,247,0.2)', color: '#C084FC' }}
                />
              )}
              {r.vcp_contracting && (
                <Chip
                  size="small"
                  label="VCP"
                  sx={{ height: 18, fontSize: '0.65rem', bgcolor: 'rgba(245,158,11,0.2)', color: '#FBBF24' }}
                />
              )}
            </Box>
          );
        },
      },
      {
        accessorKey: 'entry_signals',
        header: 'Entry Signals',
        size: 195,
        Cell: ({ cell }) => {
          const list = cell.getValue() || [];
          if (!list.length) return <Typography variant="caption" sx={{ color: '#64748B' }}>—</Typography>;
          return (
            <Box sx={{ display: 'flex', gap: 0.4, flexWrap: 'wrap' }}>
              {list.map((sig) => {
                const s = SIGNAL_COLORS[sig] || { bg: 'rgba(148,163,184,0.18)', color: '#E2E8F0' };
                return (
                  <Chip
                    key={sig}
                    size="small"
                    label={sig.replace(/_/g, ' ')}
                    sx={{ height: 19, fontSize: '0.65rem', fontWeight: 700, bgcolor: s.bg, color: s.color }}
                  />
                );
              })}
            </Box>
          );
        },
      },
      {
        accessorKey: 'suggested_sl_pct',
        header: 'SL% / Alloc',
        size: 100,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => (
          <Tooltip title="EP-74 Position Sizing (1% Account Risk): Allocation = 100 / SL%">
            <Box>
              <Typography variant="caption" sx={{ color: '#FBBF24', fontWeight: 700, display: 'block' }}>
                SL {row.original.suggested_sl_pct.toFixed(1)}%
              </Typography>
              <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                {row.original.pos_size_1pct_risk.toFixed(1)}% cap
              </Typography>
            </Box>
          </Tooltip>
        ),
      },
    ],
    []
  );

  const mkt = scanData?.market_environment;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.2 }}>
      {/* Top Page Title + Scan Trigger */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, color: '#F8FAFC', letterSpacing: '-0.02em' }}>
            Swing Trade Parameter Scanner
          </Typography>
          <Typography variant="body2" sx={{ color: '#94A3B8' }}>
            Select parameters from Manas Arora &amp; Himanshu Sharma (EP-74), then click Scan Stocks
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
          <Select
            size="small"
            value={params.universe_limit}
            onChange={(e) => setField('universe_limit', Number(e.target.value))}
            sx={{
              minWidth: 155,
              bgcolor: '#111A2E',
              color: '#F8FAFC',
              fontSize: '0.82rem',
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(148,163,184,0.24)' },
            }}
          >
            <MenuItem value={50}>Top 50 Liquid</MenuItem>
            <MenuItem value={150}>Top 150 Leaders</MenuItem>
            <MenuItem value={500}>Full NIFTY 500</MenuItem>
          </Select>

          <Tooltip title="Download fresh OHLCV from Yahoo Finance (free)">
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshIcon />}
              disabled={loading}
              onClick={() => handleRunScan(true)}
              sx={{ borderColor: 'rgba(148,163,184,0.28)', color: '#CBD5E1', textTransform: 'none' }}
            >
              Refresh Data
            </Button>
          </Tooltip>

          <Button
            variant="contained"
            color="primary"
            size="medium"
            startIcon={loading ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : <PlayArrowIcon />}
            disabled={loading}
            onClick={() => handleRunScan(false)}
            sx={{ fontWeight: 700, px: 2.5, textTransform: 'none' }}
          >
            {loading ? 'Scanning...' : `Scan Stocks (${selectedCount})`}
          </Button>
        </Box>
      </Box>

      {/* Preset Quick-Check Strip (Selects checkboxes; does not auto-submit so user can adjust) */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700, mr: 0.5 }}>
          QUICK PRESETS:
        </Typography>
        {presets.map((p) => {
          const active = activePresetId === p.id;
          return (
            <Tooltip key={p.id} title={`${p.author}: ${p.description}`} arrow>
              <Chip
                clickable
                onClick={() => selectPresetFields(p)}
                label={p.name}
                size="small"
                sx={{
                  fontWeight: active ? 700 : 500,
                  bgcolor: active ? 'rgba(16, 185, 129, 0.2)' : 'rgba(30, 41, 59, 0.72)',
                  color: active ? '#34D399' : '#CBD5E1',
                  border: active ? '1px solid rgba(16, 185, 129, 0.55)' : '1px solid rgba(148,163,184,0.18)',
                  '&:hover': { bgcolor: 'rgba(16, 185, 129, 0.14)' },
                }}
              />
            </Tooltip>
          );
        })}
        <Chip
          clickable
          icon={<RestartAltIcon sx={{ fontSize: '15px !important' }} />}
          label="Uncheck All"
          size="small"
          onClick={clearAllFields}
          sx={{ bgcolor: 'transparent', color: '#94A3B8', border: '1px dashed rgba(148,163,184,0.28)' }}
        />
      </Box>

      {/* Selectable Parameter Checklist Card */}
      <Card sx={{ bgcolor: '#111A2E', border: '1px solid rgba(148,163,184,0.16)', borderRadius: 2.5 }}>
        <Box
          onClick={() => setBuilderOpen((o) => !o)}
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: 2.2,
            py: 1.2,
            cursor: 'pointer',
            '&:hover': { bgcolor: 'rgba(255,255,255,0.02)' },
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
            <TuneIcon sx={{ fontSize: 19, color: '#38BDF8' }} />
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
              Select Parameters to Scan
            </Typography>
            <Chip
              size="small"
              label={`${selectedCount} selected`}
              sx={{ height: 20, fontSize: '0.72rem', bgcolor: 'rgba(16,185,129,0.16)', color: '#34D399', fontWeight: 700 }}
            />
          </Box>
          <IconButton size="small" sx={{ color: '#94A3B8' }}>
            {builderOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          </IconButton>
        </Box>

        <Collapse in={builderOpen}>
          <Divider sx={{ borderColor: 'rgba(148,163,184,0.12)' }} />
          <CardContent sx={{ p: 2.2 }}>
            <Grid container spacing={2.5}>
              {/* Column 1: Manas Arora Price, Volume & Performance */}
              <Grid item xs={12} md={4}>
                <Typography variant="caption" sx={{ color: '#38BDF8', fontWeight: 700, display: 'block', mb: 1 }}>
                  1. PRICE, VOLUME &amp; RALLY (MANAS ARORA)
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.9 }}>
                  <ParamCheckRow
                    checked={params.use_min_price}
                    onCheck={(c) => setField('use_min_price', c)}
                    label="Min Close Price"
                    hint="Manas Video 3 uses >= ₹30; Himanshu EP-74 uses >= ₹10"
                    value={params.min_price}
                    onValueChange={(v) => setField('min_price', v)}
                    unit="₹"
                  />
                  <ParamCheckRow
                    checked={params.use_max_price}
                    onCheck={(c) => setField('use_max_price', c)}
                    label="Max Close Price"
                    hint="Optional upper price ceiling"
                    value={params.max_price}
                    onValueChange={(v) => setField('max_price', v)}
                    unit="₹"
                  />
                  <ParamCheckRow
                    checked={params.use_day_chg}
                    onCheck={(c) => setField('use_day_chg', c)}
                    label="Min Today Gain"
                    hint="Manas Primary Volume Scan: >= 3%"
                    value={params.min_day_change_pct}
                    onValueChange={(v) => setField('min_day_change_pct', v)}
                    step={0.5}
                    unit="%"
                  />
                  <ParamCheckRow
                    checked={params.use_avg_vol}
                    onCheck={(c) => setField('use_avg_vol', c)}
                    label="30D Avg Volume >="
                    hint="Manas Video 3 liquidity filter: 200,000 (2 Lakh)"
                    value={params.min_avg_vol_30d}
                    onValueChange={(v) => setField('min_avg_vol_30d', v)}
                    step={50000}
                  />
                  <ParamCheckRow
                    checked={params.use_rvol}
                    onCheck={(c) => setField('use_rvol', c)}
                    label="Relative Vol (RVOL) >="
                    hint="Today Volume / 30D Avg Volume >= 3x"
                    value={params.min_rvol_30d}
                    onValueChange={(v) => setField('min_rvol_30d', v)}
                    step={0.5}
                    unit="x"
                  />
                  <ParamCheckRow
                    checked={params.use_perf_1m}
                    onCheck={(c) => setField('use_perf_1m', c)}
                    label="1-Month Perf >="
                    hint="Manas Video 3 secondary turnaround scan: >= 10%"
                    value={params.min_perf_1m_pct}
                    onValueChange={(v) => setField('min_perf_1m_pct', v)}
                    unit="%"
                  />
                  <ParamCheckRow
                    checked={params.use_perf_3m}
                    onCheck={(c) => setField('use_perf_3m', c)}
                    label="3-Month Perf >="
                    hint="Manas Video 3 performance scan: >= 30%"
                    value={params.min_perf_3m_pct}
                    onValueChange={(v) => setField('min_perf_3m_pct', v)}
                    unit="%"
                  />
                  <ParamCheckRow
                    checked={params.use_rally_4m}
                    onCheck={(c) => setField('use_rally_4m', c)}
                    label="4M Max Rally >="
                    hint="Minimum prior buying force from 4-month low (>= 30%)"
                    value={params.min_rally_4m_pct}
                    onValueChange={(v) => setField('min_rally_4m_pct', v)}
                    unit="%"
                  />
                  <ParamCheckRow
                    checked={params.use_max_pullback}
                    onCheck={(c) => setField('use_max_pullback', c)}
                    label="Max Pullback <="
                    hint="Controlled correction depth from 4M high (<= 25%)"
                    value={params.max_pullback_pct}
                    onValueChange={(v) => setField('max_pullback_pct', v)}
                    unit="%"
                  />
                </Box>
              </Grid>

              {/* Column 2: Trend, RS, Turnover, Purple Dots & VCP */}
              <Grid item xs={12} md={4}>
                <Typography variant="caption" sx={{ color: '#10B981', fontWeight: 700, display: 'block', mb: 1 }}>
                  2. TREND, VCP &amp; RS (MANAS + EP-74)
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.9 }}>
                  <ParamCheckRow
                    checked={params.use_turnover}
                    onCheck={(c) => setField('use_turnover', c)}
                    label="30D Turnover >="
                    hint="Himanshu EP-74 institutional liquidity filter: >= ₹7 Cr or ₹10 Cr"
                    value={params.min_turnover_cr}
                    onValueChange={(v) => setField('min_turnover_cr', v)}
                    step={1}
                    unit="Cr"
                  />
                  <ParamCheckRow
                    checked={params.use_rs_score}
                    onCheck={(c) => setField('use_rs_score', c)}
                    label="RS Rank (1-99) >="
                    hint="Himanshu EP-74 Relative Strength ranking: >= 80"
                    value={params.min_rs_score}
                    onValueChange={(v) => setField('min_rs_score', v)}
                  />
                  <ParamCheckRow
                    checked={params.use_purple_dots}
                    onCheck={(c) => setField('use_purple_dots', c)}
                    label="Purple Dots (4M) >="
                    hint="Manas Video 2: Days with >=5% move & >=5L volume"
                    value={params.min_purple_dots_4m}
                    onValueChange={(v) => setField('min_purple_dots_4m', v)}
                  />
                  <ParamCheckRow
                    checked={params.use_last_bar_range}
                    onCheck={(c) => setField('use_last_bar_range', c)}
                    label="Tight Last Bar <="
                    hint="Manas Video 4 VCP quality: last bar range <= 3% or 4%"
                    value={params.max_last_bar_range_pct}
                    onValueChange={(v) => setField('max_last_bar_range_pct', v)}
                    step={0.5}
                    unit="%"
                  />

                  <Divider sx={{ my: 0.4, borderColor: 'rgba(148,163,184,0.12)' }} />

                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0.7 }}>
                    {[
                      ['above_10_sma', 'Above 10 SMA'],
                      ['above_20_sma', 'Above 20 SMA'],
                      ['sma_20_rising', '20 SMA Rising'],
                      ['above_21_ema', 'Above 21 EMA'],
                      ['above_50_ema', 'Above 50 EMA'],
                      ['above_200_ema', 'Above 200 EMA'],
                      ['require_vcp_contraction', 'VCP Tight Base'],
                    ].map(([key, label]) => {
                      const active = Boolean(params[key]);
                      return (
                        <FormControlLabel
                          key={key}
                          sx={{
                            m: 0,
                            px: 0.8,
                            py: 0.2,
                            borderRadius: 1.2,
                            border: active
                              ? '1px solid rgba(16,185,129,0.45)'
                              : '1px solid rgba(148,163,184,0.12)',
                            bgcolor: active ? 'rgba(16,185,129,0.08)' : 'rgba(15,23,42,0.45)',
                          }}
                          control={
                            <Checkbox
                              size="small"
                              checked={active}
                              onChange={(e) => setField(key, e.target.checked)}
                              sx={{ p: 0.4, mr: 0.4 }}
                            />
                          }
                          label={<Typography variant="caption" sx={{ color: active ? '#F8FAFC' : '#CBD5E1' }}>{label}</Typography>}
                        />
                      );
                    })}
                  </Box>
                </Box>
              </Grid>

              {/* Column 3: Entry Patterns (EP-74 5 Methods + Manas Entries) */}
              <Grid item xs={12} md={4}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="caption" sx={{ color: '#F59E0B', fontWeight: 700 }}>
                    3. ENTRY SETUPS (OPTIONAL)
                  </Typography>
                  <Select
                    size="small"
                    value={params.signal_mode}
                    onChange={(e) => setField('signal_mode', e.target.value)}
                    sx={{ fontSize: '0.73rem', height: 26, minWidth: 115 }}
                  >
                    <MenuItem value="ANY">Match ANY</MenuItem>
                    <MenuItem value="ALL">Match ALL</MenuItem>
                  </Select>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.7 }}>
                  {SIGNAL_CATALOG.map((sig) => {
                    const checked = params.entry_signals.includes(sig.key);
                    return (
                      <Tooltip key={sig.key} title={sig.desc} placement="left" arrow>
                        <Box
                          onClick={() => toggleSignal(sig.key)}
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            px: 1,
                            py: 0.45,
                            borderRadius: 1.5,
                            cursor: 'pointer',
                            border: checked
                              ? '1px solid rgba(16,185,129,0.55)'
                              : '1px solid rgba(148,163,184,0.12)',
                            bgcolor: checked ? 'rgba(16,185,129,0.1)' : 'rgba(15,23,42,0.45)',
                            '&:hover': { borderColor: 'rgba(56,189,248,0.45)' },
                          }}
                        >
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                            <Checkbox
                              size="small"
                              checked={checked}
                              sx={{ p: 0.35 }}
                              onClick={(e) => e.stopPropagation()}
                              onChange={() => toggleSignal(sig.key)}
                            />
                            <Typography variant="caption" sx={{ color: checked ? '#34D399' : '#E2E8F0', fontWeight: checked ? 700 : 500 }}>
                              {sig.label}
                            </Typography>
                          </Box>
                          <Chip
                            size="small"
                            label={sig.source}
                            sx={{ height: 18, fontSize: '0.65rem', bgcolor: 'rgba(148,163,184,0.15)', color: '#CBD5E1' }}
                          />
                        </Box>
                      </Tooltip>
                    );
                  })}
                </Box>
              </Grid>
            </Grid>

            <Divider sx={{ my: 2, borderColor: 'rgba(148,163,184,0.12)' }} />

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
              <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                Tip: Pick parameters above (or click a Quick Preset), then press <strong>Scan Stocks</strong> to populate the Material React Table below.
              </Typography>
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <Button size="small" onClick={clearAllFields} sx={{ color: '#94A3B8', textTransform: 'none' }}>
                  Uncheck All
                </Button>
                <Button
                  variant="contained"
                  color="primary"
                  size="medium"
                  startIcon={loading ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : <PlayArrowIcon />}
                  disabled={loading}
                  onClick={() => handleRunScan(false)}
                  sx={{ fontWeight: 700, px: 3, textTransform: 'none' }}
                >
                  {loading ? 'Scanning...' : 'Scan Stocks'}
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Collapse>
      </Card>

      {loading && <LinearProgress color="primary" sx={{ borderRadius: 1 }} />}

      {error && (
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Pre-Scan Prompt State */}
      {!hasScanned && !loading && (
        <Paper
          sx={{
            p: 4,
            textAlign: 'center',
            bgcolor: 'rgba(17, 26, 46, 0.7)',
            border: '1px dashed rgba(56,189,248,0.35)',
            borderRadius: 2.5,
          }}
        >
          <CheckCircleOutlineIcon sx={{ fontSize: 38, color: '#10B981', mb: 1 }} />
          <Typography variant="h6" sx={{ fontWeight: 700, color: '#F8FAFC', mb: 0.5 }}>
            Ready to Scan
          </Typography>
          <Typography variant="body2" sx={{ color: '#94A3B8', maxWidth: 560, mx: 'auto', mb: 2 }}>
            Check the video parameters you want above (currently <strong>{selectedCount}</strong> active), then click{' '}
            <strong>Scan Stocks</strong> to view matching NSE stocks in the Material React Table.
          </Typography>
          <Button
            variant="contained"
            startIcon={<PlayArrowIcon />}
            onClick={() => handleRunScan(false)}
            sx={{ fontWeight: 700, px: 3, textTransform: 'none' }}
          >
            Scan Stocks Now
          </Button>
        </Paper>
      )}

      {/* Market Environment Bar + Material React Table Results */}
      {hasScanned && scanData && (
        <>
          {mkt && (
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 2,
                px: 2,
                py: 1.2,
                borderRadius: 2,
                bgcolor: 'rgba(17, 26, 46, 0.85)',
                border: '1px solid rgba(148,163,184,0.14)',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUpIcon sx={{ fontSize: 18, color: mkt.index_above_20_sma ? '#10B981' : '#F59E0B' }} />
                <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>
                  MARKET HEALTH ({mkt.index_name}):
                </Typography>
                <Chip
                  size="small"
                  label={
                    mkt.index_close
                      ? `${mkt.index_close} vs 20 SMA (${mkt.index_sma_20}) • ${
                          mkt.index_above_20_sma ? 'GREEN LIGHT' : 'CAUTION'
                        }`
                      : 'Breadth Mode'
                  }
                  sx={{
                    height: 22,
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    bgcolor: mkt.index_above_20_sma ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.15)',
                    color: mkt.index_above_20_sma ? '#34D399' : '#FBBF24',
                  }}
                />
              </Box>
              <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(148,163,184,0.15)' }} />
              <Typography variant="caption" sx={{ color: '#CBD5E1' }}>
                Above 20 SMA: <strong style={{ color: '#38BDF8' }}>{mkt.pct_above_20_sma}%</strong>
              </Typography>
              <Typography variant="caption" sx={{ color: '#CBD5E1' }}>
                Above 200 EMA: <strong style={{ color: '#10B981' }}>{mkt.pct_above_200_ema}%</strong>
              </Typography>
              <Typography variant="caption" sx={{ color: '#94A3B8', ml: 'auto' }}>
                As of {mkt.as_of_date} • {scanData.from_cache ? `Cached (${scanData.cache_age_minutes}m ago)` : 'Fresh yfinance'}
              </Typography>
            </Box>
          )}

          <MaterialReactTable
            columns={mrtColumns}
            data={scanData.results || []}
            enableRowActions
            positionActionsColumn="last"
            enableColumnOrdering
            enableStickyHeader
            initialState={{
              density: 'compact',
              pagination: { pageSize: 20, pageIndex: 0 },
              sorting: [{ id: 'rs_score', desc: true }],
            }}
            muiTablePaperProps={{
              elevation: 0,
              sx: {
                bgcolor: '#111A2E',
                border: '1px solid rgba(148,163,184,0.16)',
                borderRadius: 2.5,
                overflow: 'hidden',
              },
            }}
            muiTopToolbarProps={{
              sx: { bgcolor: '#0E1629', borderBottom: '1px solid rgba(148,163,184,0.12)' },
            }}
            muiBottomToolbarProps={{
              sx: { bgcolor: '#0E1629', borderTop: '1px solid rgba(148,163,184,0.12)' },
            }}
            muiTableHeadCellProps={{
              sx: {
                bgcolor: '#0B132B',
                color: '#CBD5E1',
                fontWeight: 700,
                fontSize: '0.78rem',
              },
            }}
            muiTableBodyRowProps={{
              sx: {
                bgcolor: '#111A2E',
                '&:hover td': { bgcolor: 'rgba(56,189,248,0.06)' },
              },
            }}
            muiTableContainerProps={{ sx: { maxHeight: 580 } }}
            renderTopToolbarCustomActions={() => (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pl: 0.5 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
                  Scan Results
                </Typography>
                <Chip
                  size="small"
                  label={`${scanData.total_matched} matched / ${scanData.total_scanned} scanned`}
                  sx={{ bgcolor: 'rgba(16,185,129,0.16)', color: '#34D399', fontWeight: 700 }}
                />
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<DownloadIcon />}
                  disabled={!scanData.results?.length}
                  onClick={handleExportCsv}
                  sx={{ borderColor: 'rgba(148,163,184,0.28)', color: '#CBD5E1', textTransform: 'none' }}
                >
                  Export CSV
                </Button>
              </Box>
            )}
            renderRowActions={({ row }) => (
              <Tooltip title="View Chart & Moving Averages">
                <IconButton
                  size="small"
                  onClick={() => openQuickChart(row.original)}
                  sx={{ color: '#38BDF8', bgcolor: 'rgba(56,189,248,0.1)' }}
                >
                  <ShowChartIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          />
        </>
      )}

      {/* Quick Chart Inspection Modal */}
      <Dialog
        open={Boolean(chartSymbol)}
        onClose={() => setChartSymbol(null)}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            bgcolor: '#0F172A',
            border: '1px solid rgba(148,163,184,0.2)',
            borderRadius: 2.5,
          },
        }}
      >
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
              {chartSymbol} — Daily Price &amp; Moving Averages
            </Typography>
            {selectedStockMeta && (
              <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                {selectedStockMeta.company_name} • Close ₹{selectedStockMeta.close} • RS{' '}
                {selectedStockMeta.rs_score} • 4M Rally +{selectedStockMeta.rally_4m_pct}% • SL{' '}
                {selectedStockMeta.suggested_sl_pct}% (Alloc {selectedStockMeta.pos_size_1pct_risk}% at 1% risk)
              </Typography>
            )}
          </Box>
          <IconButton onClick={() => setChartSymbol(null)} sx={{ color: '#94A3B8' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {chartLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : chartError ? (
            <Alert severity="warning">{chartError}</Alert>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
              <Box sx={{ width: '100%', height: 320 }}>
                <ResponsiveContainer>
                  <ComposedChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="date" tick={{ fill: '#94A3B8', fontSize: 11 }} minTickGap={25} />
                    <YAxis
                      yAxisId="price"
                      domain={['auto', 'auto']}
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      width={55}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: '#111A2E',
                        border: '1px solid rgba(148,163,184,0.25)',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Legend />
                    <Line
                      yAxisId="price"
                      type="monotone"
                      dataKey="close"
                      name="Close"
                      stroke="#F8FAFC"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      yAxisId="price"
                      type="monotone"
                      dataKey="sma20"
                      name="20 SMA (Manas)"
                      stroke="#10B981"
                      strokeWidth={1.6}
                      dot={false}
                    />
                    <Line
                      yAxisId="price"
                      type="monotone"
                      dataKey="ema21"
                      name="21 EMA (EP-74)"
                      stroke="#38BDF8"
                      strokeWidth={1.4}
                      strokeDasharray="4 2"
                      dot={false}
                    />
                    <Line
                      yAxisId="price"
                      type="monotone"
                      dataKey="ema50"
                      name="50 EMA (EP-74)"
                      stroke="#F59E0B"
                      strokeWidth={1.4}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </Box>

              <Box sx={{ width: '100%', height: 110 }}>
                <ResponsiveContainer>
                  <ComposedChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                    <XAxis dataKey="date" hide />
                    <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} width={55} tickFormatter={(v) => formatVolume(v)} />
                    <RechartsTooltip
                      formatter={(v) => formatVolume(v)}
                      contentStyle={{
                        backgroundColor: '#111A2E',
                        border: '1px solid rgba(148,163,184,0.25)',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="volume" name="Volume" fill="#3B82F6" opacity={0.75} />
                  </ComposedChart>
                </ResponsiveContainer>
              </Box>
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
