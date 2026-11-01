import React from 'react';
import { Chip, Box, Typography } from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';

export const CombinedScoreBadge = ({ score, classification, size = 'medium' }) => {
  if (score === null || score === undefined || classification === 'INSUFFICIENT_EVIDENCE') {
    return (
      <Chip
        size={size}
        icon={<HelpOutlineIcon />}
        label="Insufficient Data"
        variant="outlined"
        color="default"
        sx={{ fontSize: size === 'small' ? '0.78rem' : '0.85rem', fontWeight: 600 }}
      />
    );
  }

  const num = Number(score);
  let color = 'default';
  let icon = <RemoveCircleOutlineIcon />;
  let label = `${num.toFixed(1)}/100`;

  if (classification === 'BULLISH' || num >= 65) {
    color = 'success';
    icon = <AutoAwesomeIcon />;
  } else if (classification === 'BEARISH' || num <= 40) {
    color = 'error';
    icon = <TrendingDownIcon />;
  }

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      <Chip
        size={size}
        icon={icon}
        label={label}
        color={color}
        sx={{
          fontWeight: 700,
          fontSize: size === 'small' ? '0.8rem' : '0.875rem',
          ...(color === 'success' && {
            boxShadow: '0 0 8px rgba(16, 185, 129, 0.3)',
            border: '1px solid #10b981'
          }),
          ...(color === 'error' && {
            boxShadow: '0 0 8px rgba(239, 68, 68, 0.3)',
            border: '1px solid #ef4444'
          })
        }}
      />
    </Box>
  );
};

export default CombinedScoreBadge;

