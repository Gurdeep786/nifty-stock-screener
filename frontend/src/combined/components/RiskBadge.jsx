import React from 'react';
import { Chip, Tooltip, Box, Typography } from '@mui/material';
import ShieldIcon from '@mui/icons-material/Shield';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';

export const RiskBadge = ({ riskScore = 0, riskCategory = 'MODERATE', size = 'small' }) => {
  const num = Number(riskScore || 0);

  let color = 'default';
  let icon = <ShieldIcon fontSize="inherit" />;
  let label = `${riskCategory.replace('_', ' ')} (${num.toFixed(0)})`;

  switch (riskCategory) {
    case 'LOW':
      color = 'success';
      icon = <CheckCircleOutlineIcon fontSize="inherit" />;
      break;
    case 'MODERATE':
      color = 'warning';
      icon = <ShieldIcon fontSize="inherit" />;
      break;
    case 'HIGH':
      color = 'error';
      icon = <WarningAmberIcon fontSize="inherit" />;
      break;
    case 'VERY_HIGH':
      color = 'error';
      icon = <ErrorOutlineIcon fontSize="inherit" />;
      break;
    default:
      color = 'default';
  }

  return (
    <Tooltip title={`Independent Multi-Dimensional Risk Score: ${num.toFixed(1)}/100`} arrow>
      <Chip
        size={size}
        icon={icon}
        label={label}
        color={color}
        variant={riskCategory === 'VERY_HIGH' ? 'filled' : 'outlined'}
        sx={{
          fontWeight: 700,
          fontSize: size === 'small' ? '0.78rem' : '0.85rem',
          textTransform: 'capitalize',
          ...(riskCategory === 'VERY_HIGH' && {
            bgcolor: '#ef4444',
            color: '#fff',
            fontWeight: 800,
            boxShadow: '0 0 10px rgba(239, 68, 68, 0.4)'
          })
        }}
      />
    </Tooltip>
  );
};

export default RiskBadge;

