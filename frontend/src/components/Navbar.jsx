import React, { useState } from 'react';
import {
  AppBar, Toolbar, Typography, Box, Button, Menu, MenuItem,
  ListItemIcon, ListItemText, IconButton, Drawer, List, ListItemButton, Divider,
  Chip, Autocomplete, TextField, InputAdornment
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import SpeedIcon from '@mui/icons-material/Speed';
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
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const handleSelectTab = (tabIndex) => {
    onTabChange(tabIndex);
    setTechAnchor(null);
    setFundAnchor(null);
    setMatrixAnchor(null);
    setMobileDrawerOpen(false);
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
      <Toolbar sx={{ justifyContent: 'space-between', gap: { xs: 1, md: 1.5 }, flexWrap: { xs: 'wrap', md: 'nowrap' }, minHeight: { xs: 56, md: 64 }, py: { xs: 0.75, md: 0 } }}>
        {/* Mobile Hamburger + Brand Logo */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.75, md: 1.5 }, minWidth: { xs: 'auto', md: 240 } }}>
          <IconButton
            onClick={() => setMobileDrawerOpen(true)}
            sx={{ display: { xs: 'inline-flex', md: 'none' }, color: '#CBD5E1', p: 0.75 }}
            aria-label="Open navigation menu"
          >
            <MenuIcon />
          </IconButton>
          <Box
            sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, md: 1.5 }, cursor: 'pointer' }}
            onClick={() => handleSelectTab(15)}
          >
            <ShowChartIcon sx={{ color: '#00E5A3', fontSize: { xs: 24, md: 30 }, filter: 'drop-shadow(0 0 6px rgba(0,229,163,0.45))' }} />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800, fontSize: { xs: '0.95rem', sm: '1.05rem', md: '1.1rem' }, lineHeight: 1.15, letterSpacing: '0.01em' }}>
                NIFTY 500 <span style={{ color: '#00E5A3' }}>Discovery Engine</span>
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: { xs: 'none', sm: 'block' }, fontSize: '0.78rem' }}>
                Multi-Pillar Quantitative Intelligence
              </Typography>
            </Box>
          </Box>
        </Box>

        {/* Mobile Right-Side Quick Profile */}
        <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', gap: 0.75 }}>
          <Button
            size="small"
            onClick={() => handleSelectTab(14)}
            sx={{
              ...getNavButtonSx(currentTab === 14),
              px: 1.1,
              py: 0.35,
              fontSize: '0.75rem',
              minWidth: 0,
              border: currentTab === 14 ? '1px solid rgba(0, 229, 163, 0.65)' : '1px solid rgba(0, 194, 255, 0.3)',
              bgcolor: currentTab === 14 ? 'rgba(0, 229, 163, 0.14)' : 'rgba(0, 194, 255, 0.06)',
            }}
          >
            Scan
          </Button>
          <ProfileMenu user={user} onLogout={onLogout} />
        </Box>

        {/* Central Submenu Navigation Bar (Search spans full width on mobile row 2; nav buttons desktop-only) */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap', width: { xs: '100%', md: 'auto' }, pb: { xs: 0.5, md: 0 } }}>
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
            sx={{ width: { xs: '100%', md: 220 }, mr: { xs: 0, md: 0.75 } }}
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
              display: { xs: 'none', md: 'inline-flex' },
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
            sx={{ ...getNavButtonSx(currentTab === 6), display: { xs: 'none', md: 'inline-flex' } }}
          >
            News & Intel
          </Button>

          {/* 5. Ownership & Institutional Flows */}
          <Button
            onClick={() => onTabChange(7)}
            startIcon={<PieChartIcon sx={{ fontSize: 18 }} />}
            sx={{ ...getNavButtonSx(currentTab === 7), display: { xs: 'none', md: 'inline-flex' } }}
          >
            Institutional Flows
          </Button>

          {/* 7. Strategy Settings */}
          <Button
            onClick={() => onTabChange(13)}
            startIcon={<SettingsIcon sx={{ fontSize: 18 }} />}
            sx={{ ...getNavButtonSx(currentTab === 13), display: { xs: 'none', md: 'inline-flex' } }}
          >
            Settings
          </Button>
        </Box>
        <Button
          onClick={() => onTabChange(8)}
          startIcon={<BookmarkIcon sx={{ color: currentTab === 8 ? '#10B981' : '#38BDF8', fontSize: 18 }} />}
          sx={{
            ...getNavButtonSx(currentTab === 8),
            display: { xs: 'none', md: 'inline-flex' },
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
            sx={{ display: { xs: 'none', md: 'inline-flex' }, fontWeight: 700, fontSize: '0.72rem', mr: 0.75 }}
          />
        )}
        <Box sx={{ display: { xs: 'none', md: 'inline-flex' } }}>
          <ProfileMenu user={user} onLogout={onLogout} />
        </Box>
      </Toolbar>

      {/* Mobile Navigation Drawer */}
      <Drawer
        anchor="left"
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        PaperProps={{
          sx: {
            width: 270,
            bgcolor: '#0B1222',
            color: '#F8FAFC',
            borderRight: '1px solid rgba(0, 194, 255, 0.2)',
          },
        }}
      >
        <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ShowChartIcon sx={{ color: '#00E5A3', fontSize: 24 }} />
            <Typography variant="subtitle1" fontWeight={800}>
              NIFTY <span style={{ color: '#00E5A3' }}>Engine</span>
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setMobileDrawerOpen(false)} sx={{ color: '#94A3B8' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
        {user?.role && (
          <Box sx={{ px: 2, pb: 1.5 }}>
            <Chip label={user.role} size="small" color={user.role === 'ADMIN' ? 'warning' : 'primary'} variant="outlined" sx={{ fontWeight: 700 }} />
          </Box>
        )}
        <Divider sx={{ borderColor: 'rgba(148,163,184,0.16)' }} />
        <List sx={{ px: 1, py: 1 }}>
          {[
            { tab: 15, label: 'Market Environment', icon: <SpeedIcon fontSize="small" /> },
            { tab: 14, label: 'Equity Screener (Scan)', icon: <FilterListIcon fontSize="small" /> },
            { tab: 8, label: 'Watchlist', icon: <BookmarkIcon fontSize="small" /> },
            { tab: 6, label: 'News & Intel', icon: <NewspaperIcon fontSize="small" /> },
            { tab: 7, label: 'Institutional Flows', icon: <PieChartIcon fontSize="small" /> },
            { tab: 13, label: 'Settings & Theme', icon: <SettingsIcon fontSize="small" /> },
          ].map((item) => (
            <ListItemButton
              key={item.tab}
              selected={currentTab === item.tab}
              onClick={() => handleSelectTab(item.tab)}
              sx={{
                borderRadius: 1.5,
                mb: 0.5,
                '&.Mui-selected': { bgcolor: 'rgba(0, 229, 163, 0.14)', color: '#00E5A3' },
              }}
            >
              <ListItemIcon sx={{ minWidth: 36, color: currentTab === item.tab ? '#00E5A3' : '#94A3B8' }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: '0.88rem', fontWeight: 600 }} />
            </ListItemButton>
          ))}
        </List>
      </Drawer>
    </AppBar>
  );
};

export default Navbar;
