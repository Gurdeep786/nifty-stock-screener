import React, { useState } from 'react';
import { Box, Tabs, Tab, Paper } from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import PublicIcon from '@mui/icons-material/Public';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import ShieldIcon from '@mui/icons-material/Shield';

import OwnershipOverviewDashboard from './OwnershipOverviewDashboard';
import ForeignMoneyFlowPage from './ForeignMoneyFlowPage';
import DomesticMoneyFlowPage from './DomesticMoneyFlowPage';
import PromoterPledgeMonitorPage from './PromoterPledgeMonitorPage';

export const OwnershipDashboardContainer = ({ onSelectStock }) => {
  const [subTab, setSubTab] = useState(0);

  return (
    <Box sx={{ width: '100%' }}>
      {/* Sub navigation bar */}
      <Paper
        elevation={0}
        sx={{
          px: { xs: 1, sm: 3 },
          pt: 1,
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          backgroundColor: '#0F172A'
        }}
      >
        <Tabs
          value={subTab}
          onChange={(e, val) => setSubTab(val)}
          indicatorColor="primary"
          textColor="primary"
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            minHeight: 44,
            '& .MuiTab-root': {
              minHeight: 44,
              fontSize: '0.8rem',
              fontWeight: 600,
              textTransform: 'none',
              py: 0
            }
          }}
        >
          <Tab icon={<DashboardIcon fontSize="small" />} iconPosition="start" label="Overview & Market Flows" />
          <Tab icon={<PublicIcon fontSize="small" />} iconPosition="start" label="Foreign Flows (FII/FPI)" />
          <Tab icon={<AccountBalanceIcon fontSize="small" />} iconPosition="start" label="Domestic Flows (DII & MFs)" />
          <Tab icon={<ShieldIcon fontSize="small" />} iconPosition="start" label="Promoter Holding & Pledge Monitor" />
        </Tabs>
      </Paper>

      {/* Subtab Content */}
      <Box sx={{ py: 1 }}>
        {subTab === 0 && <OwnershipOverviewDashboard onSelectStock={onSelectStock} />}
        {subTab === 1 && <ForeignMoneyFlowPage onSelectStock={onSelectStock} />}
        {subTab === 2 && <DomesticMoneyFlowPage onSelectStock={onSelectStock} />}
        {subTab === 3 && <PromoterPledgeMonitorPage onSelectStock={onSelectStock} />}
      </Box>
    </Box>
  );
};

export default OwnershipDashboardContainer;

