import React from 'react';
import { Chip } from '@mui/material';

const MATRIX_CONFIG = {
  TECHNICALLY_STRONG_FUNDAMENTALLY_STRONG: {
    label: 'Tech Strong + Fund Strong',
    color: '#10b981',
    bg: 'rgba(16, 185, 129, 0.15)',
    border: '#10b981',
  },
  TECHNICALLY_STRONG_FUNDAMENTALLY_WEAK: {
    label: 'Tech Strong + Fund Weak',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.15)',
    border: '#f59e0b',
  },
  TECHNICALLY_WEAK_FUNDAMENTALLY_STRONG: {
    label: 'Tech Weak + Fund Strong',
    color: '#3b82f6',
    bg: 'rgba(59, 130, 246, 0.15)',
    border: '#3b82f6',
  },
  TECHNICALLY_WEAK_FUNDAMENTALLY_WEAK: {
    label: 'Tech Weak + Fund Weak',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.15)',
    border: '#ef4444',
  },
  MIXED_SIGNAL: {
    label: 'Mixed Signal',
    color: '#a855f7',
    bg: 'rgba(168, 85, 247, 0.15)',
    border: '#a855f7',
  },
  INSUFFICIENT_DATA: {
    label: 'Insufficient Data',
    color: '#9ca3af',
    bg: 'rgba(156, 163, 175, 0.15)',
    border: '#6b7280',
  },
};

export const CombinedMatrixPill = ({ category, size = 'small' }) => {
  const conf = MATRIX_CONFIG[category] || MATRIX_CONFIG.MIXED_SIGNAL;

  return (
    <Chip
      label={conf.label}
      size={size}
      sx={{
        bgcolor: conf.bg,
        color: conf.color,
        border: `1px solid ${conf.border}`,
        fontWeight: 600,
        fontSize: size === 'medium' ? '0.85rem' : '0.75rem',
      }}
    />
  );
};

export default CombinedMatrixPill;

