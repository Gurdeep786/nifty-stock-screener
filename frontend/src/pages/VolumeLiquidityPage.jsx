import React, { useState } from 'react';
import {
  Box, Grid, Paper, Typography, Chip, LinearProgress, Alert,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, InputAdornment, Button
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import OpacityIcon from '@mui/icons-material/Opacity';
import SpeedIcon from '@mui/icons-material/Speed';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import { discoveryApi } from '../api/client';

export const VolumeLiquidityPage = ({ candidates = [] }) => {
  const [selectedSymbol, setSelectedSymbol] = useState('RELIANCE');
  const [volumeData, setVolumeData] = useState(null);
  const [liquidityData, setLiquidityData] = useState(null);
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchSymbolDetails = async (sym) => {
    setLoading(true);
    try {
      const [vRes, lRes] = await Promise.all([
        discoveryApi.getVolume(sym).catch(() => null),
        discoveryApi.getLiquidity(sym).catch(() => null)
      ]);
      setVolumeData(vRes);
      setLiquidityData(lRes);
      setSelectedSymbol(sym);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchInput.trim()) {
      fetchSymbolDetails(searchInput.trim().toUpperCase());
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
            Volume & Liquidity Intelligence
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Adaptive historical relative volume (RVOL) baselines decoupled from raw share counts
          </Typography>
        </Box>

        <Box component="form" onSubmit={handleSearch} sx={{ display: 'flex', gap: 1 }}>
          <TextField
            size="small"
            placeholder="Inspect Symbol..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                </InputAdornment>
              ),
            }}
            sx={{ width: 220 }}
          />
          <Button variant="outlined" type="submit">Inspect</Button>
        </Box>
      </Box>

      {/* Metrics Row */}
      <Grid container spacing={2} sx={{ mb: 4 }}>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
              <SpeedIcon sx={{ color: '#06B6D4' }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>Adaptive RVOL</Typography>
            </Box>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>Relative Volume (20d Baseline)</Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#06B6D4', my: 0.5 }}>
              {volumeData?.rvol_20 ? `${volumeData.rvol_20.toFixed(2)}x` : '-'}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
              <Chip
                label={volumeData?.activity_classification ? volumeData.activity_classification.replace(/_/g, ' ') : 'NORMAL'}
                size="small"
                color="info"
              />
              <Chip
                label={`RVOL 5: ${volumeData?.rvol_5 ? volumeData.rvol_5.toFixed(2) : '-'}x`}
                size="small"
                variant="outlined"
              />
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
              <AccountBalanceWalletIcon sx={{ color: '#10B981' }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>Traded Turnover</Typography>
            </Box>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>20-Day Average Daily Turnover</Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#10B981', my: 0.5 }}>
              {liquidityData?.avg_turnover_20d_cr ? `₹${liquidityData.avg_turnover_20d_cr.toFixed(1)} Cr` : '-'}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
              <Chip
                label={`Tier: ${liquidityData?.liquidity_tier || 'MODERATE'}`}
                size="small"
                color="primary"
              />
              <Chip
                label={liquidityData?.meets_minimum_liquidity ? 'Meets Min Liquidity' : 'Below Threshold'}
                size="small"
                color={liquidityData?.meets_minimum_liquidity ? 'success' : 'error'}
                variant="outlined"
              />
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
              <OpacityIcon sx={{ color: '#F59E0B' }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>Volume Percentile</Typography>
            </Box>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>Rolling 60-Day Historical Percentile</Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#F59E0B', my: 0.5 }}>
              {volumeData?.volume_percentile_60 ? `${volumeData.volume_percentile_60.toFixed(0)}%` : '50%'}
            </Typography>
            <LinearProgress
              variant="determinate"
              value={volumeData?.volume_percentile_60 || 50}
              sx={{ height: 8, borderRadius: 4, mt: 1.5, bgcolor: 'rgba(255,255,255,0.08)' }}
            />
          </Paper>
        </Grid>
      </Grid>

      {/* Universe Liquidity Table */}
      <Paper sx={{ p: 2.5 }}>
        <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
          NIFTY 500 Relative Liquidity & Turnovers
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Symbol</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Close (₹)</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>RVOL (20d)</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Avg Turnover (Cr)</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Activity Level</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {candidates.slice(0, 15).map((row) => (
                <TableRow key={row.symbol} hover>
                  <TableCell sx={{ fontWeight: 700, color: '#38BDF8' }}>{row.symbol}</TableCell>
                  <TableCell align="right">₹{row.latest_close?.toFixed(2) || '-'}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: (row.rvol_20 || 0) >= 1.5 ? '#06B6D4' : 'inherit' }}>
                    {row.rvol_20 ? `${row.rvol_20.toFixed(2)}x` : '-'}
                  </TableCell>
                  <TableCell align="right">
                    {row.turnover_cr ? `₹${row.turnover_cr.toFixed(1)} Cr` : '-'}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={(row.rvol_20 || 0) >= 2.0 ? 'High Unusual' : ((row.rvol_20 || 0) >= 1.2 ? 'Above Normal' : 'Normal')}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    <Button size="small" variant="text" onClick={() => fetchSymbolDetails(row.symbol)}>
                      Inspect
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
};

