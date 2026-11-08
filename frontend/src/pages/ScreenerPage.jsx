import React, { useState, useMemo } from 'react';
import {
  Box, Paper, Typography, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TablePagination, TextField, InputAdornment,
  Tabs, Tab, Button, Tooltip, IconButton, Chip
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { ScoreBadge } from '../components/ScoreBadge';
import { TrendPill } from '../components/TrendPill';
import { BreakoutPill } from '../components/BreakoutPill';

export const ScreenerPage = ({ candidates = [], onSelectStock }) => {
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState('ALL');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(15);
  const [sortField, setSortField] = useState('final_score');
  const [sortOrder, setSortOrder] = useState('desc');

  const filtered = useMemo(() => {
    return candidates.filter(item => {
      // Search filter
      const matchesSearch = item.symbol.toLowerCase().includes(search.toLowerCase());
      if (!matchesSearch) return false;

      // Category filter
      if (filterTab === 'ALL') return item.is_selected;
      if (filterTab === 'SWING') return item.is_selected && (item.strategy_type === 'SWING' || item.rank_category === 'SWING');
      if (filterTab === 'BULLISH') return item.rank_category === 'BULLISH_TREND';
      if (filterTab === 'BEARISH') return item.rank_category === 'BEARISH_TREND';
      if (filterTab === 'BREAKOUT') return item.rank_category === 'MOMENTUM_BREAKOUT' || (item.breakout_state && item.breakout_state.includes('BREAKOUT'));
      if (filterTab === 'VOLUME') return item.rank_category === 'VOLUME_EXPANSION' || (item.rvol_20 && item.rvol_20 >= 1.5);
      if (filterTab === 'REJECTED') return !item.is_selected;

      return true;
    }).sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      // fallback to snapshot if not at top-level
      if (valA === undefined && a.technical_snapshot) valA = a.technical_snapshot[sortField];
      if (valB === undefined && b.technical_snapshot) valB = b.technical_snapshot[sortField];

      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;

      if (typeof valA === 'string') {
        return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortOrder === 'asc' ? (valA - valB) : (valB - valA);
    });
  }, [candidates, search, filterTab, sortField, sortOrder]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
            Automated Stock Screener
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Adaptive multi-indicator rankings across NIFTY 500 constituents
          </Typography>
        </Box>

        <TextField
          size="small"
          placeholder="Search symbol (e.g. RELIANCE, TCS)..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: 'text.secondary', fontSize: 20 }} />
              </InputAdornment>
            ),
          }}
          sx={{ width: 280 }}
        />
      </Box>

      {/* Strategy Filters */}
      <Tabs
        value={filterTab}
        onChange={(e, val) => { setFilterTab(val); setPage(0); }}
        textColor="primary"
        indicatorColor="primary"
        sx={{ mb: 2, borderBottom: '1px solid rgba(255,255,255,0.08)' }}
      >
        <Tab value="ALL" label="All Qualified" />
        <Tab value="SWING" label="Swing Opportunities" />
        <Tab value="BULLISH" label="Bullish Trend" />
        <Tab value="BEARISH" label="Bearish Trend" />
        <Tab value="BREAKOUT" label="Breakout Setups" />
        <Tab value="VOLUME" label="Volume Surges" />
        <Tab value="REJECTED" label="Rejected / Ineligible" />
      </Tabs>

      {/* Table */}
      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead sx={{ backgroundColor: 'rgba(255,255,255,0.03)' }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 700, cursor: 'pointer' }} onClick={() => handleSort('rank_position')}>
                # {sortField === 'rank_position' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
              </TableCell>
              <TableCell sx={{ fontWeight: 700, cursor: 'pointer' }} onClick={() => handleSort('symbol')}>
                Symbol {sortField === 'symbol' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 700, cursor: 'pointer' }} onClick={() => handleSort('latest_close')}>
                Close (₹) {sortField === 'latest_close' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 700, cursor: 'pointer' }} onClick={() => handleSort('pct_change')}>
                Change % {sortField === 'pct_change' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 700, cursor: 'pointer' }} onClick={() => handleSort('rvol_20')}>
                RVOL (20d) {sortField === 'rvol_20' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>Turnover (Cr)</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>RSI (14)</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Trend</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Breakout</TableCell>
              <TableCell align="center" sx={{ fontWeight: 700, cursor: 'pointer' }} onClick={() => handleSort('final_score')}>
                Opportunity {sortField === 'final_score' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
              </TableCell>
              <TableCell align="center" sx={{ fontWeight: 700 }}>Risk</TableCell>
              <TableCell align="center" sx={{ fontWeight: 700 }}>Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((row) => {
              const snap = row.technical_snapshot || {};
              const close = row.latest_close ?? snap.close;
              const chg = row.pct_change ?? snap.pct_change;
              const rvol = row.rvol_20 ?? snap.rvol_20;
              const turnover = row.turnover_cr ?? snap.turnover_cr;
              const rsi = row.rsi_14 ?? snap.rsi_14;
              const trend = row.trend_state ?? snap.trend_state;
              const breakout = row.breakout_state ?? snap.breakout_state;

              return (
                <TableRow
                  key={row.symbol}
                  hover
                  sx={{
                    '&:last-child td, &:last-child th': { border: 0 },
                    cursor: 'pointer',
                    bgcolor: row.is_selected ? 'inherit' : 'rgba(239, 68, 68, 0.04)'
                  }}
                  onClick={() => onSelectStock(row.symbol)}
                >
                  <TableCell sx={{ color: 'text.secondary', fontWeight: 600 }}>
                    {row.rank_position || '-'}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700, color: '#38BDF8' }}>
                    {row.symbol}
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>
                    {close ? `₹${close.toFixed(2)}` : '-'}
                  </TableCell>
                  <TableCell align="right" sx={{ color: chg >= 0 ? '#10B981' : '#EF4444', fontWeight: 600 }}>
                    {chg !== undefined && chg !== null ? `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%` : '-'}
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: rvol >= 1.5 ? '#06B6D4' : 'text.primary' }}>
                    {rvol ? `${rvol.toFixed(2)}x` : '-'}
                  </TableCell>
                  <TableCell align="right">
                    {turnover ? `₹${turnover.toFixed(1)} Cr` : '-'}
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>
                    {rsi ? rsi.toFixed(1) : '-'}
                  </TableCell>
                  <TableCell>
                    <TrendPill trend={trend} />
                  </TableCell>
                  <TableCell>
                    <BreakoutPill status={breakout} />
                  </TableCell>
                  <TableCell align="center">
                    {row.is_selected ? (
                      <ScoreBadge score={row.final_score} type="opportunity" />
                    ) : (
                      <Tooltip title={row.rejection_reason || 'Ineligible'}>
                        <Chip label="REJECTED" size="small" color="error" variant="outlined" />
                      </Tooltip>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    <ScoreBadge score={row.risk_score} type="risk" />
                  </TableCell>
                  <TableCell align="center">
                    <IconButton size="small" color="primary" onClick={(e) => { e.stopPropagation(); onSelectStock(row.symbol); }}>
                      <OpenInNewIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              );
            })}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={12} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                  No stocks match the selected criteria or filter.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        rowsPerPageOptions={[10, 25, 50, 100, 250, 500]}
        component="div"
        count={filtered.length}
        rowsPerPage={rowsPerPage}
        page={page}
        onPageChange={(e, p) => setPage(p)}
        onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
        sx={{ color: 'text.secondary' }}
      />
    </Box>
  );
};

