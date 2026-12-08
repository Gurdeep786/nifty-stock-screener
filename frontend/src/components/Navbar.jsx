import React, { useState } from 'react';
import {
  AppBar, Toolbar, Typography, Box, Button, Menu, MenuItem,
  CircularProgress, TextField, InputAdornment, ListItemIcon, ListItemText,
  Chip
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import SyncIcon from '@mui/icons-material/Sync';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import SearchIcon from '@mui/icons-material/Search';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import FilterListIcon from '@mui/icons-material/FilterList';
import DashboardIcon from '@mui/icons-material/Dashboard';
import BarChartIcon from '@mui/icons-material/BarChart';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import NewspaperIcon from '@mui/icons-material/Newspaper';
import PieChartIcon from '@mui/icons-material/PieChart';
import HubIcon from '@mui/icons-material/Hub';
import SettingsIcon from '@mui/icons-material/Settings';
import AssessmentIcon from '@mui/icons-material/Assessment';
import GridViewIcon from '@mui/icons-material/GridView';

export const Navbar = ({
  currentTab,
  onTabChange,
  onScan,
  onSync,
  isScanning,
  isSyncing,
  onGlobalSearch
}) => {
  const [searchInput, setSearchInput] = useState('');

  // Dropdown menu anchors
  const [techAnchor, setTechAnchor] = useState(null);
  const [fundAnchor, setFundAnchor] = useState(null);
  const [matrixAnchor, setMatrixAnchor] = useState(null);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchInput.trim()) {
      const sym = searchInput.trim().toUpperCase();
      if (onGlobalSearch) {
        onGlobalSearch(sym);
      }
      setSearchInput('');
    }
  };

  const handleSelectTab = (tabIndex) => {
    onTabChange(tabIndex);
    setTechAnchor(null);
    setFundAnchor(null);
    setMatrixAnchor(null);
  };

  // Check which top-level menu is currently active
  const isTechActive = [0, 1, 2, 12].includes(currentTab);
  const isFundActive = [3, 4, 5].includes(currentTab);
  const isMatrixActive = [9, 10, 11].includes(currentTab);

  const getNavButtonSx = (isActive) => ({
    color: isActive ? '#00E5A3' : '#CBD5E1',
    fontWeight: isActive ? 700 : 600,
    fontSize: '0.875rem',
    textTransform: 'none',
    px: 1.5,
    py: 0.8,
    borderRadius: 1.5,
    bgcolor: isActive ? 'rgba(0, 229, 163, 0.1)' : 'transparent',
    borderBottom: isActive ? '2px solid #00E5A3' : '2px solid transparent',
    '&:hover': {
      bgcolor: 'rgba(0, 194, 255, 0.08)',
      color: '#F8FAFC',
    },
  });

  const menuPaperProps = {
    sx: {
      bgcolor: '#0B1222',
      border: '1px solid rgba(0, 194, 255, 0.2)',
      boxShadow: '0 14px 40px rgba(0, 0, 0, 0.72)',
      borderRadius: 2,
      minWidth: 260,
      py: 0.5,
      '& .MuiMenuItem-root': {
        py: 1,
        px: 2,
        borderRadius: 1,
        mx: 0.5,
        my: 0.25,
        '&:hover': {
          bgcolor: 'rgba(0, 194, 255, 0.08)',
        },
        '&.Mui-selected': {
          bgcolor: 'rgba(0, 229, 163, 0.14)',
          color: '#00E5A3',
          fontWeight: 700,
          '&:hover': {
            bgcolor: 'rgba(0, 229, 163, 0.2)',
          },
        },
      },
    },
  };

  return (
    <AppBar
      position="sticky"
      sx={{
        backgroundColor: 'rgba(7, 11, 23, 0.92)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(0, 194, 255, 0.18)',
        boxShadow: '0 4px 24px rgba(0, 0, 0, 0.45)',
      }}
    >
      <Toolbar sx={{ justifyContent: 'space-between', gap: 1.5, flexWrap: { xs: 'wrap', lg: 'nowrap' }, minHeight: 64 }}>
        {/* Brand Logo & Title */}
        <Box
          sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 240, cursor: 'pointer' }}
          onClick={() => onTabChange(8)}
        >
          <ShowChartIcon sx={{ color: '#00E5A3', fontSize: 30, filter: 'drop-shadow(0 0 6px rgba(0,229,163,0.45))' }} />
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800, fontSize: '1.1rem', lineHeight: 1.15, letterSpacing: '0.01em' }}>
              NIFTY 500 <span style={{ color: '#00E5A3' }}>Discovery Engine</span>
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.78rem' }}>
              Multi-Pillar Quantitative Intelligence
            </Typography>
          </Box>
        </Box>

        {/* Central Submenu Navigation Bar */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
          {/* 1. Flagship: AI Opportunity Engine */}
          <Button
            onClick={() => onTabChange(8)}
            startIcon={<AutoAwesomeIcon sx={{ color: currentTab === 8 ? '#10B981' : '#38BDF8', fontSize: 18 }} />}
            sx={getNavButtonSx(currentTab === 8)}
          >
            AI Opportunities
          </Button>

          {/* Standalone Custom Swing Scan Screen */}
          <Button
            onClick={() => onTabChange(14)}
            startIcon={
              <Box
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  bgcolor: currentTab === 14 ? '#00E5A3' : '#00C2FF',
                  boxShadow: currentTab === 14 ? '0 0 10px #00E5A3' : '0 0 8px #00C2FF',
                }}
              />
            }
            sx={{
              ...getNavButtonSx(currentTab === 14),
              border: currentTab === 14
                ? '1px solid rgba(0, 229, 163, 0.65)'
                : '1px solid rgba(0, 194, 255, 0.3)',
              bgcolor: currentTab === 14 ? 'rgba(0, 229, 163, 0.14)' : 'rgba(0, 194, 255, 0.06)',
            }}
          >
            Scan
          </Button>

          {/* 2. Technical Analysis Submenu */}
          <Button
            onClick={(e) => setTechAnchor(e.currentTarget)}
            endIcon={<KeyboardArrowDownIcon sx={{ fontSize: 18 }} />}
            sx={getNavButtonSx(isTechActive)}
          >
            Technical
          </Button>
          <Menu
            anchorEl={techAnchor}
            open={Boolean(techAnchor)}
            onClose={() => setTechAnchor(null)}
            PaperProps={menuPaperProps}
          >
            <MenuItem selected={currentTab === 1} onClick={() => handleSelectTab(1)}>
              <ListItemIcon><FilterListIcon fontSize="small" sx={{ color: '#38BDF8' }} /></ListItemIcon>
              <ListItemText
                primary="Technical Screener"
                secondary="Multi-timeframe momentum & breakouts"
                primaryTypographyProps={{ fontSize: '0.9rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.75rem' }}
              />
            </MenuItem>
            <MenuItem selected={currentTab === 0} onClick={() => handleSelectTab(0)}>
              <ListItemIcon><DashboardIcon fontSize="small" sx={{ color: '#10B981' }} /></ListItemIcon>
              <ListItemText
                primary="Technical Overview"
                secondary="Market health, gainers & heatmaps"
                primaryTypographyProps={{ fontSize: '0.9rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.75rem' }}
              />
            </MenuItem>
            <MenuItem selected={currentTab === 2} onClick={() => handleSelectTab(2)}>
              <ListItemIcon><ShowChartIcon fontSize="small" sx={{ color: '#F59E0B' }} /></ListItemIcon>
              <ListItemText
                primary="Stock Technical Detail"
                secondary="Interactive charts, EMAs & patterns"
                primaryTypographyProps={{ fontSize: '0.9rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.75rem' }}
              />
            </MenuItem>
            <MenuItem selected={currentTab === 12} onClick={() => handleSelectTab(12)}>
              <ListItemIcon><BarChartIcon fontSize="small" sx={{ color: '#06B6D4' }} /></ListItemIcon>
              <ListItemText
                primary="Volume & Liquidity"
                secondary="Volume expansion & market liquidity"
                primaryTypographyProps={{ fontSize: '0.9rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.75rem' }}
              />
            </MenuItem>
          </Menu>

          {/* 3. Fundamental Analysis Submenu */}
          <Button
            onClick={(e) => setFundAnchor(e.currentTarget)}
            endIcon={<KeyboardArrowDownIcon sx={{ fontSize: 18 }} />}
            sx={getNavButtonSx(isFundActive)}
          >
            Fundamental
          </Button>
          <Menu
            anchorEl={fundAnchor}
            open={Boolean(fundAnchor)}
            onClose={() => setFundAnchor(null)}
            PaperProps={menuPaperProps}
          >
            <MenuItem selected={currentTab === 4} onClick={() => handleSelectTab(4)}>
              <ListItemIcon><FilterListIcon fontSize="small" sx={{ color: '#10B981' }} /></ListItemIcon>
              <ListItemText
                primary="Fundamental Screener"
                secondary="Growth, valuation, ROE & debt ratios"
                primaryTypographyProps={{ fontSize: '0.9rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.75rem' }}
              />
            </MenuItem>
            <MenuItem selected={currentTab === 3} onClick={() => handleSelectTab(3)}>
              <ListItemIcon><DashboardIcon fontSize="small" sx={{ color: '#38BDF8' }} /></ListItemIcon>
              <ListItemText
                primary="Fundamental Overview"
                secondary="Earnings health & sector leaders"
                primaryTypographyProps={{ fontSize: '0.9rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.75rem' }}
              />
            </MenuItem>
            <MenuItem selected={currentTab === 5} onClick={() => handleSelectTab(5)}>
              <ListItemIcon><AccountBalanceIcon fontSize="small" sx={{ color: '#8B5CF6' }} /></ListItemIcon>
              <ListItemText
                primary="Stock Fundamental Detail"
                secondary="Financial statements & red flags audit"
                primaryTypographyProps={{ fontSize: '0.9rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.75rem' }}
              />
            </MenuItem>
          </Menu>

          {/* 4. News & Market Intelligence */}
          <Button
            onClick={() => onTabChange(6)}
            startIcon={<NewspaperIcon sx={{ fontSize: 18 }} />}
            sx={getNavButtonSx(currentTab === 6)}
          >
            News & Intel
          </Button>

          {/* 5. Ownership & Institutional Flows */}
          <Button
            onClick={() => onTabChange(7)}
            startIcon={<PieChartIcon sx={{ fontSize: 18 }} />}
            sx={getNavButtonSx(currentTab === 7)}
          >
            Institutional Flows
          </Button>

          {/* 6. Multi-Factor Research Matrices Submenu */}
          <Button
            onClick={(e) => setMatrixAnchor(e.currentTarget)}
            endIcon={<KeyboardArrowDownIcon sx={{ fontSize: 18 }} />}
            sx={getNavButtonSx(isMatrixActive)}
          >
            Research Matrices
          </Button>
          <Menu
            anchorEl={matrixAnchor}
            open={Boolean(matrixAnchor)}
            onClose={() => setMatrixAnchor(null)}
            PaperProps={menuPaperProps}
          >
            <MenuItem selected={currentTab === 9} onClick={() => handleSelectTab(9)}>
              <ListItemIcon><HubIcon fontSize="small" sx={{ color: '#8B5CF6' }} /></ListItemIcon>
              <ListItemText
                primary="Quad-Factor Matrix"
                secondary="4-Pillar convergence (Tech+Fund+News+Flows)"
                primaryTypographyProps={{ fontSize: '0.9rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.75rem' }}
              />
            </MenuItem>
            <MenuItem selected={currentTab === 10} onClick={() => handleSelectTab(10)}>
              <ListItemIcon><AssessmentIcon fontSize="small" sx={{ color: '#F59E0B' }} /></ListItemIcon>
              <ListItemText
                primary="Tri-Factor Matrix"
                secondary="Technical + Fundamental + Catalysts"
                primaryTypographyProps={{ fontSize: '0.9rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.75rem' }}
              />
            </MenuItem>
            <MenuItem selected={currentTab === 11} onClick={() => handleSelectTab(11)}>
              <ListItemIcon><GridViewIcon fontSize="small" sx={{ color: '#38BDF8' }} /></ListItemIcon>
              <ListItemText
                primary="Combined 2x2 Matrix"
                secondary="Quality vs Momentum quadrant scatter"
                primaryTypographyProps={{ fontSize: '0.9rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.75rem' }}
              />
            </MenuItem>
          </Menu>

          {/* 7. Strategy Settings */}
          <Button
            onClick={() => onTabChange(13)}
            startIcon={<SettingsIcon sx={{ fontSize: 18 }} />}
            sx={getNavButtonSx(currentTab === 13)}
          >
            Settings
          </Button>
        </Box>

        {/* Global Search and Action Controls */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexShrink: 0 }}>
          <Box component="form" onSubmit={handleSearchSubmit} sx={{ display: 'flex', alignItems: 'center' }}>
            <TextField
              size="small"
              placeholder="Search symbol (e.g. TCS)..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                  </InputAdornment>
                ),
              }}
              sx={{
                width: { xs: 150, sm: 200 },
                '& .MuiInputBase-input': { fontSize: '0.875rem', py: 0.75 },
                '& .MuiOutlinedInput-root': {
                  bgcolor: 'rgba(255,255,255,0.04)',
                  borderRadius: 1.5,
                }
              }}
            />
          </Box>

          <Button
            variant="outlined"
            size="small"
            startIcon={isSyncing ? <CircularProgress size={15} /> : <SyncIcon sx={{ fontSize: 16 }} />}
            disabled={isSyncing || isScanning}
            onClick={onSync}
            sx={{ borderColor: 'rgba(255,255,255,0.2)', color: 'text.primary', textTransform: 'none', whiteSpace: 'nowrap', fontSize: '0.85rem', px: 1.2 }}
          >
            Sync Daily
          </Button>

          <Button
            variant="contained"
            color="primary"
            size="small"
            startIcon={isScanning ? <CircularProgress size={15} sx={{ color: '#fff' }} /> : <PlayArrowIcon sx={{ fontSize: 16 }} />}
            disabled={isScanning || isSyncing}
            onClick={onScan}
            sx={{ fontWeight: 700, textTransform: 'none', whiteSpace: 'nowrap', fontSize: '0.85rem', px: 1.5 }}
          >
            Run Engine
          </Button>
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;
