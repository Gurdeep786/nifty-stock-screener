import React, { useState, useEffect, useMemo } from 'react';
import { ThemeProvider, CssBaseline, Box, Alert, Snackbar, Dialog, DialogTitle, DialogContent, IconButton, Button, Chip, Menu, MenuItem, Tooltip, Typography, CircularProgress } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import BookmarkAddIcon from '@mui/icons-material/BookmarkAdd';
import LightModeIcon from '@mui/icons-material/LightMode';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import { VolumeCandleChart, calcChartAvgVol30, formatVolume } from './components/VolumeCandleChart';
import { customScanApi, watchlistApi } from './api/client';
import { getAppTheme } from './theme';
import { Navbar } from './components/Navbar';
import { ScreenerPage } from './pages/ScreenerPage';
import { StockDetailPage } from './pages/StockDetailPage';
import { VolumeLiquidityPage } from './pages/VolumeLiquidityPage';
import { StrategyConfigPage } from './pages/StrategyConfigPage';
import { CustomScanPage } from './pages/CustomScanPage';
import { BrainstormPage } from './pages/BrainstormPage';
import { GlobalTopLoader } from './components/GlobalTopLoader';

// Fundamental Analysis Module Pages (Separate Folder)
import { FundamentalDashboardPage } from './fundamental/pages/FundamentalDashboardPage';
import { FundamentalScreenerPage } from './fundamental/pages/FundamentalScreenerPage';
import { StockFundamentalDetailPage } from './fundamental/pages/StockFundamentalDetailPage';
import { CombinedResearchPage } from './fundamental/pages/CombinedResearchPage';

// News & Market Intelligence Module Pages (Separate Folder)
import { NewsDashboardPage } from './news/pages/NewsDashboardPage';
import { TriFactorResearchPage } from './news/pages/TriFactorResearchPage';

// Ownership & Institutional Money Flow Module Pages (Separate Folder)
import { OwnershipDashboardContainer } from './ownership/pages/OwnershipDashboardContainer';
import { QuadFactorResearchPage } from './ownership/pages/QuadFactorResearchPage';

// Part 6: Combined AI Filtering & Opportunity Engine (Separate Folder)
import { WatchlistPage } from './pages/WatchlistPage';
import { MarketEnvironmentPage } from './pages/MarketEnvironmentPage';

import { discoveryApi } from './api/client';
import { LoginPage } from './pages/LoginPage';
import {
  getStoredAuth,
  clearAuth,
  installGlobalSecurityInterceptors,
} from './api/authClient';

export const App = () => {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('nifty_screener_theme') || 'current');
  const activeTheme = useMemo(() => getAppTheme(themeMode), [themeMode]);

  const handleChangeTheme = (mode) => {
    setThemeMode(mode);
    localStorage.setItem('nifty_screener_theme', mode);
  };
  const [currentTab, setCurrentTab] = useState(15);
  const [selectedStock, setSelectedStock] = useState('RELIANCE');
  const [candidates, setCandidates] = useState([]);
  const [notification, setNotification] = useState(null); // { message, severity } or string
  const [globalChartStock, setGlobalChartStock] = useState(null);
  const [globalChartData, setGlobalChartData] = useState([]);
  const [globalChartLoading, setGlobalChartLoading] = useState(false);
  const [globalChartInterval, setGlobalChartInterval] = useState('1d');
  const [chartLightMode, setChartLightMode] = useState(() => localStorage.getItem('nifty_chart_light') === 'true');
  const [wlAnchor, setWlAnchor] = useState(null);
  const [wlCategories, setWlCategories] = useState([]);

  const toggleChartLightMode = () => {
    setChartLightMode((prev) => {
      const next = !prev;
      localStorage.setItem('nifty_chart_light', String(next));
      return next;
    });
  };

  const openGlobalChart = async (stock, tf = '1d') => {
    setGlobalChartStock(stock);
    setGlobalChartInterval(tf);
    setGlobalChartLoading(true);
    try {
      const res = await customScanApi.getQuickChart(stock.symbol, 10000, tf);
      setGlobalChartData(res.candles || []);
    } catch {
      setGlobalChartData([]);
    } finally {
      setGlobalChartLoading(false);
    }
  };

  const handleOpenGlobalWatchlist = async (e) => {
    setWlAnchor(e.currentTarget);
    try {
      const cats = await watchlistApi.getCategories();
      setWlCategories(cats || []);
    } catch {
      setWlCategories([]);
    }
  };

  const handleAddGlobalToWatchlist = async (catId) => {
    setWlAnchor(null);
    if (!globalChartStock) return;
    try {
      await watchlistApi.addItem({
        categoryId: catId,
        symbol: globalChartStock.symbol,
        companyName: globalChartStock.companyName || globalChartStock.symbol,
        sector: globalChartStock.sector || null,
      });
      setNotification(`${globalChartStock.symbol} added to watchlist.`);
    } catch {
      setNotification('Failed to add to watchlist.');
    }
  };

  useEffect(() => {
    const onExpired = (e) => {
      const msg =
        (typeof e === 'string' ? e : e?.detail?.message) ||
        'Your session has expired. Please sign in again to continue.';
      setGlobalChartStock(null);
      setAuth(null);
      setNotification({
        message: msg,
        severity: 'warning',
      });
    };
    const onApiError = (e) => {
      const detail = e?.detail || {};
      setNotification({
        message: detail.message || 'Request failed. Please refresh or try again.',
        severity: detail.severity || 'error',
      });
    };
    installGlobalSecurityInterceptors(onExpired);
    window.addEventListener('auth:session-expired', onExpired);
    window.addEventListener('api:error', onApiError);
    return () => {
      window.removeEventListener('auth:session-expired', onExpired);
      window.removeEventListener('api:error', onApiError);
    };
  }, []);

  const handleLogout = () => {
    clearAuth();
    setAuth(null);
  };

  const loadCandidates = async () => {
    try {
      const res = await discoveryApi.getDiscoveryCandidates('SWING');
      if (res?.candidates) {
        setCandidates(res.candidates);
        if (res.candidates.length > 0 && res.candidates[0].is_selected) {
          setSelectedStock(res.candidates[0].symbol);
        }
      }
    } catch (e) {
      console.warn('Initial candidate fetch: Backend might be synchronizing.', e);
    }
  };

  useEffect(() => {
    if (auth?.accessToken) {
      loadCandidates();
    }
  }, [auth?.accessToken]);

  // Technical Stock Selection -> Navigates to Technical Detail (Tab 2)
  const handleSelectTechnicalStock = (symbol) => {
    setSelectedStock(symbol);
    setCurrentTab(2);
  };

  // Fundamental Stock Selection -> Navigates to Fundamental Detail (Tab 5)
  const handleSelectFundamentalStock = (symbol) => {
    setSelectedStock(symbol);
    setCurrentTab(5);
  };

  // News Stock Selection -> Navigates to Stock Detail with News tab
  const handleSelectNewsStock = (symbol) => {
    setSelectedStock(symbol);
    setCurrentTab(5);
  };

  // Ownership Stock Selection -> Navigates to Stock Detail (Tab 5)
  const handleSelectOwnershipStock = (symbol) => {
    setSelectedStock(symbol);
    setCurrentTab(5);
  };

  return (
    <ThemeProvider theme={activeTheme}>
      <CssBaseline />
      <GlobalTopLoader />
      {!auth?.accessToken ? (
        <LoginPage onLoginSuccess={(data) => setAuth(data)} />
      ) : (
      <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
        <Navbar
          currentTab={currentTab}
          onTabChange={setCurrentTab}
          user={auth.user}
          onLogout={handleLogout}
          onSelectGlobalStock={(stock) => openGlobalChart(stock, '1d')}
        />

        <Box sx={{ flex: 1 }}>
          {/* Tab 0: Technical Overview */}
          {false && currentTab === 0 && (
            <OverviewPage
              candidates={candidates}
              onNavigateToScreener={() => setCurrentTab(1)}
            />
          )}

          {/* Tab 1: Technical Screener */}
          {currentTab === 1 && (
            <ScreenerPage
              candidates={candidates}
              onSelectStock={handleSelectTechnicalStock}
            />
          )}

          {/* Tab 2: Technical Stock Detail */}
          {currentTab === 2 && (
            <StockDetailPage
              symbol={selectedStock}
              onNavigateToFundamental={handleSelectFundamentalStock}
            />
          )}

          {/* Tab 3: Fundamental Overview */}
          {currentTab === 3 && (
            <FundamentalDashboardPage
              onSelectStock={handleSelectFundamentalStock}
              onNavigateToScreener={() => setCurrentTab(4)}
            />
          )}

          {/* Tab 4: Fundamental Screener */}
          {currentTab === 4 && (
            <FundamentalScreenerPage
              onSelectStock={handleSelectFundamentalStock}
            />
          )}

          {/* Tab 5: Fundamental Stock Detail (with Embedded News & Catalysts) */}
          {currentTab === 5 && (
            <StockFundamentalDetailPage
              symbol={selectedStock}
              onSelectStock={handleSelectFundamentalStock}
              onNavigateToTechnical={handleSelectTechnicalStock}
            />
          )}

          {/* Tab 6: News & Market Intelligence Dashboard */}
          {currentTab === 6 && (
            <NewsDashboardPage
              onSelectStock={handleSelectFundamentalStock}
            />
          )}

          {/* Tab 7: Ownership & Institutional Money Flow */}
          {currentTab === 7 && (
            <OwnershipDashboardContainer
              onSelectStock={handleSelectOwnershipStock}
            />
          )}

          {/* Tab 15: Market Environment & Momentum Dashboard (Default Landing) */}
          {currentTab === 15 && (
            <MarketEnvironmentPage
              userName={auth?.user?.firstName || auth?.user?.username || 'Trader'}
              onOpenScreener={() => setCurrentTab(14)}
            />
          )}

          {/* Tab 8: Watchlist */}
          {currentTab === 8 && <WatchlistPage />}

          {/* Tab 9: Quad-Factor Research Matrix (Technical + Fundamental + News + Ownership) */}
          {currentTab === 9 && (
            <QuadFactorResearchPage
              onSelectStock={handleSelectOwnershipStock}
            />
          )}

          {/* Tab 10: Tri-Factor Research Matrix (Technical + Fundamental + News) */}
          {currentTab === 10 && (
            <TriFactorResearchPage
              onSelectTechnicalStock={handleSelectTechnicalStock}
              onSelectFundamentalStock={handleSelectFundamentalStock}
              onSelectNewsStock={handleSelectNewsStock}
            />
          )}

          {/* Tab 11: Combined 2x2 Research Engine */}
          {currentTab === 11 && (
            <CombinedResearchPage
              onSelectTechnicalStock={handleSelectTechnicalStock}
              onSelectFundamentalStock={handleSelectFundamentalStock}
            />
          )}

          {/* Tab 12: Volume & Liquidity */}
          {currentTab === 12 && (
            <VolumeLiquidityPage
              candidates={candidates}
            />
          )}

          {/* Tab 13: Strategy Settings */}
          {currentTab === 13 && (
            <StrategyConfigPage themeMode={themeMode} onChangeTheme={handleChangeTheme} />
          )}

          {/* Tab 14: Custom Swing Scanner */}
          {currentTab === 14 && (
            <CustomScanPage />
          )}

          {/* Tab 16: Brainstorm & Trading Playbook */}
          {currentTab === 16 && (
            <BrainstormPage />
          )}
        </Box>

        {/* Global Search Full-Screen Quick Chart Modal */}
        <Dialog
          open={Boolean(globalChartStock)}
          onClose={() => setGlobalChartStock(null)}
          fullScreen
        >
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 0.75, py: 0.75, px: { xs: 1.25, sm: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="subtitle1" fontWeight={700}>
                {globalChartStock?.symbol} {globalChartStock?.companyName ? `(${globalChartStock.companyName})` : ''}
              </Typography>
              {globalChartStock?.sector && (
                <Chip
                  size="small"
                  label={globalChartStock.sector}
                  sx={{
                    height: 20,
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    bgcolor: 'rgba(56, 189, 248, 0.14)',
                    color: '#38BDF8',
                    border: '1px solid rgba(56, 189, 248, 0.35)',
                  }}
                />
              )}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
              {globalChartData.length > 0 && (() => {
                const avg30 = calcChartAvgVol30(globalChartData);
                const rvol10 = Math.round(avg30 * 0.1);
                return (
                  <Typography variant="caption" sx={{ color: '#94A3B8', mr: 0.5 }}>
                    30D Avg = <strong style={{ color: '#00C2FF' }}>{formatVolume(avg30)}</strong>
                    {' • '}
                    RVOL (10%) = <strong style={{ color: '#00E5A3' }}>{formatVolume(rvol10)}</strong>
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
              <Button
                size="small"
                variant="outlined"
                startIcon={<BookmarkAddIcon />}
                onClick={handleOpenGlobalWatchlist}
                sx={{
                  textTransform: 'none',
                  fontWeight: 700,
                  fontSize: '0.75rem',
                  color: '#10B981',
                  borderColor: 'rgba(16, 185, 129, 0.45)',
                  bgcolor: 'rgba(16, 185, 129, 0.08)',
                }}
              >
                Add to Watchlist
              </Button>
              <Menu anchorEl={wlAnchor} open={Boolean(wlAnchor)} onClose={() => setWlAnchor(null)}>
                {wlCategories.map((cat) => (
                  <MenuItem key={cat.id} onClick={() => handleAddGlobalToWatchlist(cat.id)}>
                    {cat.name}
                  </MenuItem>
                ))}
              </Menu>
              <IconButton onClick={() => setGlobalChartStock(null)} sx={{ color: '#94A3B8' }}>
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
            {globalChartLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '70vh' }}>
                <CircularProgress />
              </Box>
            ) : (
              <VolumeCandleChart
                data={globalChartData}
                priceHeight={
                  typeof window !== 'undefined'
                    ? window.innerWidth < 600
                      ? Math.max(230, window.innerHeight - 310)
                      : Math.max(320, window.innerHeight - 280)
                    : 440
                }
                volumeHeight={typeof window !== 'undefined' && window.innerWidth < 600 ? 80 : 95}
                interval={globalChartInterval}
                onIntervalChange={(tf) => openGlobalChart(globalChartStock, tf)}
              />
            )}
          </DialogContent>
        </Dialog>
      </Box>
      )}
      <Snackbar
        open={Boolean(notification)}
        autoHideDuration={7000}
        onClose={() => setNotification(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setNotification(null)}
          severity={typeof notification === 'object' ? notification?.severity || 'info' : 'info'}
          variant="filled"
          action={
            <Button color="inherit" size="small" onClick={() => window.location.reload()} sx={{ fontWeight: 700 }}>
              Refresh
            </Button>
          }
          sx={{ width: '100%', boxShadow: 6, fontWeight: 600 }}
        >
          {typeof notification === 'object' ? notification?.message : notification}
        </Alert>
      </Snackbar>
    </ThemeProvider>
  );
};

export default App;


