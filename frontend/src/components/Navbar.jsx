import React, { useState, useRef, useEffect } from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Box,
  Button,
  MenuItem,
  ListItemIcon,
  ListItemText,
  IconButton,
  Drawer,
  List,
  ListItemButton,
  Divider,
  Chip,
  Autocomplete,
  TextField,
  InputAdornment,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import SpeedIcon from '@mui/icons-material/Speed';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import BookmarkIcon from '@mui/icons-material/Bookmark';
import FilterListIcon from '@mui/icons-material/FilterList';
import NewspaperIcon from '@mui/icons-material/Newspaper';
import PieChartIcon from '@mui/icons-material/PieChart';
import SettingsIcon from '@mui/icons-material/Settings';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import { customScanApi } from '../api/client';
import { ProfileMenu } from './ProfileMenu';

export const Navbar = ({
  currentTab,
  onTabChange,
  user,
  onLogout,
  onSelectGlobalStock,
}) => {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [searchOptions, setSearchOptions] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [newsHoverOpen, setNewsHoverOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const newsCloseTimerRef = useRef(null);

  useEffect(() => {
    const q = searchInput.trim();
    if (!q) {
      setSearchOptions([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      customScanApi
        .searchStocks(q)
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

  useEffect(
    () => () => {
      if (newsCloseTimerRef.current) clearTimeout(newsCloseTimerRef.current);
    },
    []
  );

  const openNewsMenu = () => {
    if (newsCloseTimerRef.current) {
      clearTimeout(newsCloseTimerRef.current);
      newsCloseTimerRef.current = null;
    }
    setNewsHoverOpen(true);
  };

  const scheduleCloseNewsMenu = () => {
    if (newsCloseTimerRef.current) clearTimeout(newsCloseTimerRef.current);
    newsCloseTimerRef.current = setTimeout(() => setNewsHoverOpen(false), 140);
  };

  const handleSelectTab = (tabIndex) => {
    onTabChange(tabIndex);
    setNewsHoverOpen(false);
    setMobileDrawerOpen(false);
  };

  const isNewsActive = [6, 7].includes(currentTab);

  // Unified enterprise pill-tab style
  const getNavTabSx = (isActive) => ({
    height: 32,
    px: 1.35,
    borderRadius: 1.75,
    minWidth: 'auto',
    whiteSpace: 'nowrap',
    textTransform: 'none',
    fontSize: '0.8rem',
    fontWeight: isActive ? 700 : 500,
    letterSpacing: '0.01em',
    color: isActive ? '#00E5A3' : '#94A3B8',
    bgcolor: isActive ? 'rgba(0, 229, 163, 0.12)' : 'transparent',
    border: isActive ? '1px solid rgba(0, 229, 163, 0.32)' : '1px solid transparent',
    transition: 'all 0.15s ease',
    '& .MuiButton-startIcon': {
      mr: 0.65,
      color: isActive ? '#00E5A3' : '#64748B',
      transition: 'color 0.15s ease',
    },
    '&:hover': {
      color: isActive ? '#00F5B5' : '#F1F5F9',
      bgcolor: isActive ? 'rgba(0, 229, 163, 0.16)' : 'rgba(148, 163, 184, 0.09)',
      '& .MuiButton-startIcon': {
        color: isActive ? '#00F5B5' : '#CBD5E1',
      },
    },
  });

  const renderSearchBox = (fullWidthMobile = false) => (
    <Autocomplete
      size="small"
      freeSolo={false}
      options={searchOptions}
      filterOptions={(x) => x}
      inputValue={searchInput}
      onInputChange={(_, val, reason) => {
        if (reason === 'input' || reason === 'clear') {
          setSearchInput(val);
        }
      }}
      onChange={(_, val) => {
        if (val?.symbol) {
          onSelectGlobalStock?.(val);
          setSearchInput('');
          setSearchOptions([]);
        }
      }}
      getOptionLabel={(opt) => (typeof opt === 'string' ? opt : `${opt.symbol} — ${opt.companyName}`)}
      sx={{ width: fullWidthMobile ? '100%' : { md: 195, lg: 235 } }}
      slotProps={{
        paper: {
          sx: {
            mt: 0.75,
            bgcolor: '#0B1222',
            border: '1px solid rgba(56, 189, 248, 0.25)',
            borderRadius: 2,
            boxShadow: '0 16px 40px rgba(0,0,0,0.7)',
            overflow: 'hidden',
          },
        },
      }}
      renderOption={(props, opt) => (
        <li {...props} key={opt.symbol}>
          <Box sx={{ display: 'flex', flexDirection: 'column', py: 0.2 }}>
            <Typography variant="body2" sx={{ fontWeight: 700, color: '#F8FAFC', fontSize: '0.82rem' }}>
              {opt.symbol}
            </Typography>
            <Typography variant="caption" sx={{ color: '#64748B', fontSize: '0.7rem' }} noWrap>
              {opt.companyName}
            </Typography>
          </Box>
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder="Search NSE stock..."
          InputProps={{
            ...params.InputProps,
            startAdornment: (
              <InputAdornment position="start" sx={{ mr: 0.5 }}>
                <SearchIcon sx={{ fontSize: 16, color: '#64748B' }} />
              </InputAdornment>
            ),
          }}
          sx={{
            '& .MuiOutlinedInput-root': {
              height: 36,
              fontSize: '0.8rem',
              borderRadius: 2,
              bgcolor: 'rgba(15, 23, 42, 0.65)',
              color: '#F1F5F9',
              '& fieldset': {
                borderColor: 'rgba(148, 163, 184, 0.18)',
              },
              '&:hover fieldset': {
                borderColor: 'rgba(148, 163, 184, 0.35)',
              },
              '&.Mui-focused fieldset': {
                borderColor: 'rgba(0, 229, 163, 0.55)',
                borderWidth: '1px',
              },
            },
            '& .MuiInputBase-input': {
              color: '#F1F5F9',
              WebkitTextFillColor: '#F1F5F9',
            },
            '& .MuiInputBase-input::placeholder': {
              color: '#64748B',
              WebkitTextFillColor: '#64748B',
              opacity: 1,
            },
          }}
        />
      )}
    />
  );

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        backgroundColor: 'rgba(6, 10, 20, 0.92)',
        backdropFilter: 'blur(16px)',
        borderBottom: '1px solid rgba(148, 163, 184, 0.12)',
        boxShadow: '0 6px 24px rgba(0, 0, 0, 0.35)',
      }}
    >
      <Toolbar
        sx={{
          justifyContent: 'space-between',
          gap: { xs: 1, md: 1.5 },
          flexWrap: { xs: 'wrap', md: 'nowrap' },
          minHeight: { xs: 56, md: 62 },
          px: { xs: 1.25, md: 2.25 },
          py: { xs: 0.75, md: 0 },
        }}
      >
        {/* LEFT ZONE: Brand Identity */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.75, md: 1.25 }, flexShrink: 0 }}>
          <IconButton
            onClick={() => setMobileDrawerOpen(true)}
            sx={{ display: { xs: 'inline-flex', md: 'none' }, color: '#CBD5E1', p: 0.6 }}
            aria-label="Open navigation menu"
          >
            <MenuIcon />
          </IconButton>

          <Box
            onClick={() => handleSelectTab(15)}
            sx={{ display: 'flex', alignItems: 'center', gap: 1.15, cursor: 'pointer' }}
          >
            <Box
              sx={{
                width: { xs: 30, md: 36 },
                height: { xs: 30, md: 36 },
                borderRadius: 2,
                bgcolor: 'rgba(0, 229, 163, 0.1)',
                border: '1px solid rgba(0, 229, 163, 0.32)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ShowChartIcon sx={{ color: '#00E5A3', fontSize: { xs: 19, md: 22 } }} />
            </Box>
            <Box>
              <Typography
                sx={{
                  fontWeight: 800,
                  fontSize: { xs: '0.92rem', md: '0.98rem' },
                  lineHeight: 1.1,
                  letterSpacing: '-0.01em',
                  color: '#F8FAFC',
                  whiteSpace: 'nowrap',
                }}
              >
                NIFTY 500 <span style={{ color: '#00E5A3', fontWeight: 700 }}>Discovery</span>
              </Typography>
              <Typography
                sx={{
                  color: '#64748B',
                  display: { xs: 'none', lg: 'block' },
                  fontSize: '0.67rem',
                  fontWeight: 500,
                  letterSpacing: '0.03em',
                  mt: 0.15,
                  whiteSpace: 'nowrap',
                }}
              >
                Quantitative Intelligence Platform
              </Typography>
            </Box>
          </Box>
        </Box>

        {/* CENTER ZONE (Desktop): Unified Segmented Navigation Bar */}
        <Box
          sx={{
            display: { xs: 'none', md: 'flex' },
            alignItems: 'center',
            gap: 0.35,
            p: 0.45,
            borderRadius: 2.25,
            bgcolor: 'rgba(15, 23, 42, 0.62)',
            border: '1px solid rgba(148, 163, 184, 0.13)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.03)',
            flexShrink: 0,
          }}
        >
          <Button
            onClick={() => handleSelectTab(15)}
            startIcon={<SpeedIcon sx={{ fontSize: 16 }} />}
            sx={getNavTabSx(currentTab === 15)}
          >
            Dashboard
          </Button>

          <Button
            onClick={() => handleSelectTab(14)}
            startIcon={<FilterListIcon sx={{ fontSize: 16 }} />}
            sx={getNavTabSx(currentTab === 14)}
          >
            Scan
          </Button>

          {/* News Hover Dropdown */}
          <Box
            onMouseEnter={openNewsMenu}
            onMouseLeave={scheduleCloseNewsMenu}
            sx={{ position: 'relative', display: 'inline-flex' }}
          >
            <Button
              onClick={() => setNewsHoverOpen((prev) => !prev)}
              startIcon={<NewspaperIcon sx={{ fontSize: 16 }} />}
              endIcon={
                <KeyboardArrowDownIcon
                  sx={{
                    fontSize: 16,
                    ml: -0.35,
                    transition: 'transform 0.15s ease',
                    transform: newsHoverOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  }}
                />
              }
              sx={getNavTabSx(isNewsActive)}
            >
              News
            </Button>

            {newsHoverOpen && (
              <Box
                sx={{
                  position: 'absolute',
                  top: '100%',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  pt: 1,
                  zIndex: 1400,
                }}
              >
                <Box
                  sx={{
                    minWidth: 250,
                    bgcolor: '#0B1222',
                    border: '1px solid rgba(148, 163, 184, 0.18)',
                    borderRadius: 2.25,
                    boxShadow: '0 18px 44px rgba(0, 0, 0, 0.72)',
                    p: 0.75,
                  }}
                >
                  <Typography
                    sx={{
                      px: 1.25,
                      pt: 0.5,
                      pb: 0.6,
                      fontSize: '0.64rem',
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      color: '#64748B',
                    }}
                  >
                    Market Intelligence
                  </Typography>

                  <MenuItem
                    selected={currentTab === 6}
                    onClick={() => handleSelectTab(6)}
                    sx={{
                      borderRadius: 1.5,
                      py: 0.85,
                      px: 1.25,
                      '&:hover': { bgcolor: 'rgba(148, 163, 184, 0.08)' },
                      '&.Mui-selected': { bgcolor: 'rgba(0, 229, 163, 0.12)', color: '#00E5A3' },
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 34, color: currentTab === 6 ? '#00E5A3' : '#38BDF8' }}>
                      <NewspaperIcon sx={{ fontSize: 18 }} />
                    </ListItemIcon>
                    <ListItemText
                      primary="News & Intel"
                      secondary="Headlines, catalysts & AI sentiment"
                      primaryTypographyProps={{ fontSize: '0.82rem', fontWeight: 700 }}
                      secondaryTypographyProps={{ fontSize: '0.68rem', color: '#64748B' }}
                    />
                  </MenuItem>

                  <MenuItem
                    selected={currentTab === 7}
                    onClick={() => handleSelectTab(7)}
                    sx={{
                      borderRadius: 1.5,
                      py: 0.85,
                      px: 1.25,
                      mt: 0.25,
                      '&:hover': { bgcolor: 'rgba(148, 163, 184, 0.08)' },
                      '&.Mui-selected': { bgcolor: 'rgba(0, 229, 163, 0.12)', color: '#00E5A3' },
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 34, color: currentTab === 7 ? '#00E5A3' : '#A78BFA' }}>
                      <PieChartIcon sx={{ fontSize: 18 }} />
                    </ListItemIcon>
                    <ListItemText
                      primary="Institutional Flows"
                      secondary="FII / DII & sector money rotation"
                      primaryTypographyProps={{ fontSize: '0.82rem', fontWeight: 700 }}
                      secondaryTypographyProps={{ fontSize: '0.68rem', color: '#64748B' }}
                    />
                  </MenuItem>
                </Box>
              </Box>
            )}
          </Box>

          <Button
            onClick={() => handleSelectTab(8)}
            startIcon={<BookmarkIcon sx={{ fontSize: 16 }} />}
            sx={getNavTabSx(currentTab === 8)}
          >
            Watchlist
          </Button>

          <Button
            onClick={() => handleSelectTab(16)}
            startIcon={<LightbulbIcon sx={{ fontSize: 16 }} />}
            sx={getNavTabSx(currentTab === 16)}
          >
            Brainstorm
          </Button>
        </Box>

        {/* RIGHT ZONE (Desktop): Search + Divider + Role + Profile */}
        {isDesktop && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.1, flexShrink: 0 }}>
            {renderSearchBox(false)}

            <Box sx={{ width: '1px', height: 22, bgcolor: 'rgba(148, 163, 184, 0.16)' }} />

            {user?.role && (
              <Chip
                label={user.role}
                size="small"
                sx={{
                  height: 22,
                  fontSize: '0.64rem',
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  color: user.role === 'ADMIN' ? '#FBBF24' : '#38BDF8',
                  bgcolor: user.role === 'ADMIN' ? 'rgba(251, 191, 36, 0.1)' : 'rgba(56, 189, 248, 0.1)',
                  border: user.role === 'ADMIN' ? '1px solid rgba(251, 191, 36, 0.3)' : '1px solid rgba(56, 189, 248, 0.3)',
                }}
              />
            )}

            <ProfileMenu user={user} onLogout={onLogout} onOpenSettings={() => handleSelectTab(13)} />
          </Box>
        )}

        {/* Mobile Right-Side Quick Actions */}
        {!isDesktop && (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Button
                size="small"
                onClick={() => handleSelectTab(14)}
                sx={{
                  ...getNavTabSx(currentTab === 14),
                  height: 30,
                  px: 1.1,
                  fontSize: '0.74rem',
                  border: currentTab === 14 ? '1px solid rgba(0, 229, 163, 0.45)' : '1px solid rgba(148, 163, 184, 0.2)',
                }}
              >
                Scan
              </Button>
              <ProfileMenu user={user} onLogout={onLogout} onOpenSettings={() => handleSelectTab(13)} />
            </Box>

            {/* Mobile Search Row */}
            <Box sx={{ width: '100%', pb: 0.5 }}>
              {renderSearchBox(true)}
            </Box>
          </>
        )}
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
            borderRight: '1px solid rgba(148, 163, 184, 0.16)',
          },
        }}
      >
        <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box
              sx={{
                width: 30,
                height: 30,
                borderRadius: 1.5,
                bgcolor: 'rgba(0, 229, 163, 0.1)',
                border: '1px solid rgba(0, 229, 163, 0.32)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShowChartIcon sx={{ color: '#00E5A3', fontSize: 18 }} />
            </Box>
            <Typography variant="subtitle1" fontWeight={800}>
              NIFTY 500 <span style={{ color: '#00E5A3' }}>Discovery</span>
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setMobileDrawerOpen(false)} sx={{ color: '#94A3B8' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        {user?.role && (
          <Box sx={{ px: 2, pb: 1.25 }}>
            <Chip
              label={user.role}
              size="small"
              sx={{
                height: 22,
                fontWeight: 700,
                fontSize: '0.66rem',
                color: user.role === 'ADMIN' ? '#FBBF24' : '#38BDF8',
                bgcolor: user.role === 'ADMIN' ? 'rgba(251, 191, 36, 0.1)' : 'rgba(56, 189, 248, 0.1)',
                border: user.role === 'ADMIN' ? '1px solid rgba(251, 191, 36, 0.3)' : '1px solid rgba(56, 189, 248, 0.3)',
              }}
            />
          </Box>
        )}

        <Divider sx={{ borderColor: 'rgba(148,163,184,0.14)' }} />

        <List sx={{ px: 1, py: 1 }}>
          {[
            { tab: 15, label: 'Dashboard', icon: <SpeedIcon fontSize="small" /> },
            { tab: 14, label: 'Equity Screener (Scan)', icon: <FilterListIcon fontSize="small" /> },
            { tab: 8, label: 'Watchlist', icon: <BookmarkIcon fontSize="small" /> },
            { tab: 16, label: 'Brainstorm (Playbook)', icon: <LightbulbIcon fontSize="small" /> },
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
                mb: 0.4,
                '&.Mui-selected': { bgcolor: 'rgba(0, 229, 163, 0.12)', color: '#00E5A3' },
              }}
            >
              <ListItemIcon sx={{ minWidth: 34, color: currentTab === item.tab ? '#00E5A3' : '#64748B' }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: '0.86rem', fontWeight: 600 }} />
            </ListItemButton>
          ))}
        </List>
      </Drawer>
    </AppBar>
  );
};

export default Navbar;
