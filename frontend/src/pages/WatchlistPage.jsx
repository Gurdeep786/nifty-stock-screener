import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  LinearProgress,
  Paper,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { MaterialReactTable } from 'material-react-table';
import BookmarkAddedIcon from '@mui/icons-material/BookmarkAdded';
import CloudSyncIcon from '@mui/icons-material/CloudSync';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DownloadIcon from '@mui/icons-material/Download';
import EditNoteIcon from '@mui/icons-material/EditNote';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import RefreshIcon from '@mui/icons-material/Refresh';
import SettingsIcon from '@mui/icons-material/Settings';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import TableViewIcon from '@mui/icons-material/TableView';
import { watchlistApi } from '../api/client';
import {
  copyWatchlistForGoogleSheets,
  exportWatchlistToExcel,
} from '../utils/excelExport';

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Watchlist")
    || SpreadsheetApp.getActiveSpreadsheet().insertSheet("Watchlist");
  var headers = ["Symbol", "Company", "Saved Price", "1D Chg %", "1M %", "3M %", "RS Score", "RVOL", "Turnover Cr", "VCP Score", "Signals", "Scan Source", "Notes", "Saved At"];
  if (data.mode === "replace" || sheet.getLastRow() === 0) {
    sheet.clearContents();
    sheet.appendRow(headers);
  }
  var existing = {};
  var vals = sheet.getDataRange().getValues();
  for (var i = 1; i < vals.length; i++) { existing[vals[i][0]] = i + 1; }
  (data.rows || []).forEach(function(r) {
    var row = [r.symbol, r.company_name, r.saved_price, r.day_change_pct, r.perf_1m_pct, r.perf_3m_pct, r.rs_score, r.rvol_30d, r.turnover_cr, r.vcp_score, r.entry_signals, r.scan_source, r.notes, r.saved_at];
    if (existing[r.symbol]) {
      sheet.getRange(existing[r.symbol], 1, 1, row.length).setValues([row]);
    } else {
      sheet.appendRow(row);
    }
  });
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}`;

export function WatchlistPage({ onSelectTechnicalStock, onNavigateToScan }) {
  const [items, setItems] = useState([]);
  const [sheetConfig, setSheetConfig] = useState({
    sheet_url: '',
    webhook_url: '',
    auto_sync_enabled: true,
  });
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState(null);

  // Notes editor modal
  const [editingItem, setEditingItem] = useState(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  // Google Sheet Setup modal
  const [configOpen, setConfigOpen] = useState(false);
  const [configDraft, setConfigDraft] = useState({
    sheet_url: '',
    webhook_url: '',
    auto_sync_enabled: true,
  });
  const [savingConfig, setSavingConfig] = useState(false);

  const loadWatchlist = async () => {
    setLoading(true);
    try {
      const res = await watchlistApi.getWatchlist();
      setItems(res.items || []);
      if (res.sheet_config) {
        setSheetConfig(res.sheet_config);
        setConfigDraft({
          sheet_url: res.sheet_config.sheet_url || '',
          webhook_url: res.sheet_config.webhook_url || '',
          auto_sync_enabled: res.sheet_config.auto_sync_enabled ?? true,
        });
      }
    } catch (err) {
      setNotice({
        severity: 'error',
        text: err?.response?.data?.detail || err?.message || 'Failed to load Watchlist.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWatchlist();
  }, []);

  const handleRemove = async (symbol) => {
    try {
      await watchlistApi.removeFromWatchlist(symbol);
      setItems((prev) => prev.filter((x) => x.symbol !== symbol));
      setNotice({ severity: 'info', text: `Removed ${symbol} from Watchlist.` });
    } catch (err) {
      setNotice({ severity: 'error', text: err?.message || 'Failed to remove stock.' });
    }
  };

  const handleSaveNotes = async () => {
    if (!editingItem) return;
    setSavingNotes(true);
    try {
      const updated = await watchlistApi.updateNotes(editingItem.symbol, notesDraft);
      setItems((prev) =>
        prev.map((x) => (x.symbol === editingItem.symbol ? updated : x))
      );
      setEditingItem(null);
      setNotice({ severity: 'success', text: `Updated notes for ${updated.symbol}.` });
    } catch (err) {
      setNotice({ severity: 'error', text: err?.message || 'Failed to save notes.' });
    } finally {
      setSavingNotes(false);
    }
  };

  const handleSyncGoogleSheet = async () => {
    if (!sheetConfig.webhook_url) {
      setConfigOpen(true);
      setNotice({
        severity: 'info',
        text: 'Add your Google Apps Script Webhook URL to enable 1-click live Google Sheet sync.',
      });
      return;
    }
    setSyncing(true);
    try {
      const res = await watchlistApi.syncGoogleSheet();
      setNotice({ severity: 'success', text: res.message || 'Synced to live Google Sheet!' });
      await loadWatchlist();
    } catch (err) {
      setNotice({
        severity: 'error',
        text: err?.response?.data?.detail || err?.message || 'Google Sheet sync failed.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleCopyForGoogleSheets = async () => {
    if (!items.length) return;
    await copyWatchlistForGoogleSheets(items);
    setNotice({
      severity: 'success',
      text: 'Copied Watchlist rows! Open sheets.new and press Ctrl+V to paste directly into a Google Sheet.',
    });
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    try {
      const updated = await watchlistApi.updateSheetConfig(configDraft);
      setSheetConfig(updated);
      setConfigOpen(false);
      setNotice({ severity: 'success', text: 'Google Sheet configuration saved.' });
    } catch (err) {
      setNotice({ severity: 'error', text: err?.message || 'Failed to save sheet settings.' });
    } finally {
      setSavingConfig(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        accessorKey: 'symbol',
        header: 'Stock',
        size: 165,
        Cell: ({ row }) => (
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 700, color: '#38BDF8' }}>
              {row.original.symbol}
            </Typography>
            <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', maxWidth: 155 }} noWrap>
              {row.original.company_name || '—'}
            </Typography>
          </Box>
        ),
      },
      {
        accessorKey: 'saved_price',
        header: 'Saved Price',
        size: 105,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => (
          <Typography variant="body2" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
            {row.original.saved_price != null ? `₹${Number(row.original.saved_price).toFixed(2)}` : '—'}
          </Typography>
        ),
      },
      {
        accessorKey: 'day_change_pct',
        header: '1D %',
        size: 85,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => {
          const val = row.original.day_change_pct;
          if (val == null) return '—';
          return (
            <Typography
              variant="body2"
              sx={{ fontWeight: 700, color: val >= 0 ? '#00E5A3' : '#EF4444' }}
            >
              {val >= 0 ? `+${Number(val).toFixed(2)}%` : `${Number(val).toFixed(2)}%`}
            </Typography>
          );
        },
      },
      {
        accessorKey: 'perf_1m_pct',
        header: '1M %',
        size: 85,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => {
          const val = row.original.perf_1m_pct;
          if (val == null) return '—';
          return (
            <Typography variant="body2" sx={{ color: val >= 0 ? '#34D399' : '#F87171', fontWeight: 600 }}>
              {val >= 0 ? `+${Number(val).toFixed(1)}%` : `${Number(val).toFixed(1)}%`}
            </Typography>
          );
        },
      },
      {
        accessorKey: 'rs_score',
        header: 'RS',
        size: 75,
        muiTableHeadCellProps: { align: 'center' },
        muiTableBodyCellProps: { align: 'center' },
        Cell: ({ row }) => (
          <Chip
            size="small"
            label={row.original.rs_score != null ? Number(row.original.rs_score).toFixed(0) : '—'}
            sx={{
              height: 22,
              fontWeight: 700,
              bgcolor: row.original.rs_score >= 80 ? 'rgba(0, 229, 163, 0.14)' : 'rgba(148,163,184,0.1)',
              color: row.original.rs_score >= 80 ? '#00E5A3' : '#CBD5E1',
            }}
          />
        ),
      },
      {
        accessorKey: 'rvol_30d',
        header: 'RVOL',
        size: 80,
        muiTableHeadCellProps: { align: 'right' },
        muiTableBodyCellProps: { align: 'right' },
        Cell: ({ row }) => (
          <Typography variant="body2" sx={{ color: '#CBD5E1', fontWeight: 600 }}>
            {row.original.rvol_30d != null ? `${Number(row.original.rvol_30d).toFixed(2)}x` : '—'}
          </Typography>
        ),
      },
      {
        accessorKey: 'entry_signals',
        header: 'Signals',
        size: 200,
        Cell: ({ row }) => {
          const sigs = row.original.entry_signals || [];
          if (!sigs.length) return <Typography variant="caption" color="text.secondary">—</Typography>;
          return (
            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
              {sigs.slice(0, 2).map((s) => (
                <Chip
                  key={s}
                  size="small"
                  label={s.replace(/_/g, ' ')}
                  sx={{
                    height: 20,
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    bgcolor: 'rgba(0, 194, 255, 0.14)',
                    color: '#38BDF8',
                  }}
                />
              ))}
            </Box>
          );
        },
      },
      {
        accessorKey: 'scan_source',
        header: 'Scan Source',
        size: 145,
        Cell: ({ row }) => (
          <Typography variant="caption" sx={{ color: '#94A3B8' }}>
            {row.original.scan_source || 'Custom Scan'}
          </Typography>
        ),
      },
      {
        accessorKey: 'notes',
        header: 'Notes',
        size: 180,
        Cell: ({ row }) => (
          <Box
            onClick={() => {
              setEditingItem(row.original);
              setNotesDraft(row.original.notes || '');
            }}
            sx={{
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              color: row.original.notes ? '#F8FAFC' : '#64748B',
              '&:hover': { color: '#00E5A3' },
            }}
          >
            <EditNoteIcon fontSize="small" />
            <Typography variant="caption" noWrap sx={{ maxWidth: 145 }}>
              {row.original.notes || 'Add note...'}
            </Typography>
          </Box>
        ),
      },
      {
        accessorKey: 'saved_at',
        header: 'Saved Date',
        size: 135,
        Cell: ({ row }) => (
          <Typography variant="caption" sx={{ color: '#94A3B8' }}>
            {row.original.saved_at ? new Date(row.original.saved_at).toLocaleString() : '—'}
          </Typography>
        ),
      },
    ],
    []
  );

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1480, mx: 'auto' }}>
      {/* Header Bar */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 2.5 }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BookmarkAddedIcon sx={{ color: '#00E5A3', fontSize: 28 }} />
            <Typography variant="h5" sx={{ fontWeight: 800, color: '#F8FAFC' }}>
              Saved Watchlist &amp; Google Sheet
            </Typography>
            <Chip
              size="small"
              label={`${items.length} Stock${items.length === 1 ? '' : 's'}`}
              sx={{ bgcolor: 'rgba(0, 229, 163, 0.14)', color: '#00E5A3', fontWeight: 700 }}
            />
          </Box>
          <Typography variant="body2" sx={{ color: '#94A3B8', mt: 0.4 }}>
            Stocks saved after scanning are stored here and can be exported or synced live to your Google Sheet.
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={loadWatchlist}
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            Refresh
          </Button>

          <Button
            size="small"
            variant="outlined"
            startIcon={<ContentCopyIcon />}
            disabled={!items.length}
            onClick={handleCopyForGoogleSheets}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              borderColor: 'rgba(56, 189, 248, 0.45)',
              color: '#38BDF8',
            }}
          >
            Copy for Google Sheets
          </Button>

          <Button
            size="small"
            variant="outlined"
            startIcon={<TableViewIcon sx={{ color: '#00E5A3' }} />}
            endIcon={<DownloadIcon sx={{ fontSize: 15 }} />}
            disabled={!items.length}
            onClick={() => exportWatchlistToExcel(items)}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              borderColor: 'rgba(0, 229, 163, 0.45)',
              color: '#00E5A3',
            }}
          >
            Excel / Sheet (.xlsx)
          </Button>

          <Button
            size="small"
            variant="contained"
            startIcon={syncing ? <CircularProgress size={14} sx={{ color: '#041218' }} /> : <CloudSyncIcon />}
            disabled={!items.length || syncing}
            onClick={handleSyncGoogleSheet}
            sx={{
              bgcolor: '#00E5A3',
              color: '#041218',
              fontWeight: 800,
              textTransform: 'none',
              '&:hover': { bgcolor: '#10F5B2' },
            }}
          >
            {syncing ? 'Syncing...' : 'Sync to Google Sheet'}
          </Button>

          {sheetConfig.sheet_url ? (
            <Button
              size="small"
              variant="outlined"
              endIcon={<OpenInNewIcon sx={{ fontSize: 15 }} />}
              href={sheetConfig.sheet_url}
              target="_blank"
              rel="noopener noreferrer"
              sx={{ textTransform: 'none', fontWeight: 700 }}
            >
              Open Google Sheet
            </Button>
          ) : (
            <Button
              size="small"
              variant="outlined"
              startIcon={<OpenInNewIcon sx={{ fontSize: 15 }} />}
              onClick={() => setConfigOpen(true)}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                borderColor: 'rgba(245, 158, 11, 0.5)',
                color: '#FBBF24',
              }}
            >
              Link Google Sheet
            </Button>
          )}

          <Tooltip title="Configure Live Google Sheet URL & Apps Script Webhook">
            <IconButton
              size="small"
              onClick={() => setConfigOpen(true)}
              sx={{ border: '1px solid rgba(148,163,184,0.25)', color: '#CBD5E1' }}
            >
              <SettingsIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {loading && <LinearProgress sx={{ mb: 2, borderRadius: 1 }} />}

      {notice && (
        <Alert severity={notice.severity} onClose={() => setNotice(null)} sx={{ mb: 2, borderRadius: 2 }}>
          {notice.text}
        </Alert>
      )}

      {!loading && items.length === 0 ? (
        <Paper
          elevation={0}
          sx={{
            p: 5,
            textAlign: 'center',
            bgcolor: 'rgba(14, 22, 41, 0.65)',
            border: '1px dashed rgba(148,163,184,0.25)',
            borderRadius: 2.5,
          }}
        >
          <BookmarkAddedIcon sx={{ fontSize: 40, color: '#00E5A3', mb: 1 }} />
          <Typography variant="h6" sx={{ fontWeight: 700, color: '#F8FAFC', mb: 0.5 }}>
            Your Watchlist Sheet Is Empty
          </Typography>
          <Typography variant="body2" sx={{ color: '#94A3B8', mb: 2.5 }}>
            Run a scan on the <strong>Scan</strong> page and click <strong>Save to Sheet</strong> to save stocks here.
          </Typography>
          {onNavigateToScan && (
            <Button variant="contained" onClick={onNavigateToScan} sx={{ fontWeight: 700, textTransform: 'none' }}>
              Go to Custom Swing Scan
            </Button>
          )}
        </Paper>
      ) : (
        <MaterialReactTable
          columns={columns}
          data={items}
          enableRowActions
          positionActionsColumn="last"
          enableStickyHeader
          initialState={{
            density: 'compact',
            pagination: { pageSize: 25, pageIndex: 0 },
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
          renderRowActions={({ row }) => (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              {onSelectTechnicalStock && (
                <Tooltip title="View Stock Technical Detail">
                  <IconButton
                    size="small"
                    onClick={() => onSelectTechnicalStock(row.original.symbol)}
                    sx={{ color: '#38BDF8', bgcolor: 'rgba(56,189,248,0.1)' }}
                  >
                    <ShowChartIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              <Tooltip title="Remove from Watchlist">
                <IconButton
                  size="small"
                  onClick={() => handleRemove(row.original.symbol)}
                  sx={{ color: '#EF4444', bgcolor: 'rgba(239,68,68,0.1)' }}
                >
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          )}
        />
      )}

      {/* Edit Notes Dialog */}
      <Dialog open={Boolean(editingItem)} onClose={() => setEditingItem(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Notes for {editingItem?.symbol}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            multiline
            rows={4}
            margin="dense"
            placeholder="Entry trigger, stop-loss level, target, or thesis..."
            value={notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditingItem(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveNotes} disabled={savingNotes}>
            {savingNotes ? 'Saving...' : 'Save Notes'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Google Sheet Setup Dialog */}
      <Dialog open={configOpen} onClose={() => setConfigOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <span>Live Google Sheet Sync Setup</span>
          <Button
            size="small"
            variant="outlined"
            endIcon={<OpenInNewIcon fontSize="small" />}
            href="https://sheets.new"
            target="_blank"
            rel="noopener noreferrer"
            sx={{ textTransform: 'none', fontWeight: 700 }}
          >
            Create New Google Sheet
          </Button>
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Connect any Google Sheet in 30 seconds: open your Google Sheet → <strong>Extensions → Apps Script</strong>,
            paste the script below, click <strong>Deploy → New deployment → Web app</strong> (Anyone can access),
            and paste the Web App URL here.
          </Typography>

          <TextField
            fullWidth
            label="Google Sheet URL (for Open Google Sheet button)"
            placeholder="https://docs.google.com/spreadsheets/d/..."
            value={configDraft.sheet_url}
            onChange={(e) => setConfigDraft((p) => ({ ...p, sheet_url: e.target.value }))}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            label="Apps Script Web App URL (for live auto-sync on Save)"
            placeholder="https://script.google.com/macros/s/.../exec"
            value={configDraft.webhook_url}
            onChange={(e) => setConfigDraft((p) => ({ ...p, webhook_url: e.target.value }))}
            sx={{ mb: 1.5 }}
          />

          <FormControlLabel
            control={
              <Switch
                checked={configDraft.auto_sync_enabled}
                onChange={(e) =>
                  setConfigDraft((p) => ({ ...p, auto_sync_enabled: e.target.checked }))
                }
              />
            }
            label="Automatically sync to Google Sheet whenever I save scanned stocks"
            sx={{ mb: 2 }}
          />

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
            <Typography variant="caption" fontWeight={700} color="text.secondary">
              Google Apps Script Code (Paste into Extensions → Apps Script)
            </Typography>
            <Button
              size="small"
              startIcon={<ContentCopyIcon fontSize="small" />}
              onClick={async () => {
                await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
                setNotice({ severity: 'success', text: 'Copied Apps Script code to clipboard.' });
              }}
            >
              Copy Script
            </Button>
          </Box>
          <TextField
            fullWidth
            multiline
            rows={6}
            value={APPS_SCRIPT_SNIPPET}
            InputProps={{ readOnly: true, sx: { fontFamily: 'monospace', fontSize: '0.75rem' } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfigOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveConfig} disabled={savingConfig}>
            {savingConfig ? 'Saving...' : 'Save Configuration'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default WatchlistPage;
