import React from 'react';
import { Chip } from '@mui/material';

export const TrendPill = ({ trend }) => {
  if (!trend) return <Chip label="N/A" size="small" variant="outlined" />;

  let color = 'default';
  let bg = '#1E293B';
  let textColor = '#94A3B8';

  if (trend.includes('STRONG_BULLISH')) {
    bg = 'rgba(16, 185, 129, 0.2)';
    textColor = '#34D399';
  } else if (trend.includes('BULLISH')) {
    bg = 'rgba(16, 185, 129, 0.12)';
    textColor = '#6EE7B7';
  } else if (trend.includes('STRONG_BEARISH')) {
    bg = 'rgba(239, 68, 68, 0.2)';
    textColor = '#F87171';
  } else if (trend.includes('BEARISH')) {
    bg = 'rgba(239, 68, 68, 0.12)';
    textColor = '#FCA5A5';
  } else {
    bg = 'rgba(148, 163, 184, 0.12)';
    textColor = '#CBD5E1';
  }

  const label = trend.replace(/_/g, ' ');

  return (
    <Chip
      label={label}
      size="small"
      sx={{
        backgroundColor: bg,
        color: textColor,
        border: `1px solid ${textColor}33`,
        fontWeight: 600,
        fontSize: '0.8rem',
        height: 24,
      }}
    />
  );
};

