import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  MenuItem,
  Paper,
  Select,
  Switch,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  Popover,
  List,
  ListItemButton,
  ListItemText,
  Snackbar,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { MaterialReactTable } from 'material-react-table';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import RefreshIcon from '@mui/icons-material/Refresh';
import DownloadIcon from '@mui/icons-material/Download';
import TableViewIcon from '@mui/icons-material/TableView';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import CloseIcon from '@mui/icons-material/Close';
import TuneIcon from '@mui/icons-material/Tune';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import LightModeIcon from '@mui/icons-material/LightMode';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import FilterListIcon from '@mui/icons-material/FilterList';
import BookmarkAddIcon from '@mui/icons-material/BookmarkAdd';
import AddIcon from '@mui/icons-material/Add';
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
import { customScanApi, watchlistApi } from '../api/client';
import { exportScreenerToExcel } from '../utils/excelExport';
import { VolumeCandleChart, calcChartAvgVol30 } from '../components/VolumeCandleChart';

const INITIAL_PARAMS = {
  universe_limit: 2500,
  cap_filter: 'ALL',
  custom_symbols_text: '',

  // 1. Price & Liquidity
  use_min_price: true,
  min_price: 30,
  use_max_price: false,
  max_price: 5000,
  use_avg_vol: true,
  min_avg_vol_30d: 200000,
  use_turnover: false,
  min_turnover_cr: 7.0,
  use_rvol: false,
  min_rvol_30d: 3.0,

  // 2. Momentum & Performance
  use_day_chg: false,
  min_day_change_pct: 3.0,
  use_perf_1m: false,
  min_perf_1m_pct: 10.0,
  use_perf_3m: false,
  min_perf_3m_pct: 30.0,
  use_rally_4m: false,
  min_rally_4m_pct: 30.0,
  use_max_pullback: false,
  max_pullback_pct: 25.0,
  use_rs_score: false,
  min_rs_score: 80,
  use_dist_52w_high: false,
  max_dist_52w_high_pct: 25,
  use_pct_above_52w_low: false,
  min_pct_above_52w_low: 50,
  use_months_since_52w_high: false,
  max_months_since_52w_high: 6,

  // 3. Trend, Moving Averages & Volatility Structure
  above_10_sma: false,
  above_20_sma: false,
  sma_20_rising: false,
  above_50_sma: false,
  above_200_sma: false,
  sma_50_above_200: false,
  sma_200_rising_3m: false,
  above_21_ema: false,
  above_50_ema: false,
  above_200_ema: false,
  require_vcp_contraction: false,
  use_last_bar_range: false,
  max_last_bar_range_pct: 4.0,
  use_purple_dots: false,
  min_purple_dots_4m: 2,

  // 4. Technical Pattern Signals
  entry_signals: [],
  signal_mode: 'ANY',
};

const BUILTIN_PRESET_FALLBACK = {
  manas_super_performance: {
    id: 'manas_super_performance',
    name: 'Stage-2 Super-Performance (52W / 200 MA)',
    params: {
      universe_limit: 2500,
      min_price: 30,
      max_dist_52w_high_pct: 25,
      min_pct_above_52w_low: 50,
      max_months_since_52w_high: 6,
      above_50_sma: true,
      above_200_sma: true,
      sma_50_above_200: true,
      sma_200_rising_3m: true,
    },
  },
};

const PATTERN_TRIGGERS = [
  {
    key: 'STANDARD_BREAKOUT',
    label: 'Standard Breakout',
    desc: 'Breaks above 60-day range high with expanding relative volume.',
  },
  {
    key: 'PIVOT_BREAKOUT',
    label: 'Inside Pivot Breakout',
    desc: 'Tight consolidation pivot near 21/50 EMA breaking out before major high.',
  },
  {
    key: 'PULLBACK_EMA',
    label: 'EMA Pullback Bounce',
    desc: 'Low-volume pullback resting on rising 21/50 EMA with green reversal.',
  },
  {
    key: 'SHAKEOUT',
    label: 'Shakeout Reversal',
    desc: 'Undercuts short-term EMA support intraday and closes strongly back above.',
  },
  {
    key: 'GAP_UP',
    label: 'Gap-Up Continuation',
    desc: 'Opens with >=3% gap and sustains above gap session low.',
  },
  {
    key: 'STRONG_START',
    label: 'Strong Open (Open ≈ Low)',
    desc: 'Gap-up opening within 1% of session low and closing above prior high.',
  },
  {
    key: 'ONE_MONTH_HIGH',
    label: '1-Month Closing High',
    desc: 'Closes at a fresh 21-trading-day high to spot early leadership.',
  },
  {
    key: 'CLIMAX_REVERSAL',
    label: 'Climax Oversold',
    desc: '4+ consecutive red bars extended >=15% below 20 SMA for bounce watch.',
  },
];

const SIGNAL_STYLES = {
  STANDARD_BREAKOUT: { bg: 'rgba(16,185,129,0.16)', color: '#34D399' },
  PIVOT_BREAKOUT: { bg: 'rgba(56,189,248,0.16)', color: '#38BDF8' },
  PULLBACK_EMA: { bg: 'rgba(139,92,246,0.18)', color: '#A78BFA' },
  SHAKEOUT: { bg: 'rgba(245,158,11,0.16)', color: '#FBBF24' },
  GAP_UP: { bg: 'rgba(236,72,153,0.16)', color: '#F472B6' },
  STRONG_START: { bg: 'rgba(16,185,129,0.2)', color: '#10B981' },
  ONE_MONTH_HIGH: { bg: 'rgba(59,130,246,0.18)', color: '#60A5FA' },
  CLIMAX_REVERSAL: { bg: 'rgba(249,115,22,0.18)', color: '#FB923C' },
};

const formatVolume = (vol) => {
  if (vol === null || vol === undefined) return '-';
  if (vol >= 10000000) return `${(vol / 10000000).toFixed(2)} Cr`;
  if (vol >= 100000) return `${(vol / 100000).toFixed(2)} L`;
  return Number(vol).toLocaleString('en-IN');
};

function MetricFilterField({ checked, onCheck, label, value, onChange, step = 1, unit, tooltip }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1,
        px: 1.1,
        py: 0.55,
        borderRadius: 1.5,
        border: checked ? '1px solid rgba(16,185,129,0.4)' : '1px solid rgba(148,163,184,0.1)',
        bgcolor: checked ? 'rgba(16,185,129,0.06)' : 'rgba(8,14,30,0.45)',
        transition: 'border-color 0.15s ease',
      }}
    >
      <Tooltip title={tooltip || ''} placement="top-start" arrow>
        <FormControlLabel
          sx={{ m: 0, flex: 1, minWidth: 0 }}
          control={
            <Checkbox
              size="small"
              checked={checked}
              onChange={(e) => onCheck(e.target.checked)}
              color="primary"
              sx={{ p: 0.4, mr: 0.6 }}
            />
          }
          label={
            <Typography
              variant="caption"
              sx={{ color: checked ? '#F8FAFC' : '#94A3B8', fontWeight: checked ? 600 : 400 }}
              noWrap
            >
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
        onChange={(e) => onChange(e.target.value)}
        inputProps={{ step, style: { padding: '4px 6px', fontSize: '0.79rem', textAlign: 'right' } }}
        sx={{
          width: 96,
          '& .MuiOutlinedInput-root': {
            bgcolor: checked ? '#0B132B' : 'transparent',
            '& fieldset': { borderColor: checked ? 'rgba(16,185,129,0.35)' : 'rgba(148,163,184,0.15)' },
          },
        }}
        InputProps={
          unit
            ? {
              endAdornment: (
                <Typography variant="caption" sx={{ color: '#64748B', fontSize: '0.68rem', ml: 0.3 }}>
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
  const [selectedPresetId, setSelectedPresetId] = useState('custom');
  const [params, setParams] = useState(INITIAL_PARAMS);
  const [builderOpen, setBuilderOpen] = useState(true);

  const [hasScanned, setHasScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState(null);
  const [scanData, setScanData] = useState(null);
  const scanAbortRef = useRef(null);
  const scanRunIdRef = useRef(0);

  useEffect(() => {
    return () => {
      scanRunIdRef.current += 1;
      scanAbortRef.current?.abort();
    };
  }, []);
  const [resultSectorFilter, setResultSectorFilter] = useState([]);
  const [resultCapFilter, setResultCapFilter] = useState([]);

  const getRowCap = (row) => {
    if (row.cap_category) return row.cap_category;
    const mcap = Number(row.market_cap_cr);
    if (Number.isFinite(mcap) && mcap > 0) {
      if (mcap >= 20000) return 'Large';
      if (mcap >= 5000) return 'Mid';
      if (mcap >= 500) return 'Small';
      return 'Micro';
    }
    const turn = Number(row.turnover_cr) || 0;
    if (turn >= 200) return 'Large';
    if (turn >= 40) return 'Mid';
    if (turn >= 5) return 'Small';
    return 'Micro';
  };

  const distinctSectors = useMemo(() => {
    const list = scanData?.results || [];
    return Array.from(new Set(list.map((r) => r.sector).filter((s) => s && s.trim() !== ''))).sort();
  }, [scanData]);

  const distinctCaps = useMemo(() => {
    const list = scanData?.results || [];
    const order = ['Large', 'Mid', 'Small', 'Micro'];
    const present = new Set(list.map(getRowCap));
    return order.filter((c) => present.has(c));
  }, [scanData]);

  const filteredResults = useMemo(() => {
    const list = scanData?.results || [];
    return list.filter((row) => {
      if (resultSectorFilter.length > 0 && !resultSectorFilter.includes(row.sector || '')) return false;
      if (resultCapFilter.length > 0 && !resultCapFilter.includes(getRowCap(row))) return false;
      return true;
    });
  }, [scanData, resultSectorFilter, resultCapFilter]);

  // Scan Rules Playbook Modal
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rulesTab, setRulesTab] = useState(0);

  // Quick Chart Modal
  const muiTheme = useTheme();
  const isMobile = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const [chartSymbol, setChartSymbol] = useState(null);
  const [chartFullScreen, setChartFullScreen] = useState(false);
  const [chartLightMode, setChartLightMode] = useState(() => localStorage.getItem('nifty_chart_light') === 'true');
  const toggleChartLightMode = () => {
    setChartLightMode((prev) => {
      const next = !prev;
      localStorage.setItem('nifty_chart_light', String(next));
      return next;
    });
  };
  const [wlAnchor, setWlAnchor] = useState(null);
  const [wlCategories, setWlCategories] = useState([]);
  const [wlAddingCat, setWlAddingCat] = useState(false);
  const [wlNewCat, setWlNewCat] = useState('');
  const [wlToast, setWlToast] = useState('');

  const handleOpenWatchlistMenu = async (e) => {
    setWlAnchor(e.currentTarget);
    try {
      const cats = await watchlistApi.getCategories();
      setWlCategories(cats || []);
    } catch {
      // ignore
    }
  };

  const handleCreateWlCategory = async () => {
    const trimmed = wlNewCat.trim();
    if (!trimmed) return;
    try {
      const created = await watchlistApi.createCategory(trimmed);
      setWlCategories((prev) => (prev.some((c) => c.id === created.id) ? prev : [...prev, created]));
      setWlNewCat('');
      setWlAddingCat(false);
    } catch {
      // ignore
    }
  };

  const handleAddToWatchlist = async (cat) => {
    if (!chartSymbol) return;
    try {
      await watchlistApi.addItem({
        categoryId: cat.id,
        symbol: chartSymbol,
        companyName: selectedStockMeta?.company_name || chartSymbol,
        sector: selectedStockMeta?.sector || null,
      });
      setWlAnchor(null);
      setWlToast(`Added ${chartSymbol} to "${cat.name}"`);
    } catch {
      setWlToast(`Failed to add ${chartSymbol}`);
    }
  };
  const [chartInterval, setChartInterval] = useState('1d');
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
      .catch(() => { });
    return () => {
      mounted = false;
    };
  }, [rulesOpen]);

  const setField = (key, val) => {
    setSelectedPresetId('custom');
    setParams((prev) => ({ ...prev, [key]: val }));
  };

  const toggleSignal = (sigKey) => {
    setSelectedPresetId('custom');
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

  const applyPresetById = (presetId, autoScan = false) => {
    if (presetId === 'custom') {
      setSelectedPresetId('custom');
      return;
    }
    const preset = presets.find((x) => x.id === presetId) || BUILTIN_PRESET_FALLBACK[presetId];
    if (!preset) return;
    if (!presets.find((x) => x.id === presetId)) {
      setPresets((prev) => (prev.some((x) => x.id === preset.id) ? prev : [...prev, preset]));
    }
    const p = preset.params || {};
    const nextParams = {
      ...params,
      universe_limit: params.universe_limit || 2500,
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
      use_dist_52w_high: p.max_dist_52w_high_pct !== null && p.max_dist_52w_high_pct !== undefined,
      max_dist_52w_high_pct: p.max_dist_52w_high_pct ?? 25,
      use_pct_above_52w_low: p.min_pct_above_52w_low !== null && p.min_pct_above_52w_low !== undefined,
      min_pct_above_52w_low: p.min_pct_above_52w_low ?? 50,
      use_months_since_52w_high: p.max_months_since_52w_high !== null && p.max_months_since_52w_high !== undefined,
      max_months_since_52w_high: p.max_months_since_52w_high ?? 6,
      use_purple_dots: p.min_purple_dots_4m !== null && p.min_purple_dots_4m !== undefined,
      min_purple_dots_4m: p.min_purple_dots_4m ?? 2,
      use_last_bar_range: p.max_last_bar_range_pct !== null && p.max_last_bar_range_pct !== undefined,
      max_last_bar_range_pct: p.max_last_bar_range_pct ?? 4.0,
      above_10_sma: Boolean(p.above_10_sma),
      above_20_sma: Boolean(p.above_20_sma),
      sma_20_rising: Boolean(p.sma_20_rising),
      above_50_sma: Boolean(p.above_50_sma),
      above_200_sma: Boolean(p.above_200_sma),
      sma_50_above_200: Boolean(p.sma_50_above_200),
      sma_200_rising_3m: Boolean(p.sma_200_rising_3m),
      above_21_ema: Boolean(p.above_21_ema),
      above_50_ema: Boolean(p.above_50_ema),
      above_200_ema: Boolean(p.above_200_ema),
      require_vcp_contraction: Boolean(p.require_vcp_contraction),
      entry_signals: Array.isArray(p.entry_signals) ? [...p.entry_signals] : [],
      signal_mode: p.signal_mode || 'ANY',
    };
    setSelectedPresetId(preset.id);
    setParams(nextParams);
    if (autoScan) {
      executeScan(false, nextParams);
    } else {
      setBuilderOpen(true);
    }
  };

  const clearAllFilters = () => {
    setSelectedPresetId('custom');
    setParams({
      ...INITIAL_PARAMS,
      universe_limit: params.universe_limit,
      use_min_price: false,
      use_avg_vol: false,
    });
  };

  const activeChips = useMemo(() => {
    const chips = [];
    if (params.use_min_price) chips.push({ key: 'use_min_price', label: `Price >= ₹${params.min_price}` });
    if (params.use_max_price) chips.push({ key: 'use_max_price', label: `Price <= ₹${params.max_price}` });
    if (params.use_avg_vol) chips.push({ key: 'use_avg_vol', label: `30D Vol >= ${formatVolume(params.min_avg_vol_30d)}` });
    if (params.use_turnover) chips.push({ key: 'use_turnover', label: `Turnover >= ₹${params.min_turnover_cr} Cr` });
    if (params.use_rvol) chips.push({ key: 'use_rvol', label: `RVOL >= ${params.min_rvol_30d}x` });
    if (params.use_day_chg) chips.push({ key: 'use_day_chg', label: `1D >= ${params.min_day_change_pct}%` });
    if (params.use_perf_1m) chips.push({ key: 'use_perf_1m', label: `1M >= ${params.min_perf_1m_pct}%` });
    if (params.use_perf_3m) chips.push({ key: 'use_perf_3m', label: `3M >= ${params.min_perf_3m_pct}%` });
    if (params.use_rally_4m) chips.push({ key: 'use_rally_4m', label: `4M Rally >= ${params.min_rally_4m_pct}%` });
    if (params.use_max_pullback) chips.push({ key: 'use_max_pullback', label: `Pullback <= ${params.max_pullback_pct}%` });
    if (params.use_rs_score) chips.push({ key: 'use_rs_score', label: `RS >= ${params.min_rs_score}` });
    if (params.use_dist_52w_high) chips.push({ key: 'use_dist_52w_high', label: `<= ${params.max_dist_52w_high_pct}% of 52W H` });
    if (params.use_pct_above_52w_low) chips.push({ key: 'use_pct_above_52w_low', label: `>= +${params.min_pct_above_52w_low}% off 52W L` });
    if (params.use_months_since_52w_high) chips.push({ key: 'use_months_since_52w_high', label: `52W High <= ${params.max_months_since_52w_high}M` });
    if (params.above_10_sma) chips.push({ key: 'above_10_sma', label: '> 10 SMA' });
    if (params.above_20_sma) chips.push({ key: 'above_20_sma', label: '> 20 SMA' });
    if (params.sma_20_rising) chips.push({ key: 'sma_20_rising', label: '20 SMA Rising' });
    if (params.above_50_sma) chips.push({ key: 'above_50_sma', label: '> 50 SMA' });
    if (params.above_200_sma) chips.push({ key: 'above_200_sma', label: '> 200 SMA' });
    if (params.sma_50_above_200) chips.push({ key: 'sma_50_above_200', label: '50 > 200 MA' });
    if (params.sma_200_rising_3m) chips.push({ key: 'sma_200_rising_3m', label: '200 MA Rising 3M' });
    if (params.above_21_ema) chips.push({ key: 'above_21_ema', label: '> 21 EMA' });
    if (params.above_50_ema) chips.push({ key: 'above_50_ema', label: '> 50 EMA' });
    if (params.above_200_ema) chips.push({ key: 'above_200_ema', label: '> 200 EMA' });
    if (params.require_vcp_contraction) chips.push({ key: 'require_vcp_contraction', label: 'VCP Contracting' });
    if (params.use_last_bar_range) chips.push({ key: 'use_last_bar_range', label: `Bar <= ${params.max_last_bar_range_pct}%` });
    if (params.use_purple_dots) chips.push({ key: 'use_purple_dots', label: `5%+ Vol Days >= ${params.min_purple_dots_4m}` });
    (params.entry_signals || []).forEach((sig) => {
      chips.push({ key: `SIG:${sig}`, label: sig.replace(/_/g, ' ') });
    });
    return chips;
  }, [params]);

  const buildApiPayload = (forceRefresh = false, p = params) => ({
    universe_limit: Number(p.universe_limit) || 2500,
    cap_filter: p.cap_filter || 'ALL',
    force_refresh: Boolean(forceRefresh),
    min_price: p.use_min_price ? Number(p.min_price) : null,
    max_price: p.use_max_price ? Number(p.max_price) : null,
    min_day_change_pct: p.use_day_chg ? Number(p.min_day_change_pct) : null,
    min_avg_vol_30d: p.use_avg_vol ? parseInt(p.min_avg_vol_30d, 10) : null,
    min_rvol_30d: p.use_rvol ? Number(p.min_rvol_30d) : null,
    min_turnover_cr: p.use_turnover ? Number(p.min_turnover_cr) : null,
    min_perf_1m_pct: p.use_perf_1m ? Number(p.min_perf_1m_pct) : null,
    min_perf_3m_pct: p.use_perf_3m ? Number(p.min_perf_3m_pct) : null,
    min_rally_4m_pct: p.use_rally_4m ? Number(p.min_rally_4m_pct) : null,
    max_pullback_pct: p.use_max_pullback ? Number(p.max_pullback_pct) : null,
    min_rs_score: p.use_rs_score ? Number(p.min_rs_score) : null,
    max_dist_52w_high_pct: p.use_dist_52w_high ? Number(p.max_dist_52w_high_pct) : null,
    min_pct_above_52w_low: p.use_pct_above_52w_low ? Number(p.min_pct_above_52w_low) : null,
    max_months_since_52w_high: p.use_months_since_52w_high ? parseInt(p.max_months_since_52w_high, 10) : null,
    above_10_sma: Boolean(p.above_10_sma),
    above_20_sma: Boolean(p.above_20_sma),
    sma_20_rising: Boolean(p.sma_20_rising),
    above_50_sma: Boolean(p.above_50_sma),
    above_200_sma: Boolean(p.above_200_sma),
    sma_50_above_200: Boolean(p.sma_50_above_200),
    sma_200_rising_3m: Boolean(p.sma_200_rising_3m),
    above_21_ema: Boolean(p.above_21_ema),
    above_50_ema: Boolean(p.above_50_ema),
    above_200_ema: Boolean(p.above_200_ema),
    min_purple_dots_4m: p.use_purple_dots ? parseInt(p.min_purple_dots_4m, 10) : null,
    max_last_bar_range_pct: p.use_last_bar_range ? Number(p.max_last_bar_range_pct) : null,
    require_vcp_contraction: Boolean(p.require_vcp_contraction),
    entry_signals: p.entry_signals || [],
    signal_mode: p.signal_mode || 'ANY',
    custom_symbols: (p.custom_symbols_text || '')
      .split(/[\s,]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean),
  });

  const stopActiveScan = () => {
    scanRunIdRef.current += 1;
    scanAbortRef.current?.abort();
    scanAbortRef.current = null;
    setLoading(false);
    setIsStreaming(false);
  };

  const executeScan = async (forceRefresh = false, overrideParams = null) => {
    // Cancel any previous in-flight request or chunked background stream immediately
    const runId = ++scanRunIdRef.current;
    scanAbortRef.current?.abort();
    const controller = new AbortController();
    scanAbortRef.current = controller;

    const activeParams = overrideParams || params;
    setHasScanned(true);
    setLoading(true);
    setIsStreaming(false);
    setError(null);
    try {
      const payload = buildApiPayload(forceRefresh, activeParams);
      const isLargeUniverse = !payload.custom_symbols?.length && (payload.universe_limit || 0) >= 500;

      if (isLargeUniverse) {
        const chunkLimits = [60, 200, 450, 700, 950, 1200, 1450, 1700, 1950, 2200, payload.universe_limit].filter(
          (v, i, arr) => v <= payload.universe_limit && arr.indexOf(v) === i
        );

        // Chunk 1: Fast initial batch (~10-20+ results immediately)
        const firstChunk = await customScanApi.runCustomScan(
          { ...payload, universe_limit: chunkLimits[0] },
          controller.signal
        );
        if (scanRunIdRef.current !== runId || controller.signal.aborted) return;

        setScanData(firstChunk);
        setBuilderOpen(false);
        setLoading(false);

        // Remaining chunks: progressively stream larger batches into the table
        if (chunkLimits.length > 1) {
          setIsStreaming(true);
          (async () => {
            try {
              for (let i = 1; i < chunkLimits.length; i++) {
                if (scanRunIdRef.current !== runId || controller.signal.aborted) break;
                try {
                  const nextData = await customScanApi.runCustomScan(
                    { ...payload, universe_limit: chunkLimits[i] },
                    controller.signal
                  );
                  if (scanRunIdRef.current !== runId || controller.signal.aborted) break;
                  setScanData(nextData);
                } catch {
                  break;
                }
              }
            } finally {
              if (scanRunIdRef.current === runId) {
                setIsStreaming(false);
              }
            }
          })();
        }
        return;
      }

      const data = await customScanApi.runCustomScan(payload, controller.signal);
      if (scanRunIdRef.current !== runId || controller.signal.aborted) return;
      setScanData(data);
      setBuilderOpen(false);
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || controller.signal.aborted) {
        return;
      }
      if (scanRunIdRef.current === runId) {
        setError(
          err?.response?.data?.detail ||
          err?.message ||
          'Failed to run scan. Verify backend is running on port 8081.'
        );
      }
    } finally {
      if (scanRunIdRef.current === runId) {
        setLoading(false);
      }
    }
  };

  const fetchChartCandles = async (sym, tf = '1d') => {
    setChartInterval(tf);
    setChartLoading(true);
    setChartError(null);
    try {
      const res = await customScanApi.getQuickChart(sym, 10000, tf);
      setChartData(res.candles || []);
    } catch (err) {
      setChartError(err?.response?.data?.detail || 'Failed to load candles');
      setChartData([]);
    } finally {
      setChartLoading(false);
    }
  };

  const openQuickChart = async (row) => {
    setChartSymbol(row.symbol);
    setSelectedStockMeta(row);
    await fetchChartCandles(row.symbol, '1d');
  };

  const handleExportExcel = async (rowsToExport) => {
    const presetObj = presets.find((p) => p.id === selectedPresetId);
    const label = presetObj ? presetObj.name : 'Custom Criteria';
    await exportScreenerToExcel(rowsToExport, scanData?.market_environment, label);
  };

  const mrtColumns = useMemo(
    () => [
      {
        id: 'sl_no',
        header: '#',
        size: 15,
        minSize: 15,
        maxSize: 40,
        grow: false,
        enableSorting: false,
        enableColumnFilter: false,
        enableColumnActions: false,
        enableColumnDragging: false,
        muiTableHeadCellProps: { align: 'center', sx: { px: 0.5, width: 15 } },
        muiTableBodyCellProps: { align: 'center', sx: { px: 0.5, width: 15 } },
        Cell: ({ row, table }) => {
          const { pageIndex, pageSize } = table.getState().pagination;
          return (
            <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700 }}>
              {pageIndex * pageSize + row.index + 1}
            </Typography>
          );
        },
      },
      {
        accessorKey: 'symbol',
        header: 'Instrument',
        size: 165,
        Cell: ({ row }) => (
          <Tooltip title="Click to open Quick Chart">
            <Box
              onClick={() => openQuickChart(row.original)}
              sx={{
                cursor: 'pointer',
                '&:hover .sym-title': { color: '#38BDF8', textDecoration: 'underline' },
              }}
            >
              <Typography className="sym-title" variant="body2" sx={{ fontWeight: 700, color: '#F8FAFC', transition: 'color 0.15s' }}>
                {row.original.symbol}
              </Typography>
              <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', maxWidth: 155 }} noWrap>
                {row.original.company_name}
              </Typography>
            </Box>
          </Tooltip>
        ),
      },
      {
        accessorKey: 'sector',
        header: 'Sector',
        size: 135,
        Cell: ({ row }) => (
          <Typography variant="caption" sx={{ color: '#CBD5E1', fontWeight: 500 }} noWrap title={row.original.sector || ''}>
            {row.original.sector || '—'}
          </Typography>
        ),
      },
      {
        id: 'cap',
        header: 'Cap',
        size: 72,
        accessorFn: (row) => {
          if (row.cap_category) return row.cap_category;
          const mcap = Number(row.market_cap_cr);
          if (Number.isFinite(mcap) && mcap > 0) {
            if (mcap >= 20000) return 'Large';
            if (mcap >= 5000) return 'Mid';
            return 'Small';
          }
          const turn = Number(row.turnover_cr || 0);
          if (turn >= 200) return 'Large';
          if (turn >= 40) return 'Mid';
          return 'Small';
        },
        Cell: ({ cell }) => {
          const cap = cell.getValue();
          const color = cap === 'Large' ? '#38BDF8' : cap === 'Mid' ? '#F59E0B' : '#A78BFA';
          return (
            <Chip
              size="small"
              label={cap}
              sx={{
                height: 20,
                fontSize: '0.68rem',
                fontWeight: 700,
                bgcolor: `${color}1A`,
                color,
                border: `1px solid ${color}4D`,
              }}
            />
          );
        },
      },
      {
        accessorKey: 'day_change_pct',
        header: '1D %',
        size: 75,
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
        accessorKey: 'perf_1w_pct',
        header: '1W %',
        size: 72,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => {
          const val = row.original.perf_1w_pct ?? 0;
          return (
            <Typography
              variant="caption"
              sx={{
                fontWeight: 700,
                color: val > 0 ? '#34D399' : val < 0 ? '#F87171' : '#CBD5E1',
              }}
            >
              {val >= 0 ? '+' : ''}
              {val}%
            </Typography>
          );
        },
      },
      {
        accessorKey: 'perf_1m_pct',
        header: '1M %',
        size: 72,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => (
          <Typography
            variant="caption"
            sx={{
              fontWeight: 700,
              color: row.original.perf_1m_pct >= 10 ? '#34D399' : '#CBD5E1',
            }}
          >
            {row.original.perf_1m_pct >= 0 ? '+' : ''}
            {row.original.perf_1m_pct}%
          </Typography>
        ),
      },
      {
        accessorKey: 'perf_3m_pct',
        header: '3M %',
        size: 72,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => (
          <Typography
            variant="caption"
            sx={{
              fontWeight: 700,
              color: row.original.perf_3m_pct >= 30 ? '#38BDF8' : '#94A3B8',
            }}
          >
            {row.original.perf_3m_pct >= 0 ? '+' : ''}
            {row.original.perf_3m_pct}%
          </Typography>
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
        accessorKey: 'dist_from_52w_high_pct',
        header: '52W High / Low',
        size: 130,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => (
          <Box>
            <Typography
              variant="caption"
              sx={{
                fontWeight: 700,
                display: 'block',
                color: row.original.dist_from_52w_high_pct <= 25 ? '#00E5A3' : '#94A3B8',
              }}
            >
              -{row.original.dist_from_52w_high_pct.toFixed(1)}% H ({row.original.months_since_52w_high}M)
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: row.original.pct_above_52w_low >= 50 ? '#00C2FF' : '#94A3B8' }}
            >
              +{row.original.pct_above_52w_low.toFixed(1)}% off L
            </Typography>
          </Box>
        ),
      },
      {
        accessorKey: 'rs_score',
        header: 'RS Rank',
        size: 80,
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
        id: 'ma_structure',
        header: 'Trend & VCP',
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
                  bgcolor: r.above_20_sma ? 'rgba(16,185,129,0.16)' : 'rgba(100,116,139,0.14)',
                  color: r.above_20_sma ? '#34D399' : '#64748B',
                }}
              />
              <Chip
                size="small"
                label="21E"
                sx={{
                  height: 18,
                  fontSize: '0.65rem',
                  bgcolor: r.above_21_ema ? 'rgba(56,189,248,0.16)' : 'rgba(100,116,139,0.14)',
                  color: r.above_21_ema ? '#38BDF8' : '#64748B',
                }}
              />
              <Chip
                size="small"
                label="200E"
                sx={{
                  height: 18,
                  fontSize: '0.65rem',
                  bgcolor: r.above_200_ema ? 'rgba(59,130,246,0.18)' : 'rgba(100,116,139,0.14)',
                  color: r.above_200_ema ? '#60A5FA' : '#64748B',
                }}
              />
              {r.purple_dots_4m > 0 && (
                <Chip
                  size="small"
                  label={`${r.purple_dots_4m} HV`}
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
        header: 'Active Patterns',
        size: 190,
        Cell: ({ cell }) => {
          const list = cell.getValue() || [];
          if (!list.length) return <Typography variant="caption" sx={{ color: '#64748B' }}>—</Typography>;
          return (
            <Box sx={{ display: 'flex', gap: 0.4, flexWrap: 'wrap' }}>
              {list.map((sig) => {
                const s = SIGNAL_STYLES[sig] || { bg: 'rgba(148,163,184,0.18)', color: '#E2E8F0' };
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
        header: 'Risk / Size',
        size: 100,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => (
          <Tooltip title="Suggested SL% (LOD) & Position Sizing = 100 / SL% at 1% Account Risk">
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
    <Box sx={{ p: { xs: 1.25, sm: 2, md: 3 }, maxWidth: 1680, mx: 'auto', display: 'flex', flexDirection: 'column', gap: { xs: 1.5, md: 2.2 } }}>
      {/* Clean Enterprise Screener Top Toolbar */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 1.5, sm: 2 },
          background: 'linear-gradient(135deg, rgba(13, 21, 39, 0.96) 0%, rgba(8, 13, 27, 0.98) 100%)',
          border: '1px solid rgba(0, 194, 255, 0.2)',
          borderRadius: 2.5,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: { xs: 1.5, md: 2 },
        }}
      >
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, color: '#F8FAFC', letterSpacing: '-0.02em', fontSize: { xs: '1.2rem', md: '1.5rem' } }}>
            Equity Screener
          </Typography>
          <Typography variant="body2" sx={{ color: '#94A3B8', fontSize: { xs: '0.78rem', md: '0.875rem' } }}>
            Multi-factor technical, liquidity, momentum &amp; volatility screening across NSE equities
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', width: { xs: '100%', lg: 'auto' } }}>
          <Select
            size="small"
            value={params.universe_limit}
            onChange={(e) => setField('universe_limit', Number(e.target.value))}
            sx={{
              minWidth: { xs: 'calc(50% - 4px)', sm: 140 },
              flex: { xs: '1 1 calc(50% - 4px)', sm: '0 0 auto' },
              bgcolor: '#111A2E',
              color: '#F8FAFC',
              fontSize: '0.82rem',
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(148,163,184,0.22)' },
            }}
          >
            <MenuItem value={50}>NIFTY 50 Liquid</MenuItem>
            <MenuItem value={150}>Top 150 Equities</MenuItem>
            <MenuItem value={151}>NIFTY Midcap 150</MenuItem>
            <MenuItem value={500}>NIFTY 500</MenuItem>
            <MenuItem value={2500}>All NSE (2000+)</MenuItem>
          </Select>

          <Select
            size="small"
            value={params.cap_filter || 'ALL'}
            onChange={(e) => setField('cap_filter', e.target.value)}
            sx={{
              minWidth: { xs: 'calc(50% - 4px)', sm: 115 },
              flex: { xs: '1 1 calc(50% - 4px)', sm: '0 0 auto' },
              bgcolor: '#111A2E',
              color: '#F8FAFC',
              fontSize: '0.82rem',
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(148,163,184,0.22)' },
            }}
          >
            <MenuItem value="ALL">Cap: All</MenuItem>
            <MenuItem value="LARGE">Large Cap</MenuItem>
            <MenuItem value="MID">Mid Cap</MenuItem>
            <MenuItem value="SMALL">Small Cap</MenuItem>
            <MenuItem value="MICRO">Micro Cap</MenuItem>
          </Select>

          <TextField
            size="small"
            placeholder="Custom symbols (e.g. PARAS, IVALUE)"
            value={params.custom_symbols_text}
            onChange={(e) => setField('custom_symbols_text', e.target.value)}
            sx={{
              minWidth: { xs: '100%', sm: 210 },
              flex: { xs: '1 1 100%', sm: '0 0 auto' },
              bgcolor: '#111A2E',
              '& .MuiInputBase-input': { fontSize: '0.8rem', py: 0.78 },
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(148,163,184,0.22)' },
            }}
          />

          <Select
            size="small"
            value={selectedPresetId}
            onChange={(e) => applyPresetById(e.target.value)}
            sx={{
              minWidth: { xs: '100%', sm: 215 },
              flex: { xs: '1 1 100%', sm: '0 0 auto' },
              bgcolor: '#111A2E',
              color: '#F8FAFC',
              fontSize: '0.82rem',
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(148,163,184,0.22)' },
            }}
          >
            <MenuItem value="custom">Template: Custom Parameters</MenuItem>
            {presets.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                {p.name}
              </MenuItem>
            ))}
          </Select>

          <Button
            variant="outlined"
            size="small"
            startIcon={<MenuBookOutlinedIcon />}
            onClick={() => setRulesOpen(true)}
            sx={{
              borderColor: 'rgba(56,189,248,0.35)',
              color: '#38BDF8',
              textTransform: 'none',
              fontWeight: 600,
              px: 1.5,
            }}
          >
            Scan Rules
          </Button>

          <Tooltip title="Refresh live market quotes from Yahoo Finance">
            <span>
              <IconButton
                size="small"
                disabled={loading}
                onClick={() => executeScan(true)}
                sx={{
                  border: '1px solid rgba(148,163,184,0.22)',
                  borderRadius: 1.5,
                  color: '#CBD5E1',
                  p: 0.85,
                }}
              >
                <RefreshIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>

          {/* SINGLE primary Run Scan action */}
          <Button
            variant="contained"
            color="primary"
            size="medium"
            startIcon={loading ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : <PlayArrowIcon />}
            disabled={loading}
            onClick={() => executeScan(false)}
            sx={{ fontWeight: 700, px: 2.6, textTransform: 'none', borderRadius: 1.8 }}
          >
            {loading ? 'Scanning...' : 'Run Scan'}
          </Button>
        </Box>
      </Paper>

      {/* Active Parameters Strip & Expand/Collapse Filter Matrix */}
      <Card
        elevation={0}
        sx={{
          bgcolor: '#111A2E',
          border: '1px solid rgba(148,163,184,0.14)',
          borderRadius: 2.5,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            px: 2,
            py: 1.2,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', flex: 1 }}>
            <Box
              onClick={() => setBuilderOpen((o) => !o)}
              sx={{ display: 'flex', alignItems: 'center', gap: 0.8, cursor: 'pointer', mr: 0.5 }}
            >
              <TuneIcon sx={{ fontSize: 18, color: '#10B981' }} />
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
                Parameters
              </Typography>
              <Chip
                size="small"
                label={activeChips.length}
                sx={{ height: 20, fontSize: '0.72rem', bgcolor: 'rgba(16,185,129,0.16)', color: '#34D399', fontWeight: 700 }}
              />
            </Box>

            {activeChips.map((chip) => (
              <Chip
                key={chip.key}
                size="small"
                label={chip.label}
                onDelete={() => {
                  if (chip.key.startsWith('SIG:')) {
                    toggleSignal(chip.key.replace('SIG:', ''));
                  } else {
                    setField(chip.key, false);
                  }
                }}
                sx={{
                  height: 24,
                  fontSize: '0.73rem',
                  bgcolor: 'rgba(30,41,59,0.85)',
                  color: '#E2E8F0',
                  border: '1px solid rgba(148,163,184,0.18)',
                }}
              />
            ))}

            {activeChips.length > 0 && (
              <Button
                size="small"
                onClick={clearAllFilters}
                sx={{ fontSize: '0.74rem', color: '#94A3B8', textTransform: 'none', minWidth: 0, px: 1 }}
              >
                Clear All
              </Button>
            )}
          </Box>

          <Button
            size="small"
            endIcon={builderOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            onClick={() => setBuilderOpen((o) => !o)}
            sx={{ color: '#CBD5E1', textTransform: 'none', fontWeight: 600 }}
          >
            {builderOpen ? 'Hide Filters' : 'Configure Filters'}
          </Button>
        </Box>

        <Collapse in={builderOpen}>
          <Divider sx={{ borderColor: 'rgba(148,163,184,0.12)' }} />
          <CardContent sx={{ p: 2.2 }}>
            <Grid container spacing={2}>
              {/* Card 1: Price & Liquidity */}
              <Grid item xs={12} md={6} lg={3}>
                <Box
                  sx={{
                    p: 1.5,
                    height: '100%',
                    borderRadius: 2,
                    bgcolor: 'rgba(15,23,42,0.55)',
                    border: '1px solid rgba(148,163,184,0.1)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                  }}
                >
                  <Typography variant="caption" sx={{ color: '#38BDF8', fontWeight: 700, letterSpacing: '0.04em' }}>
                    PRICE &amp; LIQUIDITY
                  </Typography>
                  <MetricFilterField
                    checked={params.use_min_price}
                    onCheck={(c) => setField('use_min_price', c)}
                    label="Min Close Price"
                    value={params.min_price}
                    onChange={(v) => setField('min_price', v)}
                    unit="₹"
                    tooltip="Minimum closing price floor to filter out sub-threshold micro stocks."
                  />
                  <MetricFilterField
                    checked={params.use_max_price}
                    onCheck={(c) => setField('use_max_price', c)}
                    label="Max Close Price"
                    value={params.max_price}
                    onChange={(v) => setField('max_price', v)}
                    unit="₹"
                    tooltip="Optional upper price limit."
                  />
                  <MetricFilterField
                    checked={params.use_avg_vol}
                    onCheck={(c) => setField('use_avg_vol', c)}
                    label="30D Avg Volume >="
                    value={params.min_avg_vol_30d}
                    onChange={(v) => setField('min_avg_vol_30d', v)}
                    step={50000}
                    tooltip="Minimum 30-day average daily share volume (e.g. 200,000)."
                  />
                  <MetricFilterField
                    checked={params.use_turnover}
                    onCheck={(c) => setField('use_turnover', c)}
                    label="30D Turnover >="
                    value={params.min_turnover_cr}
                    onChange={(v) => setField('min_turnover_cr', v)}
                    unit="Cr"
                    tooltip="Minimum 30-day average traded value in Crores (e.g. ₹7–10 Cr)."
                  />
                  <MetricFilterField
                    checked={params.use_rvol}
                    onCheck={(c) => setField('use_rvol', c)}
                    label="Relative Volume >="
                    value={params.min_rvol_30d}
                    onChange={(v) => setField('min_rvol_30d', v)}
                    step={0.5}
                    unit="x"
                    tooltip="Today's volume divided by 30-day average volume."
                  />
                </Box>
              </Grid>

              {/* Card 2: Momentum & Relative Strength */}
              <Grid item xs={12} md={6} lg={3}>
                <Box
                  sx={{
                    p: 1.5,
                    height: '100%',
                    borderRadius: 2,
                    bgcolor: 'rgba(15,23,42,0.55)',
                    border: '1px solid rgba(148,163,184,0.1)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                  }}
                >
                  <Typography variant="caption" sx={{ color: '#10B981', fontWeight: 700, letterSpacing: '0.04em' }}>
                    MOMENTUM &amp; PERFORMANCE
                  </Typography>
                  <MetricFilterField
                    checked={params.use_day_chg}
                    onCheck={(c) => setField('use_day_chg', c)}
                    label="Day Change >="
                    value={params.min_day_change_pct}
                    onChange={(v) => setField('min_day_change_pct', v)}
                    step={0.5}
                    unit="%"
                    tooltip="Minimum single-day percentage gain."
                  />
                  <MetricFilterField
                    checked={params.use_perf_1m}
                    onCheck={(c) => setField('use_perf_1m', c)}
                    label="1M Return >="
                    value={params.min_perf_1m_pct}
                    onChange={(v) => setField('min_perf_1m_pct', v)}
                    unit="%"
                    tooltip="1-month (~21 trading days) price return."
                  />
                  <MetricFilterField
                    checked={params.use_perf_3m}
                    onCheck={(c) => setField('use_perf_3m', c)}
                    label="3M Return >="
                    value={params.min_perf_3m_pct}
                    onChange={(v) => setField('min_perf_3m_pct', v)}
                    unit="%"
                    tooltip="3-month (~63 trading days) price return."
                  />
                  <MetricFilterField
                    checked={params.use_rally_4m}
                    onCheck={(c) => setField('use_rally_4m', c)}
                    label="4M Swing Rally >="
                    value={params.min_rally_4m_pct}
                    onChange={(v) => setField('min_rally_4m_pct', v)}
                    unit="%"
                    tooltip="Minimum rally from 4-month low to subsequent peak."
                  />
                  <MetricFilterField
                    checked={params.use_max_pullback}
                    onCheck={(c) => setField('use_max_pullback', c)}
                    label="Max Pullback <="
                    value={params.max_pullback_pct}
                    onChange={(v) => setField('max_pullback_pct', v)}
                    unit="%"
                    tooltip="Maximum drawdown allowed from 4-month high."
                  />
                  <MetricFilterField
                    checked={params.use_rs_score}
                    onCheck={(c) => setField('use_rs_score', c)}
                    label="RS Rank (1–99) >="
                    value={params.min_rs_score}
                    onChange={(v) => setField('min_rs_score', v)}
                    tooltip="Universe percentile Relative Strength rank (weighted 1M + 3M)."
                  />
                  <MetricFilterField
                    checked={params.use_dist_52w_high}
                    onCheck={(c) => setField('use_dist_52w_high', c)}
                    label="Within 52W High <="
                    value={params.max_dist_52w_high_pct}
                    onChange={(v) => setField('max_dist_52w_high_pct', v)}
                    unit="%"
                    tooltip="Max % distance below 52-week high (e.g. within 25%)."
                  />
                  <MetricFilterField
                    checked={params.use_pct_above_52w_low}
                    onCheck={(c) => setField('use_pct_above_52w_low', c)}
                    label="Up from 52W Low >="
                    value={params.min_pct_above_52w_low}
                    onChange={(v) => setField('min_pct_above_52w_low', v)}
                    unit="%"
                    tooltip="Minimum % gain off 52-week low (e.g. 50% to 100%+)."
                  />
                  <MetricFilterField
                    checked={params.use_months_since_52w_high}
                    onCheck={(c) => setField('use_months_since_52w_high', c)}
                    label="52W High Within <="
                    value={params.max_months_since_52w_high}
                    onChange={(v) => setField('max_months_since_52w_high', v)}
                    unit="M"
                    tooltip="Latest 52-week high occurred within the last N months (e.g. <= 6 months)."
                  />
                </Box>
              </Grid>

              {/* Card 3: Moving Averages & Volatility */}
              <Grid item xs={12} md={6} lg={3}>
                <Box
                  sx={{
                    p: 1.5,
                    height: '100%',
                    borderRadius: 2,
                    bgcolor: 'rgba(15,23,42,0.55)',
                    border: '1px solid rgba(148,163,184,0.1)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                  }}
                >
                  <Typography variant="caption" sx={{ color: '#A78BFA', fontWeight: 700, letterSpacing: '0.04em' }}>
                    TREND &amp; VOLATILITY STRUCTURE
                  </Typography>

                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0.7 }}>
                    {[
                      ['above_10_sma', '> 10 SMA'],
                      ['above_20_sma', '> 20 SMA'],
                      ['sma_20_rising', '20 SMA Rising'],
                      ['above_50_sma', '> 50 SMA'],
                      ['above_200_sma', '> 200 SMA'],
                      ['sma_50_above_200', '50 > 200 MA'],
                      ['sma_200_rising_3m', '200 MA Up 3M'],
                      ['above_21_ema', '> 21 EMA'],
                      ['above_50_ema', '> 50 EMA'],
                      ['above_200_ema', '> 200 EMA'],
                    ].map(([key, label]) => (
                      <FormControlLabel
                        key={key}
                        sx={{
                          m: 0,
                          px: 0.8,
                          py: 0.25,
                          borderRadius: 1.2,
                          border: params[key]
                            ? '1px solid rgba(16,185,129,0.4)'
                            : '1px solid rgba(148,163,184,0.1)',
                          bgcolor: params[key] ? 'rgba(16,185,129,0.06)' : 'rgba(8,14,30,0.45)',
                        }}
                        control={
                          <Switch
                            size="small"
                            checked={Boolean(params[key])}
                            onChange={(e) => setField(key, e.target.checked)}
                          />
                        }
                        label={
                          <Typography variant="caption" sx={{ color: params[key] ? '#F8FAFC' : '#94A3B8' }}>
                            {label}
                          </Typography>
                        }
                      />
                    ))}
                  </Box>

                  <FormControlLabel
                    sx={{
                      m: 0,
                      px: 1,
                      py: 0.35,
                      borderRadius: 1.5,
                      border: params.require_vcp_contraction
                        ? '1px solid rgba(16,185,129,0.4)'
                        : '1px solid rgba(148,163,184,0.1)',
                      bgcolor: params.require_vcp_contraction
                        ? 'rgba(16,185,129,0.06)'
                        : 'rgba(8,14,30,0.45)',
                    }}
                    control={
                      <Switch
                        size="small"
                        checked={Boolean(params.require_vcp_contraction)}
                        onChange={(e) => setField('require_vcp_contraction', e.target.checked)}
                      />
                    }
                    label={
                      <Typography variant="caption" sx={{ color: params.require_vcp_contraction ? '#F8FAFC' : '#94A3B8', fontWeight: 600 }}>
                        VCP Volatility Contraction
                      </Typography>
                    }
                  />

                  <MetricFilterField
                    checked={params.use_last_bar_range}
                    onCheck={(c) => setField('use_last_bar_range', c)}
                    label="Last Bar Range <="
                    value={params.max_last_bar_range_pct}
                    onChange={(v) => setField('max_last_bar_range_pct', v)}
                    step={0.5}
                    unit="%"
                    tooltip="Tightness filter: last daily candle range <= threshold."
                  />
                  <MetricFilterField
                    checked={params.use_purple_dots}
                    onCheck={(c) => setField('use_purple_dots', c)}
                    label="5%+ Vol Days (4M) >="
                    value={params.min_purple_dots_4m}
                    onChange={(v) => setField('min_purple_dots_4m', v)}
                    tooltip="Count of sessions in last 4M with >=5% price move on >=5L shares."
                  />
                </Box>
              </Grid>

              {/* Card 4: Pattern & Entry Triggers */}
              <Grid item xs={12} md={6} lg={3}>
                <Box
                  sx={{
                    p: 1.5,
                    height: '100%',
                    borderRadius: 2,
                    bgcolor: 'rgba(15,23,42,0.55)',
                    border: '1px solid rgba(148,163,184,0.1)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 0.9,
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" sx={{ color: '#F59E0B', fontWeight: 700, letterSpacing: '0.04em' }}>
                      ENTRY PATTERNS
                    </Typography>
                    <Select
                      size="small"
                      value={params.signal_mode}
                      onChange={(e) => setField('signal_mode', e.target.value)}
                      sx={{ fontSize: '0.72rem', height: 24, minWidth: 96 }}
                    >
                      <MenuItem value="ANY">Match ANY</MenuItem>
                      <MenuItem value="ALL">Match ALL</MenuItem>
                    </Select>
                  </Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.6 }}>
                    {PATTERN_TRIGGERS.map((sig) => {
                      const active = params.entry_signals.includes(sig.key);
                      return (
                        <Tooltip key={sig.key} title={sig.desc} placement="left" arrow>
                          <Box
                            onClick={() => toggleSignal(sig.key)}
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 0.6,
                              px: 0.9,
                              py: 0.4,
                              borderRadius: 1.3,
                              cursor: 'pointer',
                              border: active
                                ? '1px solid rgba(16,185,129,0.45)'
                                : '1px solid rgba(148,163,184,0.1)',
                              bgcolor: active ? 'rgba(16,185,129,0.08)' : 'rgba(8,14,30,0.45)',
                              '&:hover': { borderColor: 'rgba(56,189,248,0.4)' },
                            }}
                          >
                            <Checkbox
                              size="small"
                              checked={active}
                              sx={{ p: 0.25 }}
                              onClick={(e) => e.stopPropagation()}
                              onChange={() => toggleSignal(sig.key)}
                            />
                            <Typography
                              variant="caption"
                              sx={{ color: active ? '#34D399' : '#CBD5E1', fontWeight: active ? 600 : 400 }}
                            >
                              {sig.label}
                            </Typography>
                          </Box>
                        </Tooltip>
                      );
                    })}
                  </Box>
                </Box>
              </Grid>
            </Grid>
          </CardContent>
        </Collapse>
      </Card>

      {error && (
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Pre-Scan Empty Workspace (NO duplicate Scan button) */}
      {!hasScanned && !loading && (
        <Paper
          elevation={0}
          sx={{
            py: 5,
            px: 3,
            textAlign: 'center',
            bgcolor: 'rgba(14, 22, 41, 0.65)',
            border: '1px dashed rgba(148,163,184,0.22)',
            borderRadius: 2.5,
          }}
        >
          <FilterListIcon sx={{ fontSize: 36, color: '#38BDF8', mb: 1 }} />
          <Typography variant="h6" sx={{ fontWeight: 700, color: '#F8FAFC', mb: 0.5 }}>
            Configure Your Screener Criteria
          </Typography>
          <Typography variant="body2" sx={{ color: '#94A3B8', maxWidth: 560, mx: 'auto' }}>
            Select your filters above, pick a template, or open <strong>Scan Rules</strong> to review video playbooks — then click{' '}
            <strong>Run Scan</strong> in the top-right toolbar.
          </Typography>
        </Paper>
      )}

      {/* Market Environment Strip & MaterialReactTable */}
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
                py: 1.1,
                borderRadius: 2,
                bgcolor: 'rgba(14, 22, 41, 0.9)',
                border: '1px solid rgba(148,163,184,0.14)',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUpIcon sx={{ fontSize: 18, color: mkt.index_above_20_sma ? '#10B981' : '#F59E0B' }} />
                <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>
                  MARKET BREADTH ({mkt.index_name}):
                </Typography>
                <Chip
                  size="small"
                  label={
                    mkt.index_close
                      ? `${mkt.index_close} vs 20 SMA (${mkt.index_sma_20}) • ${mkt.index_above_20_sma ? 'RISK-ON' : 'CAUTION'
                      }`
                      : 'Breadth Active'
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
              <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(148,163,184,0.14)' }} />
              <Typography variant="caption" sx={{ color: '#CBD5E1' }}>
                &gt; 20 SMA: <strong style={{ color: '#38BDF8' }}>{mkt.pct_above_20_sma}%</strong>
              </Typography>
              <Typography variant="caption" sx={{ color: '#CBD5E1' }}>
                &gt; 200 EMA: <strong style={{ color: '#10B981' }}>{mkt.pct_above_200_ema}%</strong>
              </Typography>
              <Typography variant="caption" sx={{ color: '#94A3B8', ml: 'auto' }}>
                Data as of {mkt.as_of_date} • {scanData.from_cache ? `Cached (${scanData.cache_age_minutes}m ago)` : 'Live Sync'}
              </Typography>
            </Box>
          )}

          <MaterialReactTable
            columns={mrtColumns}
            data={filteredResults}
            enableColumnOrdering={false}
            enableStickyHeader
            initialState={{
              density: 'compact',
              pagination: { pageSize: 20, pageIndex: 0 },
              sorting: [{ id: 'rs_score', desc: true }],
            }}
            muiTablePaperProps={{
              elevation: 0,
              sx: {
                bgcolor: '#0C1222',
                border: '1px solid rgba(0, 194, 255, 0.2)',
                borderRadius: 2.5,
                overflow: 'hidden',
              },
            }}
            muiTopToolbarProps={{
              sx: { bgcolor: '#090E1C', borderBottom: '1px solid rgba(0, 194, 255, 0.14)' },
            }}
            muiBottomToolbarProps={{
              sx: { bgcolor: '#090E1C', borderTop: '1px solid rgba(0, 194, 255, 0.14)' },
            }}
            muiTableHeadCellProps={{
              sx: {
                bgcolor: '#0B132B',
                color: '#00C2FF',
                fontWeight: 700,
                fontSize: '0.78rem',
                borderBottom: '1px solid rgba(0, 194, 255, 0.2)',
              },
            }}
            muiTableBodyRowProps={{
              sx: {
                bgcolor: '#0C1222',
                '&:nth-of-type(even)': { bgcolor: '#10182C' },
                '&:hover td': { bgcolor: 'rgba(0, 229, 163, 0.06)' },
              },
            }}
            muiTableContainerProps={{ sx: { maxHeight: 580 } }}
            renderTopToolbarCustomActions={({ table }) => {
              const visibleRows = table.getSortedRowModel().rows.map((r) => r.original);
              return (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pl: 0.5, flexWrap: 'wrap' }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
                    Screener Results
                  </Typography>
                  <Select
                    size="small"
                    multiple
                    displayEmpty
                    value={resultSectorFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (Array.isArray(val) && val.includes('ALL')) {
                        setResultSectorFilter([]);
                      } else {
                        setResultSectorFilter(typeof val === 'string' ? val.split(',') : val);
                      }
                    }}
                    renderValue={(selected) =>
                      !selected || selected.length === 0
                        ? 'Sector: All'
                        : selected.length === 1
                        ? `Sector: ${selected[0]}`
                        : `Sector: ${selected.length} selected`
                    }
                    sx={{
                      minWidth: 135,
                      height: 28,
                      bgcolor: '#111A2E',
                      color: '#F8FAFC',
                      fontSize: '0.78rem',
                      '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(148,163,184,0.25)' },
                    }}
                  >
                    <MenuItem value="ALL">
                      <Checkbox size="small" checked={resultSectorFilter.length === 0} sx={{ p: 0.5, mr: 0.5 }} />
                      Sector: All
                    </MenuItem>
                    {distinctSectors.map((sec) => (
                      <MenuItem key={sec} value={sec}>
                        <Checkbox size="small" checked={resultSectorFilter.includes(sec)} sx={{ p: 0.5, mr: 0.5 }} />
                        {sec}
                      </MenuItem>
                    ))}
                  </Select>
                  <Select
                    size="small"
                    multiple
                    displayEmpty
                    value={resultCapFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (Array.isArray(val) && val.includes('ALL')) {
                        setResultCapFilter([]);
                      } else {
                        setResultCapFilter(typeof val === 'string' ? val.split(',') : val);
                      }
                    }}
                    renderValue={(selected) =>
                      !selected || selected.length === 0 ? 'Cap: All' : `Cap: ${selected.join(', ')}`
                    }
                    sx={{
                      minWidth: 120,
                      height: 28,
                      bgcolor: '#111A2E',
                      color: '#F8FAFC',
                      fontSize: '0.78rem',
                      '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(148,163,184,0.25)' },
                    }}
                  >
                    <MenuItem value="ALL">
                      <Checkbox size="small" checked={resultCapFilter.length === 0} sx={{ p: 0.5, mr: 0.5 }} />
                      Cap: All
                    </MenuItem>
                    {distinctCaps.map((cap) => (
                      <MenuItem key={cap} value={cap}>
                        <Checkbox size="small" checked={resultCapFilter.includes(cap)} sx={{ p: 0.5, mr: 0.5 }} />
                        {cap}
                      </MenuItem>
                    ))}
                  </Select>
                  <Chip
                    size="small"
                    label={`${visibleRows.length} shown / ${scanData.total_scanned} scanned`}
                    sx={{ bgcolor: 'rgba(0, 229, 163, 0.14)', color: '#00E5A3', fontWeight: 700 }}
                  />
                  {isStreaming && (
                    <Chip
                      size="small"
                      label="Streaming... (Click to Stop)"
                      onClick={stopActiveScan}
                      sx={{
                        bgcolor: 'rgba(56, 189, 248, 0.16)',
                        color: '#38BDF8',
                        border: '1px solid rgba(56, 189, 248, 0.45)',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    />
                  )}
                  <Tooltip title="Download styled Excel (.xlsx) matching current screen colors & filters">
                    <span>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<TableViewIcon sx={{ color: '#00E5A3' }} />}
                        endIcon={<DownloadIcon sx={{ fontSize: 15 }} />}
                        disabled={!visibleRows.length}
                        onClick={() => handleExportExcel(visibleRows)}
                        sx={{
                          borderColor: 'rgba(0, 229, 163, 0.45)',
                          bgcolor: 'rgba(0, 229, 163, 0.08)',
                          color: '#00E5A3',
                          fontWeight: 700,
                          textTransform: 'none',
                          '&:hover': {
                            borderColor: '#00E5A3',
                            bgcolor: 'rgba(0, 229, 163, 0.16)',
                          },
                        }}
                      >
                        Excel (.xlsx)
                      </Button>
                    </span>
                  </Tooltip>
                </Box>
              );
            }}
          />
        </>
      )}

      {/* Dedicated Scan Rules & Video Playbooks Modal */}
      <Dialog
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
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
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookOutlinedIcon sx={{ color: '#38BDF8' }} />
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
              Scan Rules &amp; Strategy Playbooks
            </Typography>
          </Box>
          <IconButton onClick={() => setRulesOpen(false)} sx={{ color: '#94A3B8' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <Tabs
          value={rulesTab}
          onChange={(_, v) => setRulesTab(v)}
          sx={{ px: 3, borderBottom: '1px solid rgba(148,163,184,0.14)' }}
        >
          <Tab label="Manas Arora (Swing Roadmap)" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab label="Himanshu Sharma (EP-74)" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab label="Quantitative Formulas" sx={{ textTransform: 'none', fontWeight: 600 }} />
        </Tabs>

        <DialogContent sx={{ pt: 2.5 }}>
          {rulesTab === 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Paper sx={{ p: 2, bgcolor: '#111A2E', border: '1px solid rgba(0, 229, 163, 0.3)', borderRadius: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#00E5A3' }}>
                    Manas Arora Scan Formula (Stage-2 Super-Performance)
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        applyPresetById('manas_super_performance', false);
                        setRulesOpen(false);
                      }}
                      sx={{ textTransform: 'none', fontWeight: 600 }}
                    >
                      Load Rules
                    </Button>
                    <Button
                      size="small"
                      variant="contained"
                      onClick={() => {
                        applyPresetById('manas_super_performance', true);
                        setRulesOpen(false);
                      }}
                      sx={{ textTransform: 'none', fontWeight: 700 }}
                    >
                      Load &amp; Scan
                    </Button>
                  </Box>
                </Box>
                <Typography variant="body2" sx={{ color: '#CBD5E1', lineHeight: 1.65 }}>
                  • Stocks within <strong>25% of their 52-Week High</strong><br />
                  • Eliminate stocks trading below <strong>₹30</strong><br />
                  • <strong>200 MA</strong> is rising for at least <strong>3 months</strong><br />
                  • <strong>50 MA</strong> is above <strong>200 MA</strong><br />
                  • Current Price is above <strong>200 MA</strong> and preferably above <strong>50 MA</strong> too<br />
                  • Current Price is at least <strong>50% to 100%+</strong> up from the <strong>52-Week Low</strong><br />
                  • Stock made a new <strong>52-Week High</strong> at least once every <strong>6 months</strong>
                </Typography>
              </Paper>

              <Paper sx={{ p: 2, bgcolor: '#111A2E', border: '1px solid rgba(148,163,184,0.14)', borderRadius: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#34D399' }}>
                    1. Primary Daily Volume Scan (90% Core Workflow)
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      applyPresetById('volume_surge');
                      setRulesOpen(false);
                    }}
                    sx={{ textTransform: 'none' }}
                  >
                    Load Rules
                  </Button>
                </Box>
                <Typography variant="body2" sx={{ color: '#CBD5E1' }}>
                  NSE Cash Stocks only • Price &gt;= ₹30 • Today Gain &gt;= 3% • 30D Avg Volume &gt;= 2,00,000 (2L) • Relative Volume (Today / 30D Avg) &gt;= 3x.
                </Typography>
              </Paper>

              <Paper sx={{ p: 2, bgcolor: '#111A2E', border: '1px solid rgba(148,163,184,0.14)', borderRadius: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#38BDF8' }}>
                    2. 4M Momentum + VCP Tight Consolidation
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      applyPresetById('vcp_tight_base');
                      setRulesOpen(false);
                    }}
                    sx={{ textTransform: 'none' }}
                  >
                    Load Rules
                  </Button>
                </Box>
                <Typography variant="body2" sx={{ color: '#CBD5E1' }}>
                  Up &gt;= 30% over last 4 months • Controlled pullback &lt;= 25% • Above rising 20 SMA • High-volume expansion days (&gt;=5% on &gt;=5L vol) • Volatility contraction with drying volume and tight final candle (&lt;= 4%).
                </Typography>
              </Paper>

              <Paper sx={{ p: 2, bgcolor: '#111A2E', border: '1px solid rgba(148,163,184,0.14)', borderRadius: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#FBBF24' }}>
                    3. Secondary Turnaround &amp; Reversal Scans
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        applyPresetById('one_month_breakout');
                        setRulesOpen(false);
                      }}
                      sx={{ textTransform: 'none' }}
                    >
                      1M High
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        applyPresetById('climax_mean_reversion');
                        setRulesOpen(false);
                      }}
                      sx={{ textTransform: 'none' }}
                    >
                      Climax Reversal
                    </Button>
                  </Box>
                </Box>
                <Typography variant="body2" sx={{ color: '#CBD5E1' }}>
                  • <strong>1M High / Early Turnaround:</strong> Fresh 21-day high or 1M Return &gt;= 10% to spot leaders early in weak markets.<br />
                  • <strong>Strong Start Entry:</strong> Gap-up + Open within 1% of session Low + Close above prior High.<br />
                  • <strong>Climax Reversal:</strong> 4+ consecutive red bars stretched &gt;= 15% below 20 SMA.<br />
                  • <strong>Risk &amp; Exit:</strong> Move SL to breakeven at +7–8%; trail with 20 SMA (tighten to 10 SMA above +35–40%); verify NIFTY MIDCAP 50 is above 20 SMA.
                </Typography>
              </Paper>
            </Box>
          )}

          {rulesTab === 1 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Paper sx={{ p: 2, bgcolor: '#111A2E', border: '1px solid rgba(148,163,184,0.14)', borderRadius: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#34D399' }}>
                    1. Institutional Liquidity &amp; High RS Trend Baseline
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      applyPresetById('high_rs_leaders');
                      setRulesOpen(false);
                    }}
                    sx={{ textTransform: 'none' }}
                  >
                    Load Rules
                  </Button>
                </Box>
                <Typography variant="body2" sx={{ color: '#CBD5E1' }}>
                  Price &gt;= ₹10 • 30D Average Daily Turnover &gt;= ₹7–10 Cr • Price above rising 21 EMA, 50 EMA, and 200 EMA • Relative Strength (RS) Rank &gt;= 80 (top quintile leaders).
                </Typography>
              </Paper>

              <Paper sx={{ p: 2, bgcolor: '#111A2E', border: '1px solid rgba(148,163,184,0.14)', borderRadius: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#38BDF8' }}>
                    2. Five Entry Setups (EP-74 Playbook)
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      applyPresetById('active_entry_setups');
                      setRulesOpen(false);
                    }}
                    sx={{ textTransform: 'none' }}
                  >
                    Load Rules
                  </Button>
                </Box>
                <Typography variant="body2" sx={{ color: '#CBD5E1', lineHeight: 1.7 }}>
                  1. <strong>Standard Breakout:</strong> Clears 60-day range high with strong relative volume.<br />
                  2. <strong>Pivot Breakout (Low Cheat):</strong> Tight inside consolidation box near 21/50 EMA breaking upward.<br />
                  3. <strong>EMA Pullback:</strong> Controlled low-volume pullback holding near rising 21 or 50 EMA.<br />
                  4. <strong>Shakeout (Bear Trap):</strong> Brief undercut below EMA support followed by strong close back above.<br />
                  5. <strong>Gap-Up Entry:</strong> High-momentum gap &gt;= 3% holding above gap candle low.<br />
                  • <strong>Position Sizing Rule:</strong> Portfolio Capital Allocation % = <code>100 / SL%</code> (at 1% risk per trade).
                </Typography>
              </Paper>
            </Box>
          )}

          {rulesTab === 2 && (
            <Paper sx={{ p: 2.2, bgcolor: '#111A2E', border: '1px solid rgba(148,163,184,0.14)', borderRadius: 2 }}>
              <Typography variant="body2" sx={{ color: '#CBD5E1', lineHeight: 1.8 }}>
                • <strong>Relative Volume (RVOL):</strong> Latest session volume divided by trailing 30-day average volume.<br />
                • <strong>RS Rank (1–99):</strong> Percentile rank across the scanned NSE universe using weighted 3-month (60%) + 1-month (40%) returns.<br />
                • <strong>4M Rally &amp; Pullback:</strong> Low-to-subsequent-peak % rally inside the last ~85 trading days, and current % distance below the 85-day high.<br />
                • <strong>VCP Tightness:</strong> Last 3-session average range contracting below 75% of prior 5-session range (or narrow inside bar on drying volume).<br />
                • <strong>Market Breadth Check:</strong> Compares <code>^NSEMDCP50</code> vs its 20 SMA and measures % of scanned equities holding above 20 SMA and 200 EMA.
              </Typography>
            </Paper>
          )}
        </DialogContent>
      </Dialog>

      {/* Quick Chart Modal */}
      <Dialog
        open={Boolean(chartSymbol)}
        onClose={() => setChartSymbol(null)}
        fullScreen
        PaperProps={{
          sx: {
            bgcolor: '#0F172A',
            borderRadius: 0,
          },
        }}
      >
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 0.75, py: 0.75, px: { xs: 1.25, sm: 2 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
              {chartSymbol} {selectedStockMeta?.company_name ? `(${selectedStockMeta.company_name})` : ''}
            </Typography>
            {selectedStockMeta && (() => {
              const capLabel = getRowCap(selectedStockMeta);
              const sectorCapText = [selectedStockMeta.sector, capLabel].filter(Boolean).join(' - ');
              return sectorCapText ? (
                <Chip
                  size="small"
                  label={sectorCapText}
                  sx={{
                    height: 20,
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    bgcolor: 'rgba(56, 189, 248, 0.14)',
                    color: '#38BDF8',
                    border: '1px solid rgba(56, 189, 248, 0.35)',
                  }}
                />
              ) : null;
            })()}
            {selectedStockMeta && (
              <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                Close ₹{selectedStockMeta.close} • RS {selectedStockMeta.rs_score}
              </Typography>
            )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
            {chartData.length > 0 && (() => {
              const avg30 = calcChartAvgVol30(chartData);
              const rvol10 = Math.round(avg30 * 0.1);
              return (
                <Typography variant="caption" sx={{ color: '#94A3B8', mr: 0.5 }}>
                  30D Avg = <strong style={{ color: '#00C2FF' }}>{formatVolume(avg30)}</strong>
                  {' • '}
                  RVOL (10%) = <strong style={{ color: '#00E5A3' }}>{formatVolume(rvol10)}</strong>
                </Typography>
              );
            })()}
            <Tooltip title={chartLightMode ? 'Switch to Midnight Chart' : 'Switch to Cream & Grey Chart'}>
              <IconButton
                size="small"
                onClick={toggleChartLightMode}
                sx={{
                  color: chartLightMode ? '#38BDF8' : '#FBBF24',
                  bgcolor: 'rgba(255, 255, 255, 0.10)',
                  border: '1px solid rgba(255, 255, 255, 0.28)',
                  '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.18)' },
                }}
              >
                {chartLightMode ? <DarkModeIcon fontSize="small" /> : <LightModeIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
            <Button
              size="small"
              variant="outlined"
              startIcon={<BookmarkAddIcon />}
              onClick={handleOpenWatchlistMenu}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                fontSize: '0.75rem',
                color: '#10B981',
                borderColor: 'rgba(16, 185, 129, 0.45)',
                bgcolor: 'rgba(16, 185, 129, 0.08)',
                '&:hover': { bgcolor: 'rgba(16, 185, 129, 0.16)', borderColor: '#10B981' },
              }}
            >
              Add to Watchlist
            </Button>
            <IconButton
              onClick={() => setChartSymbol(null)}
              sx={{ color: '#94A3B8' }}
              aria-label="Close chart"
            >
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent
          sx={{
            py: 0.5,
            px: { xs: 1, sm: 2 },
            overflowY: { xs: 'auto', md: 'hidden' },
            ...(chartLightMode
              ? {
                  bgcolor: '#FFFFFF',
                  color: '#111827',
                  '& .MuiTypography-root': { color: '#111827' },
                  '& .MuiPaper-root, & .MuiBox-root': {
                    transition: 'all 0.2s ease',
                  },
                  '& .MuiButton-root': {
                    color: '#111827',
                    borderColor: '#E2E8F0',
                    bgcolor: '#F8FAFC',
                    '&:hover': { bgcolor: '#F1F5F9', borderColor: '#CBD5E1' },
                  },
                  '& .MuiChip-root': {
                    fontWeight: 600,
                  },
                  '& .MuiChip-root[data-active="false"]': {
                    bgcolor: '#FFFFFF !important',
                    color: '#111827 !important',
                    borderColor: '#CBD5E1 !important',
                  },
                  '& .MuiChip-root[data-active="true"]': {
                    bgcolor: '#00B386 !important',
                    color: '#FFFFFF !important',
                    borderColor: '#00B386 !important',
                  },
                  '& .MuiToggleButtonGroup-root': {
                    bgcolor: '#F1F5F9',
                    borderColor: '#CBD5E1',
                  },
                  '& .MuiToggleButton-root': {
                    color: '#1E293B !important',
                    borderColor: '#CBD5E1 !important',
                    fontWeight: 600,
                    '&.Mui-selected': {
                      bgcolor: '#00B386 !important',
                      color: '#FFFFFF !important',
                    },
                  },
                  '& .MuiIconButton-root': { color: '#1E293B' },
                  '& .MuiIconButton-root.Mui-disabled': { color: '#94A3B8', bgcolor: 'transparent' },
                  '& [data-measure-banner="true"]': {
                    bgcolor: '#ECFDF5 !important',
                    borderColor: '#00B386 !important',
                    color: '#065F46 !important',
                  },
                  '& svg': {
                    backgroundColor: '#FFFFFF',
                    borderRadius: '8px',
                    boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)',
                  },
                  '& svg text': { fill: '#334155' },
                  '& svg line[stroke*="rgba(255"]': { stroke: '#E2E8F0' },
                  '& svg rect[fill="#00E5A3"], & svg rect[fill="#10B981"], & svg rect[fill="#34D399"]': {
                    fill: '#089981',
                    transformBox: 'fill-box',
                    transformOrigin: 'center',
                    transform: 'scaleX(1.35)',
                  },
                  '& svg line[stroke="#00E5A3"], & svg line[stroke="#10B981"], & svg line[stroke="#34D399"]': { stroke: '#089981' },
                  '& svg rect[fill="#FF4D6D"], & svg rect[fill="#F43F5E"], & svg rect[fill="#EF4444"]': {
                    fill: '#E04F33',
                    transformBox: 'fill-box',
                    transformOrigin: 'center',
                    transform: 'scaleX(1.35)',
                  },
                  '& svg line[stroke="#FF4D6D"], & svg line[stroke="#F43F5E"], & svg line[stroke="#EF4444"]': { stroke: '#E04F33' },
                }
              : {})
          }}
        >
          {/* Watchlist Category Popover */}
          <Popover
            open={Boolean(wlAnchor)}
            anchorEl={wlAnchor}
            onClose={() => {
              setWlAnchor(null);
              setWlAddingCat(false);
            }}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            PaperProps={{
              sx: {
                bgcolor: '#0B1222',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                borderRadius: 1.5,
                minWidth: 230,
                p: 0.5,
              },
            }}
          >
            {!wlAddingCat ? (
              <ListItemButton
                onClick={() => setWlAddingCat(true)}
                sx={{ borderRadius: 1, color: '#38BDF8', py: 0.75 }}
              >
                <AddIcon fontSize="small" sx={{ mr: 1 }} />
                <ListItemText primary="Add Category" primaryTypographyProps={{ fontSize: '0.82rem', fontWeight: 700 }} />
              </ListItemButton>
            ) : (
              <Box sx={{ p: 1, display: 'flex', gap: 0.5, alignItems: 'center' }}>
                <TextField
                  size="small"
                  autoFocus
                  placeholder="New category..."
                  value={wlNewCat}
                  onChange={(e) => setWlNewCat(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateWlCategory();
                    if (e.key === 'Escape') setWlAddingCat(false);
                  }}
                  sx={{ flex: 1, '& input': { py: 0.5, fontSize: '0.78rem', color: '#F8FAFC' } }}
                />
                <Button size="small" variant="contained" onClick={handleCreateWlCategory} sx={{ textTransform: 'none', minWidth: 52, py: 0.4 }}>
                  Save
                </Button>
              </Box>
            )}
            <Divider sx={{ borderColor: 'rgba(148,163,184,0.16)', my: 0.5 }} />
            <List dense disablePadding>
              {wlCategories.map((cat) => (
                <ListItemButton
                  key={cat.id}
                  onClick={() => handleAddToWatchlist(cat)}
                  sx={{ borderRadius: 1, '&:hover': { bgcolor: 'rgba(16,185,129,0.12)' } }}
                >
                  <ListItemText
                    primary={cat.name}
                    primaryTypographyProps={{ fontSize: '0.82rem', color: '#E2E8F0', fontWeight: 600 }}
                  />
                </ListItemButton>
              ))}
            </List>
          </Popover>

          <Snackbar
            open={Boolean(wlToast)}
            autoHideDuration={2600}
            onClose={() => setWlToast('')}
            message={wlToast}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          />
          {chartLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : chartError ? (
            <Alert severity="warning">{chartError}</Alert>
          ) : (
            <Box>
              <VolumeCandleChart
                data={chartData}
                priceHeight={
                  typeof window !== 'undefined'
                    ? isMobile
                      ? Math.max(230, window.innerHeight - 310)
                      : Math.max(320, window.innerHeight - 280)
                    : 440
                }
                volumeHeight={isMobile ? 80 : 95}
                interval={chartInterval}
                onIntervalChange={(tf) => fetchChartCandles(chartSymbol, tf)}
              />
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
