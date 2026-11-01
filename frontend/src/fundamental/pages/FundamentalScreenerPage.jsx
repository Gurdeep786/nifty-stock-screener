import React, { useState, useEffect } from 'react';
import {
  Box, Paper, Typography, TextField, Select, MenuItem, FormControl,
  InputLabel, Grid, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TablePagination, Chip, Tooltip, CircularProgress,
  IconButton, InputAdornment, Button, Stack
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import { fundamentalApi } from '../api/fundamentalClient';
import { FundamentalScoreBadge } from '../components/FundamentalScoreBadge';

export const FundamentalScreenerPage = ({ onSelectStock }) => {
  const [stocks, setStocks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filters state
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [minScore, setMinScore] = useState('');
  const [minRoe, setMinRoe] = useState('');
  const [maxDe, setMaxDe] = useState('');
  const [minGrowth, setMinGrowth] = useState('');

  // Pagination & Sorting state
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [sortBy, setSortBy] = useState('fundamental_score');
  const [sortDir, setSortDir] = useState('desc');

  const fetchStocks = async () => {
    setLoading(true);
    try {
      const res = await fundamentalApi.getStocks({
        search,
        category: category || undefined,
        min_score: minScore || undefined,
        min_roe: minRoe || undefined,
        max_debt_to_equity: maxDe || undefined,
        min_growth: minGrowth || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        page: page + 1,
        page_size: rowsPerPage,
      });
      setStocks(res.stocks || []);
      setTotal(res.total || 0);
    } catch (e) {
      console.error('Failed to load fundamental screener stocks:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStocks();
  }, [category, minScore, minRoe, maxDe, minGrowth, sortBy, sortDir, page, rowsPerPage]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(0);
    fetchStocks();
  };

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortDir('desc');
    }
  };

  const renderSortIndicator = (column) => {
    if (sortBy !== column) return null;
    return sortDir === 'desc' ? (
      <ArrowDownwardIcon sx={{ fontSize: 14, ml: 0.5, verticalAlign: 'middle' }} />
    ) : (
      <ArrowUpwardIcon sx={{ fontSize: 14, ml: 0.5, verticalAlign: 'middle' }} />
    );
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1400, mx: 'auto' }}>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" fontWeight={800}>
          Fundamental Stock Screener
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Filter and rank NIFTY 500 & Indian equities by business quality, growth, margins, debt, and valuation
        </Typography>
      </Box>

      {/* Filter Toolbar */}
      <Paper sx={{ p: 2.5, mb: 3, bgcolor: 'background.paper', borderRadius: 2 }}>
        <Grid container spacing={2} alignItems="center">
          {/* Search Box */}
          <Grid item xs={12} sm={6} md={3}>
            <form onSubmit={handleSearchSubmit}>
              <TextField
                fullWidth
                size="small"
                placeholder="Search Symbol or Company..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                }}
              />
            </form>
          </Grid>

          {/* Category Filter */}
          <Grid item xs={6} sm={3} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Quality Tier</InputLabel>
              <Select
                value={category}
                label="Quality Tier"
                onChange={(e) => { setCategory(e.target.value); setPage(0); }}
              >
                <MenuItem value="">All Quality Tiers</MenuItem>
                <MenuItem value="STRONG">STRONG (≥ 75)</MenuItem>
                <MenuItem value="GOOD">GOOD (60–74.9)</MenuItem>
                <MenuItem value="NEUTRAL">NEUTRAL (45–59.9)</MenuItem>
                <MenuItem value="WEAK">WEAK (30–44.9)</MenuItem>
                <MenuItem value="VERY_WEAK">VERY WEAK (&lt; 30)</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          {/* Min Score */}
          <Grid item xs={6} sm={3} md={1.75}>
            <TextField
              fullWidth
              size="small"
              type="number"
              label="Min Score"
              placeholder="e.g. 60"
              value={minScore}
              onChange={(e) => { setMinScore(e.target.value); setPage(0); }}
            />
          </Grid>

          {/* Min ROE */}
          <Grid item xs={6} sm={3} md={1.75}>
            <TextField
              fullWidth
              size="small"
              type="number"
              label="Min ROE (%)"
              placeholder="e.g. 15"
              value={minRoe}
              onChange={(e) => { setMinRoe(e.target.value); setPage(0); }}
            />
          </Grid>

          {/* Max Debt/Equity */}
          <Grid item xs={6} sm={3} md={1.75}>
            <TextField
              fullWidth
              size="small"
              type="number"
              label="Max D/E (x)"
              placeholder="e.g. 1.0"
              value={maxDe}
              onChange={(e) => { setMaxDe(e.target.value); setPage(0); }}
            />
          </Grid>

          {/* Reset Filters */}
          <Grid item xs={12} sm={3} md={1.75}>
            <Button
              fullWidth
              variant="outlined"
              color="secondary"
              onClick={() => {
                setSearch('');
                setCategory('');
                setMinScore('');
                setMinRoe('');
                setMaxDe('');
                setMinGrowth('');
                setPage(0);
              }}
            >
              Clear Filters
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {/* Main Table */}
      <Paper sx={{ bgcolor: 'background.paper', borderRadius: 2, overflow: 'hidden' }}>
        {loading ? (
          <Box sx={{ p: 6, display: 'flex', justifyContent: 'center' }}>
            <CircularProgress />
          </Box>
        ) : stocks.length === 0 ? (
          <Box sx={{ p: 6, textAlign: 'center' }}>
            <Typography variant="body1" color="text.secondary">
              No stocks matched the specified fundamental criteria. Try broadening your filter parameters.
            </Typography>
          </Box>
        ) : (
          <>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                    <TableCell sx={{ fontWeight: 700 }}>Company</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Sector / Industry</TableCell>
                    <TableCell
                      align="right"
                      onClick={() => handleSort('fundamental_score')}
                      sx={{ fontWeight: 700, cursor: 'pointer' }}
                    >
                      Fundamental Score {renderSortIndicator('fundamental_score')}
                    </TableCell>
                    <TableCell
                      align="right"
                      onClick={() => handleSort('market_cap_crore')}
                      sx={{ fontWeight: 700, cursor: 'pointer' }}
                    >
                      Mkt Cap (₹ Cr) {renderSortIndicator('market_cap_crore')}
                    </TableCell>
                    <TableCell
                      align="right"
                      onClick={() => handleSort('pe_ratio')}
                      sx={{ fontWeight: 700, cursor: 'pointer' }}
                    >
                      P/E {renderSortIndicator('pe_ratio')}
                    </TableCell>
                    <TableCell
                      align="right"
                      onClick={() => handleSort('roe')}
                      sx={{ fontWeight: 700, cursor: 'pointer' }}
                    >
                      ROE (%) {renderSortIndicator('roe')}
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>D/E</TableCell>
                    <TableCell
                      align="right"
                      onClick={() => handleSort('revenue_growth_yoy')}
                      sx={{ fontWeight: 700, cursor: 'pointer' }}
                    >
                      YoY Growth {renderSortIndicator('revenue_growth_yoy')}
                    </TableCell>
                    <TableCell align="center" sx={{ fontWeight: 700 }}>Audit Risk</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {stocks.map((s) => (
                    <TableRow
                      key={s.symbol}
                      hover
                      onClick={() => onSelectStock && onSelectStock(s.symbol)}
                      sx={{ cursor: 'pointer' }}
                    >
                      <TableCell>
                        <Typography variant="body2" fontWeight={700} color="primary.main">
                          {s.symbol}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 160, display: 'block' }}>
                          {s.company_name}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Typography variant="body2" noWrap sx={{ maxWidth: 140 }}>
                          {s.sector || 'General'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 140, display: 'block' }}>
                          {s.industry || 'Diversified'}
                        </Typography>
                      </TableCell>

                      <TableCell align="right">
                        <FundamentalScoreBadge score={s.fundamental_score} category={s.category} size="small" />
                      </TableCell>

                      <TableCell align="right">
                        {s.market_cap_crore ? s.market_cap_crore.toLocaleString() : 'N/A'}
                      </TableCell>

                      <TableCell align="right">
                        {s.pe_ratio ? s.pe_ratio.toFixed(1) : 'N/A'}
                      </TableCell>

                      <TableCell align="right" sx={{ color: (s.roe || 0) >= 15 ? '#10b981' : 'inherit' }}>
                        {s.roe ? `${s.roe.toFixed(1)}%` : 'N/A'}
                      </TableCell>

                      <TableCell align="right" sx={{ color: (s.debt_to_equity || 0) > 1.8 ? '#ef4444' : 'inherit' }}>
                        {s.debt_to_equity !== null ? `${s.debt_to_equity.toFixed(2)}x` : 'N/A'}
                      </TableCell>

                      <TableCell align="right" sx={{ color: (s.revenue_growth_yoy || 0) > 0 ? '#10b981' : '#ef4444' }}>
                        {s.revenue_growth_yoy ? (s.revenue_growth_yoy > 0 ? `+${s.revenue_growth_yoy.toFixed(1)}%` : `${s.revenue_growth_yoy.toFixed(1)}%`) : 'N/A'}
                      </TableCell>

                      <TableCell align="center">
                        {s.has_critical_red_flags ? (
                          <Tooltip title="Critical balance sheet or earnings quality red flags detected">
                            <Chip
                              icon={<WarningAmberIcon sx={{ fontSize: 16 }} />}
                              label="Risk Alert"
                              size="small"
                              color="error"
                              sx={{ height: 24, fontSize: '0.75rem', fontWeight: 700 }}
                            />
                          </Tooltip>
                        ) : (
                          <Typography variant="caption" color="#10b981" fontWeight={600}>
                            Clean
                          </Typography>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <TablePagination
              component="div"
              count={total}
              page={page}
              onPageChange={(e, newPage) => setPage(newPage)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
              rowsPerPageOptions={[15, 25, 50, 100]}
            />
          </>
        )}
      </Paper>
    </Box>
  );
};

export default FundamentalScreenerPage;

