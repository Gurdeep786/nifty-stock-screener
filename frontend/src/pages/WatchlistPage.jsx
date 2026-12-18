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
} from '@mui/material';
import BookmarkIcon from '@mui/icons-material/Bookmark';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import RefreshIcon from '@mui/icons-material/Refresh';
import CloseIcon from '@mui/icons-material/Close';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import { MaterialReactTable } from 'material-react-table';
import { customScanApi, watchlistApi } from '../api/client';
import { VolumeCandleChart } from '../components/VolumeCandleChart';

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
  const [chartFullScreen, setChartFullScreen] = useState(false);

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
        accessorKey: 'close',
        header: 'Close / Turnover',
        size: 125,
        Cell: ({ row }) => (
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
              {row.original.close != null ? `₹${row.original.close}` : '—'}
            </Typography>
            <Typography variant="caption" sx={{ color: '#94A3B8' }}>
              {row.original.turnover_cr != null ? `${row.original.turnover_cr} Cr` : ''}
            </Typography>
          </Box>
        ),
      },
      {
        accessorKey: 'day_change_pct',
        header: '1D %',
        size: 85,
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
        accessorKey: 'rvol',
        header: 'Volume / RVOL',
        size: 130,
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
        accessorKey: 'ret_1m',
        header: '1M / 3M Return',
        size: 125,
        Cell: ({ row }) => (
          <Box>
            <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, color: (row.original.ret_1m || 0) >= 0 ? '#34D399' : '#FB7185' }}>
              1M: {row.original.ret_1m != null ? `${row.original.ret_1m >= 0 ? '+' : ''}${row.original.ret_1m}%` : '—'}
            </Typography>
            <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, color: '#38BDF8' }}>
              3M: {row.original.ret_3m != null ? `${row.original.ret_3m >= 0 ? '+' : ''}${row.original.ret_3m}%` : '—'}
            </Typography>
          </Box>
        ),
      },
      {
        accessorKey: 'rally_4m_pct',
        header: '4M Rally / PB',
        size: 115,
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

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
          data={items}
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
        onClose={() => {
          setChartSymbol(null);
          setChartFullScreen(false);
        }}
        maxWidth="lg"
        fullWidth
        fullScreen={chartFullScreen}
        PaperProps={{
          sx: {
            bgcolor: '#0A101D',
            border: '1px solid rgba(56,189,248,0.28)',
            borderRadius: chartFullScreen ? 0 : 2.5,
          },
        }}
      >
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
              {chartSymbol} — {chartInterval.toUpperCase()} Price &amp; Moving Averages
            </Typography>
            {selectedStockMeta && (
              <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                {selectedStockMeta.company_name} • Close ₹{selectedStockMeta.close ?? '—'} • Added {selectedStockMeta.added_date} ({selectedStockMeta.days_since_added}d)
              </Typography>
            )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <IconButton onClick={() => setChartFullScreen((fs) => !fs)} sx={{ color: '#38BDF8' }}>
              {chartFullScreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
            </IconButton>
            <IconButton
              onClick={() => {
                setChartSymbol(null);
                setChartFullScreen(false);
              }}
              sx={{ color: '#94A3B8' }}
            >
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          {chartLoading ? (
            <Box sx={{ py: 8, textAlign: 'center' }}>
              <CircularProgress size={30} sx={{ color: '#38BDF8' }} />
            </Box>
          ) : chartError ? (
            <Alert severity="error">{chartError}</Alert>
          ) : (
            <VolumeCandleChart
              data={chartData}
              priceHeight={chartFullScreen ? 520 : 380}
              volumeHeight={chartFullScreen ? 150 : 120}
              interval={chartInterval}
              onIntervalChange={(tf) => fetchChartCandles(chartSymbol, tf)}
            />
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
