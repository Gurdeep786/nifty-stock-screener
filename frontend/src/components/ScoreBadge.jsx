import React from 'react';
import { Chip, Box, Typography } from '@mui/material';

export const ScoreBadge = ({ score, type = 'opportunity', label }) => {
  if (score === null || score === undefined) return null;

  let bg = '#334155';
  let color = '#F8FAFC';

  if (type === 'opportunity') {
    if (score >= 80) bg = '#059669'; // High emerald
    else if (score >= 65) bg = '#0284C7'; // Blue
    else if (score >= 50) bg = '#D97706'; // Amber
    else bg = '#DC2626'; // Red
  } else if (type === 'risk') {
    // For risk: High score = Danger!
    if (score >= 70) bg = '#DC2626';
    else if (score >= 50) bg = '#D97706';
    else bg = '#059669';
  } else if (type === 'confidence') {
    if (score >= 80) bg = '#2563EB';
    else if (score >= 50) bg = '#D97706';
    else bg = '#DC2626';
  }

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
      {label && <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.85rem' }}>{label}:</Typography>}
      <Chip
        label={`${Math.round(score)}`}
        size="small"
        sx={{
          backgroundColor: bg,
          color: color,
          fontWeight: 700,
          fontSize: '0.825rem',
          height: 24,
          minWidth: 36,
        }}
      />
    </Box>
  );
};

