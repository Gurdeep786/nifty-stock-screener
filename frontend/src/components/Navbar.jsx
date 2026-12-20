import React, { useState } from 'react';
import {
  AppBar, Toolbar, Typography, Box, Button, Menu, MenuItem,
  ListItemIcon, ListItemText,
  Chip, Autocomplete, TextField, InputAdornment
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { customScanApi } from '../api/client';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import BookmarkIcon from '@mui/icons-material/Bookmark';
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
import { ProfileMenu } from './ProfileMenu';

export const Navbar = ({
  currentTab,
  onTabChange,
  user,
  onLogout,
  onSelectGlobalStock,
}) => {
  const [searchOptions, setSearchOptions] = useState([]);
  const [searchInput, setSearchInput] = useState('');

  React.useEffect(() => {
    const q = searchInput.trim();
    if (!q) {
      setSearchOptions([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      customScanApi.searchStocks(q)
        .then((res) => {
          if (!cancelled) {
            setSearchOptions(Array.isArray(res) ? res.slice(0, 10) : []);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSearchOptions([]);
          }
        });
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchInput]);
  // Dropdown menu anchors
  const [techAnchor, setTechAnchor] = useState(null);
  const [fundAnchor, setFundAnchor] = useState(null);
  const [matrixAnchor, setMatrixAnchor] = useState(null);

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
          onClick={() => onTabChange(15)}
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
          <Autocomplete
            size="small"
            options={searchOptions}
            filterOptions={(x) => x}
            inputValue={searchInput}
            onInputChange={(_, val) => setSearchInput(val)}
            onChange={(_, val) => {
              if (val?.symbol) {
                onSelectGlobalStock?.(val);
                setSearchInput('');
                setSearchOptions([]);
              }
            }}
            getOptionLabel={(opt) => (typeof opt === 'string' ? opt : `${opt.symbol} — ${opt.companyName}`)}
            sx={{ width: 220, mr: 0.75 }}
            renderOption={(props, opt) => (
              <li {...props} key={opt.symbol}>
                <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                  <Typography variant="body2" fontWeight={700}>{opt.symbol}</Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>{opt.companyName}</Typography>
                </Box>
              </li>
            )}
            renderInput={(params) => (
              <TextField
                {...params}
                placeholder="Search Stock"
                InputProps={{
                  ...params.InputProps,
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    height: 34,
                    fontSize: '0.82rem',
                    borderRadius: 2,
                  },
                }}
              />
            )}
          />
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

          {/* 7. Strategy Settings */}
          <Button
            onClick={() => onTabChange(13)}
            startIcon={<SettingsIcon sx={{ fontSize: 18 }} />}
            sx={getNavButtonSx(currentTab === 13)}
          >
            Settings
          </Button>
        </Box>
        <Button
          onClick={() => onTabChange(8)}
          startIcon={<BookmarkIcon sx={{ color: currentTab === 8 ? '#10B981' : '#38BDF8', fontSize: 18 }} />}
          sx={{
            ...getNavButtonSx(currentTab === 8),
            ml: 'auto',
            mr: '1rem',
          }}
        >
          Watchlist
        </Button>
        {user?.role && (
          <Chip
            label={user.role}
            size="small"
            color={user.role === 'ADMIN' ? 'warning' : 'primary'}
            variant="outlined"
            sx={{ fontWeight: 700, fontSize: '0.72rem', mr: 0.75 }}
          />
        )}
        <ProfileMenu user={user} onLogout={onLogout} />
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;
