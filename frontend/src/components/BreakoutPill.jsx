import React from 'react';
import { Chip } from '@mui/material';

export const BreakoutPill = ({ status }) => {
  if (!status) return null;

  let bg = '#1E293B';
  let textColor = '#94A3B8';

  if (status === 'CONFIRMED_BREAKOUT') {
    bg = 'rgba(245, 158, 11, 0.25)';
    textColor = '#FBBF24';
  } else if (status === 'BREAKOUT_CANDIDATE') {
    bg = 'rgba(245, 158, 11, 0.12)';
    textColor = '#FCD34D';
  } else if (status === 'APPROACHING') {
    bg = 'rgba(59, 130, 246, 0.15)';
    textColor = '#60A5FA';
  } else if (status === 'FAILED_BREAKOUT') {
    bg = 'rgba(239, 68, 68, 0.2)';
    textColor = '#F87171';
  } else if (status.includes('BREAKDOWN')) {
    bg = 'rgba(239, 68, 68, 0.15)';
    textColor = '#FCA5A5';
  }

  const label = status.replace(/_/g, ' ');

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

