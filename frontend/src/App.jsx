import React, { useState, useEffect } from 'react';
import { ThemeProvider, CssBaseline, Box, Alert, Snackbar } from '@mui/material';
import { theme } from './theme';
import { Navbar } from './components/Navbar';
import { OverviewPage } from './pages/OverviewPage';
import { ScreenerPage } from './pages/ScreenerPage';
import { StockDetailPage } from './pages/StockDetailPage';
import { VolumeLiquidityPage } from './pages/VolumeLiquidityPage';
import { StrategyConfigPage } from './pages/StrategyConfigPage';
import { CustomScanPage } from './pages/CustomScanPage';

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
import { CombinedOpportunityPage } from './combined/pages/CombinedOpportunityPage';

import { discoveryApi } from './api/client';

export const App = () => {
  const [currentTab, setCurrentTab] = useState(0);
  const [selectedStock, setSelectedStock] = useState('RELIANCE');
  const [candidates, setCandidates] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [notification, setNotification] = useState(null);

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
    loadCandidates();
  }, []);

  const handleScan = async () => {
    setIsScanning(true);
    try {
      const scanRes = await discoveryApi.runScan('SWING');
      setNotification(`Scan complete! Scanned: ${scanRes.total_scanned}, Selected: ${scanRes.total_selected}`);
      await loadCandidates();
    } catch (e) {
      setNotification(`Scan failed: ${e.message}`);
    } finally {
      setIsScanning(false);
    }
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const syncRes = await discoveryApi.syncUniverse();
      setNotification(`Universe synced! ${syncRes.added} added, ${syncRes.updated} active.`);
    } catch (e) {
      setNotification(`Universe sync failed: ${e.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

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

  // Global Search -> Navigates to appropriate detail view
  const handleGlobalSearch = (symbol) => {
    setSelectedStock(symbol);
    if (currentTab >= 3 && currentTab <= 9) {
      setCurrentTab(5);
    } else {
      setCurrentTab(2);
    }
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
        <Navbar
          currentTab={currentTab}
          onTabChange={setCurrentTab}
          onScan={handleScan}
          onSync={handleSync}
          isScanning={isScanning}
          isSyncing={isSyncing}
          onGlobalSearch={handleGlobalSearch}
        />

        <Box sx={{ flex: 1 }}>
          {/* Tab 0: Technical Overview */}
          {currentTab === 0 && (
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

          {/* Tab 8: Part 6 Combined AI Filtering & Opportunity Engine */}
          {currentTab === 8 && (
            <CombinedOpportunityPage
              onSelectStock={handleSelectOwnershipStock}
            />
          )}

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
            <StrategyConfigPage />
          )}

          {/* Tab 14: Custom Swing Scanner */}
          {currentTab === 14 && (
            <CustomScanPage />
          )}
        </Box>

        <Snackbar
          open={Boolean(notification)}
          autoHideDuration={5000}
          onClose={() => setNotification(null)}
          message={notification}
        />
      </Box>
    </ThemeProvider>
  );
};

export default App;


