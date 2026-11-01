import React from 'react';
import { Chip, Tooltip } from '@mui/material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import RemoveIcon from '@mui/icons-material/Remove';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';

export const NewsSentimentBadge = ({ sentiment = 'NEUTRAL', score = 0.0, size = 'small' }) => {
  const sent = (sentiment || 'NEUTRAL').toUpperCase();

  let color = '#94a3b8';
  let bgColor = 'rgba(148, 163, 184, 0.12)';
  let borderColor = 'rgba(148, 163, 184, 0.3)';
  let icon = <RemoveIcon sx={{ fontSize: 16 }} />;
  let label = 'Neutral';

  if (sent === 'POSITIVE' || sent === 'VERY_POSITIVE') {
    color = '#10b981';
    bgColor = 'rgba(16, 185, 129, 0.15)';
    borderColor = 'rgba(16, 185, 129, 0.4)';
    icon = <TrendingUpIcon sx={{ fontSize: 16 }} />;
    label = sent === 'VERY_POSITIVE' ? 'Very Bullish' : 'Bullish News';
  } else if (sent === 'NEGATIVE' || sent === 'VERY_NEGATIVE') {
    color = '#ef4444';
    bgColor = 'rgba(239, 68, 68, 0.15)';
    borderColor = 'rgba(239, 68, 68, 0.4)';
    icon = <TrendingDownIcon sx={{ fontSize: 16 }} />;
    label = sent === 'VERY_NEGATIVE' ? 'High Risk' : 'Bearish News';
  } else if (sent === 'MIXED') {
    color = '#f59e0b';
    bgColor = 'rgba(245, 158, 11, 0.15)';
    borderColor = 'rgba(245, 158, 11, 0.4)';
    icon = <CompareArrowsIcon sx={{ fontSize: 16 }} />;
    label = 'Mixed Evidence';
  } else if (sent === 'UNCERTAIN') {
    color = '#8b5cf6';
    bgColor = 'rgba(139, 92, 246, 0.15)';
    borderColor = 'rgba(139, 92, 246, 0.4)';
    icon = <HelpOutlineIcon sx={{ fontSize: 16 }} />;
    label = 'Uncertain Impact';
  }

  const tooltipText = `Sentiment: ${sent} (Score: ${score !== undefined ? Number(score).toFixed(2) : '0.00'})`;

  return (
    <Tooltip title={tooltipText} arrow>
      <Chip
        icon={icon}
        label={label}
        size={size}
        sx={{
          fontWeight: 700,
          color,
          bgcolor: bgColor,
          borderColor,
          border: '1px solid',
          '& .MuiChip-icon': { color }
        }}
      />
    </Tooltip>
  );
};

export default NewsSentimentBadge;

