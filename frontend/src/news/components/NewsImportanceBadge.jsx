import React from 'react';
import { Chip, Box, Typography } from '@mui/material';
import FlashOnIcon from '@mui/icons-material/FlashOn';
import AccessTimeIcon from '@mui/icons-material/AccessTime';

export const NewsImportanceBadge = ({ importance = 50, freshness = 'DEVELOPING', size = 'small' }) => {
  const isBreaking = freshness === 'BREAKING';

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
      {isBreaking && (
        <Chip
          icon={<FlashOnIcon sx={{ fontSize: 14, color: '#ef4444' }} />}
          label="BREAKING"
          size={size}
          sx={{
            fontWeight: 800,
            fontSize: '0.78rem',
            color: '#ef4444',
            bgcolor: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            height: 24
          }}
        />
      )}
      <Chip
        label={`Imp: ${Math.round(importance)}/100`}
        size={size}
        sx={{
          fontWeight: 600,
          fontSize: '0.78rem',
          bgcolor: importance >= 75 ? 'rgba(245, 158, 11, 0.15)' : 'rgba(255, 255, 255, 0.05)',
          color: importance >= 75 ? '#f59e0b' : 'text.secondary',
          border: '1px solid',
          borderColor: importance >= 75 ? 'rgba(245, 158, 11, 0.3)' : 'rgba(255, 255, 255, 0.1)',
          height: 24
        }}
      />
    </Box>
  );
};

export default NewsImportanceBadge;

