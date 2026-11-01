import React from 'react';
import { Chip } from '@mui/material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import WarningIcon from '@mui/icons-material/Warning';
import VerifiedIcon from '@mui/icons-material/Verified';
import PublicIcon from '@mui/icons-material/Public';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';

export const OwnershipSignalBadge = ({ signal, size = 'small' }) => {
  if (!signal) return null;

  let label = signal.replace(/_/g, ' ');
  let color = 'default';
  let icon = null;

  switch (signal) {
    case 'FOREIGN_ACCUMULATION':
      label = 'Foreign Inflow (FII Accumulation)';
      color = 'success';
      icon = <PublicIcon fontSize="inherit" />;
      break;
    case 'FOREIGN_EXIT_ALERT':
      label = 'Foreign Exit Warning';
      color = 'error';
      icon = <TrendingDownIcon fontSize="inherit" />;
      break;
    case 'DOMESTIC_ACCUMULATION':
      label = 'DII / MF Inflow';
      color = 'info';
      icon = <AccountBalanceIcon fontSize="inherit" />;
      break;
    case 'INSTITUTIONAL_EXPANSION':
      label = 'Dual Institutional Expansion';
      color = 'success';
      icon = <VerifiedIcon fontSize="inherit" />;
      break;
    case 'PROMOTER_CONFIDENCE_IMPROVING':
      label = 'Promoter Buying (Confidence)';
      color = 'primary';
      icon = <TrendingUpIcon fontSize="inherit" />;
      break;
    case 'PROMOTER_STAKE_DECREASING':
      label = 'Promoter Selling';
      color = 'warning';
      icon = <TrendingDownIcon fontSize="inherit" />;
      break;
    case 'CRITICAL_PLEDGE_RISK':
      label = 'Critical Pledge Alert';
      color = 'error';
      icon = <WarningIcon fontSize="inherit" />;
      break;
    case 'RETAIL_ABSORBING_INSTITUTIONAL_EXIT':
      label = 'Retail Absorbing Institutional Selloff';
      color = 'warning';
      icon = <WarningIcon fontSize="inherit" />;
      break;
    default:
      label = signal.replace(/_/g, ' ');
  }

  return (
    <Chip
      size={size}
      label={label}
      color={color}
      icon={icon}
      variant="outlined"
      sx={{
        fontWeight: 600,
        fontSize: size === 'small' ? '0.72rem' : '0.8rem',
        textTransform: 'capitalize'
      }}
    />
  );
};

export default OwnershipSignalBadge;

