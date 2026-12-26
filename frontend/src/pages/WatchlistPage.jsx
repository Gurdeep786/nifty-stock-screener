import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import BookmarkIcon from '@mui/icons-material/Bookmark';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import RefreshIcon from '@mui/icons-material/Refresh';
import CloseIcon from '@mui/icons-material/Close';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import LightModeIcon from '@mui/icons-material/LightMode';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import { MaterialReactTable } from 'material-react-table';
import { customScanApi, watchlistApi } from '../api/client';
import { getStoredAuth } from '../api/authClient';
import { VolumeCandleChart, calcChartAvgVol30, formatVolume as formatVol } from '../components/VolumeCandleChart';

const formatVolume = (v) => {
  const n = Number(v || 0);
  if (n >= 1e7) return `${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `${(n / 1e5).toFixed(2)} L`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)} K`;
  return String(Math.round(n));
};

export function WatchlistPage() {
  const [categories, setCategories] = useState([]);
  const [selectedCatId, setSelectedCatId] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Add Category inline state
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  // Quick Chart modal state
  const [chartSymbol, setChartSymbol] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartError, setChartError] = useState(null);
  const [selectedStockMeta, setSelectedStockMeta] = useState(null);
  const [chartInterval, setChartInterval] = useState('1d');
  const muiTheme = useTheme();
  const isMobile = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const [chartFullScreen, setChartFullScreen] = useState(false);
  const [chartLightMode, setChartLightMode] = useState(() => localStorage.getItem('nifty_chart_light') === 'true');
  const toggleChartLightMode = () => {
    setChartLightMode((prev) => {
      const next = !prev;
      localStorage.setItem('nifty_chart_light', String(next));
      return next;
    });
  };

  const loadCategories = async () => {
    try {
      const cats = await watchlistApi.getCategories();
      setCategories(cats || []);
      if (cats && cats.length > 0 && !selectedCatId) {
        setSelectedCatId(cats[0].id);
      }
    } catch (err) {
      setError('Failed to load watchlist categories');
    }
  };

  const loadItems = async (catId) => {
    if (!catId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await watchlistApi.getItems(catId);
      setItems(res || []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load watchlist stocks');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    if (selectedCatId) {
      loadItems(selectedCatId);
    }
  }, [selectedCatId]);

  const handleCreateCategory = async () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    try {
      const created = await watchlistApi.createCategory(trimmed);
      setCategories((prev) => (prev.some((c) => c.id === created.id) ? prev : [...prev, created]));
      setSelectedCatId(created.id);
      setNewCatName('');
      setAddingCat(false);
    } catch (err) {
      setError('Failed to create category');
    }
  };

  const handleRemoveItem = async (id) => {
    try {
      await watchlistApi.removeItem(id);
      setItems((prev) => prev.filter((item) => item.watchlist_id !== id));
    } catch {
      setError('Failed to remove stock');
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

  const isAdmin = getStoredAuth()?.user?.role === 'ADMIN';

  const columns = useMemo(
    () => [
      {
        id: 'sl_no',
        header: '#',
        size: 36,
        grow: false,
        enableSorting: false,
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
              sx={{ cursor: 'pointer', '&:hover .sym-title': { color: '#38BDF8', textDecoration: 'underline' } }}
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
        accessorKey: 'added_date',
        header: 'Added Date',
        size: 150,
        Cell: ({ row }) => (
          <Typography variant="caption" sx={{ color: '#E2E8F0', fontWeight: 600 }}>
            {row.original.added_date}{' '}
            <span style={{ color: '#38BDF8' }}>({row.original.days_since_added ?? 0}d)</span>
          </Typography>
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
              sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700, bgcolor: `${color}1A`, color, border: `1px solid ${color}4D` }}
            />
          );
        },
      },
      {
        accessorKey: 'day_change_pct',
        header: '1D %',
        size: 75,
        Cell: ({ cell }) => {
          const v = Number(cell.getValue() || 0);
          const up = v >= 0;
          return (
            <Chip
              size="small"
              label={`${up ? '+' : ''}${v.toFixed(2)}%`}
              sx={{
                height: 22,
                fontSize: '0.72rem',
                fontWeight: 700,
                bgcolor: up ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)',
                color: up ? '#34D399' : '#FB7185',
              }}
            />
          );
        },
      },
      {
        accessorKey: 'perf_1m_pct',
        header: '1M %',
        size: 72,
        Cell: ({ row }) => {
          const val = row.original.perf_1m_pct ?? row.original.ret_1m;
          return (
            <Typography variant="caption" sx={{ fontWeight: 700, color: (val || 0) >= 0 ? '#34D399' : '#FB7185' }}>
              {val != null ? `${val >= 0 ? '+' : ''}${val}%` : '—'}
            </Typography>
          );
        },
      },
      {
        accessorKey: 'perf_3m_pct',
        header: '3M %',
        size: 72,
        Cell: ({ row }) => {
          const val = row.original.perf_3m_pct ?? row.original.ret_3m;
          return (
            <Typography variant="caption" sx={{ fontWeight: 700, color: '#38BDF8' }}>
              {val != null ? `${val >= 0 ? '+' : ''}${val}%` : '—'}
            </Typography>
          );
        },
      },
      {
        accessorKey: 'rally_4m_pct',
        header: '4M Rally / PB',
        size: 98,
        Cell: ({ row }) => (
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 700, color: '#38BDF8' }}>
              {row.original.rally_4m_pct != null ? `+${row.original.rally_4m_pct}%` : '—'}
            </Typography>
            <Typography variant="caption" sx={{ color: '#94A3B8' }}>
              PB {row.original.pullback_from_high_pct ?? '—'}%
            </Typography>
          </Box>
        ),
      },
      {
        accessorKey: 'rvol',
        header: 'Volume / RVOL',
        size: 115,
        Cell: ({ row }) => (
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
              {row.original.rvol != null ? `${Number(row.original.rvol).toFixed(2)}x` : '—'}
            </Typography>
            <Typography variant="caption" sx={{ color: '#94A3B8' }}>
              {formatVolume(row.original.volume)} / {formatVolume(row.original.avg_vol_30d)}
            </Typography>
          </Box>
        ),
      },
      {
        accessorKey: 'added_by_username',
        header: 'Added By',
        size: 110,
        Cell: ({ cell }) => (
          <Chip size="small" label={cell.getValue() || '—'} variant="outlined" color="primary" sx={{ height: 22, fontSize: '0.72rem' }} />
        ),
      },
      {
        id: 'actions',
        header: '',
        size: 48,
        enableSorting: false,
        Cell: ({ row }) => (
          <Tooltip title="Remove from Watchlist">
            <IconButton size="small" onClick={() => handleRemoveItem(row.original.watchlist_id)} sx={{ color: '#FB7185' }}>
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ),
      },
    ],
    []
  );

  const memoizedRows = useMemo(() => items || [], [items]);

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2, md: 3 }, maxWidth: 1680, mx: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Paper sx={{ p: 2, borderRadius: 2, bgcolor: '#0B1222', border: '1px solid rgba(148,163,184,0.16)' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BookmarkIcon sx={{ color: '#10B981' }} />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#F8FAFC', lineHeight: 1.2 }}>
                Watchlist
              </Typography>
              <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                Live-updated stocks grouped by your custom categories
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={() => loadItems(selectedCatId)}
              disabled={loading || !selectedCatId}
              sx={{ color: '#38BDF8', borderColor: 'rgba(56,189,248,0.35)', textTransform: 'none' }}
            >
              Refresh Live Data
            </Button>
          </Box>
        </Box>

        {/* Category Selector + Inline Add Category */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          {categories.map((cat) => {
            const active = cat.id === selectedCatId;
            return (
              <Chip
                key={cat.id}
                clickable
                label={cat.name}
                onClick={() => setSelectedCatId(cat.id)}
                sx={{
                  fontWeight: 700,
                  bgcolor: active ? 'rgba(16, 185, 129, 0.2)' : 'rgba(15, 23, 42, 0.75)',
                  color: active ? '#10B981' : '#CBD5E1',
                  border: active ? '1px solid rgba(16, 185, 129, 0.6)' : '1px solid rgba(148,163,184,0.2)',
                }}
              />
            );
          })}

          {!addingCat ? (
            <Chip
              clickable
              icon={<AddIcon sx={{ fontSize: '16px !important' }} />}
              label="Add Category"
              onClick={() => setAddingCat(true)}
              sx={{
                fontWeight: 700,
                bgcolor: 'rgba(56, 189, 248, 0.12)',
                color: '#38BDF8',
                border: '1px dashed rgba(56, 189, 248, 0.45)',
              }}
            />
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <TextField
                size="small"
                autoFocus
                placeholder="Category name..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateCategory();
                  if (e.key === 'Escape') setAddingCat(false);
                }}
                sx={{ width: 170, '& input': { py: 0.5, fontSize: '0.8rem', color: '#F8FAFC' } }}
              />
              <Button size="small" variant="contained" onClick={handleCreateCategory} sx={{ textTransform: 'none', py: 0.4 }}>
                Save
              </Button>
              <Button size="small" onClick={() => setAddingCat(false)} sx={{ textTransform: 'none', color: '#94A3B8', minWidth: 0 }}>
                Cancel
              </Button>
            </Box>
          )}
        </Box>
      </Paper>

      {error && <Alert severity="error">{error}</Alert>}

      <Paper sx={{ borderRadius: 2, overflow: 'hidden', bgcolor: '#0B1222', border: '1px solid rgba(148,163,184,0.16)' }}>
        <MaterialReactTable
          columns={columns}
          data={memoizedRows}
          state={{ isLoading: loading }}
          enableDensityToggle={false}
          initialState={{ density: 'compact', pagination: { pageSize: 25, pageIndex: 0 } }}
          muiTablePaperProps={{ elevation: 0, sx: { bgcolor: 'transparent' } }}
          muiTableHeadCellProps={{ sx: { bgcolor: '#0F172A', color: '#38BDF8', fontWeight: 700, fontSize: '0.75rem' } }}
          muiTableBodyCellProps={{ sx: { bgcolor: '#0B1222', color: '#E2E8F0', borderBottom: '1px solid rgba(148,163,184,0.08)' } }}
        />
      </Paper>

      {/* Quick Chart Modal */}
      <Dialog
        open={Boolean(chartSymbol)}
        onClose={() => setChartSymbol(null)}
        fullScreen
        PaperProps={{
          sx: {
            bgcolor: '#0A101D',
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
              const turn = Number(selectedStockMeta.turnover_cr || 0);
              const capLabel = turn >= 200 ? 'Large' : turn >= 40 ? 'Mid' : 'Small';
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
                Close ₹{selectedStockMeta.close ?? '—'} • Added {selectedStockMeta.added_date} ({selectedStockMeta.days_since_added}d)
              </Typography>
            )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
            {chartData.length > 0 && (() => {
              const avg30 = calcChartAvgVol30(chartData);
              const rvol10 = Math.round(avg30 * 0.1);
              return (
                <Typography variant="caption" sx={{ color: '#94A3B8', mr: 0.5 }}>
                  30D Avg = <strong style={{ color: '#00C2FF' }}>{formatVol(avg30)}</strong>
                  {' • '}
                  RVOL (10%) = <strong style={{ color: '#00E5A3' }}>{formatVol(rvol10)}</strong>
                </Typography>
              );
            })()}
            <Tooltip title={chartLightMode ? 'Switch to Midnight Chart' : 'Switch to Groww Light Chart'}>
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
                  '& .MuiButton-root': {
                    color: '#111827',
                    borderColor: '#E2E8F0',
                    bgcolor: '#F8FAFC',
                    '&:hover': { bgcolor: '#F1F5F9', borderColor: '#CBD5E1' },
                  },
                  '& .MuiChip-root': { fontWeight: 600 },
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
                  '& .MuiToggleButtonGroup-root': { bgcolor: '#F1F5F9', borderColor: '#CBD5E1' },
                  '& .MuiToggleButton-root': {
                    color: '#1E293B !important',
                    borderColor: '#CBD5E1 !important',
                    fontWeight: 600,
                    '&.Mui-selected': { bgcolor: '#00B386 !important', color: '#FFFFFF !important' },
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
          {chartLoading ? (
            <Box sx={{ py: 8, textAlign: 'center' }}>
              <CircularProgress size={30} sx={{ color: '#38BDF8' }} />
            </Box>
          ) : chartError ? (
            <Alert severity="error">{chartError}</Alert>
          ) : (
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
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
