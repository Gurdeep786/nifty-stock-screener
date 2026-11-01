import React from 'react';
import { Box, Typography, Chip } from '@mui/material';

const CATEGORY_COLORS = {
  STRONG: { bg: 'rgba(16, 185, 129, 0.15)', text: '#10b981', border: '#10b981' },
  GOOD: { bg: 'rgba(6, 182, 212, 0.15)', text: '#06b6d4', border: '#06b6d4' },
  NEUTRAL: { bg: 'rgba(245, 158, 11, 0.15)', text: '#f59e0b', border: '#f59e0b' },
  WEAK: { bg: 'rgba(249, 115, 22, 0.15)', text: '#f97316', border: '#f97316' },
  VERY_WEAK: { bg: 'rgba(239, 68, 68, 0.15)', text: '#ef4444', border: '#ef4444' },
  INSUFFICIENT_DATA: { bg: 'rgba(107, 114, 128, 0.15)', text: '#9ca3af', border: '#6b7280' },
};

export const FundamentalScoreBadge = ({ score, category = 'NEUTRAL', size = 'medium' }) => {
  const config = CATEGORY_COLORS[category] || CATEGORY_COLORS.NEUTRAL;
  const isLarge = size === 'large';

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
      {score !== undefined && score !== null && (
        <Box
          sx={{
            px: isLarge ? 1.5 : 1,
            py: isLarge ? 0.75 : 0.25,
            borderRadius: 1.5,
            bgcolor: config.bg,
            border: `1px solid ${config.border}`,
            color: config.text,
            fontWeight: 700,
            fontSize: isLarge ? '1.25rem' : '0.875rem',
            fontFamily: 'monospace',
          }}
        >
          {score.toFixed(1)}
        </Box>
      )}
      <Chip
        label={category.replace('_', ' ')}
        size={isLarge ? 'medium' : 'small'}
        sx={{
          bgcolor: config.bg,
          color: config.text,
          border: `1px solid ${config.border}`,
          fontWeight: 600,
          fontSize: isLarge ? '0.85rem' : '0.75rem',
        }}
      />
    </Box>
  );
};

export default FundamentalScoreBadge;

