import React from 'react';
import { Chip, Box, Typography, Tooltip } from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import DangerousIcon from '@mui/icons-material/Dangerous';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';

export const QuadFactorBadge = ({ alignment, convictionScore, size = 'medium' }) => {
  if (!alignment) return null;

  let label = alignment.replace(/_/g, ' ');
  let color = 'default';
  let icon = null;
  let tooltipText = '';

  switch (alignment) {
    case 'QUAD_FACTOR_BULLISH_CONVERGENCE':
      label = 'Quad-Factor Bullish Convergence';
      color = 'success';
      icon = <AutoAwesomeIcon fontSize="small" />;
      tooltipText = 'All 4 pillars (Technical, Fundamental, News Sentiment, and Institutional Flow) are bullishly aligned with high conviction.';
      break;
    case 'QUAD_FACTOR_BEARISH_DIVERGENCE':
      label = 'Quad-Factor Bearish Divergence';
      color = 'error';
      icon = <DangerousIcon fontSize="small" />;
      tooltipText = 'All pillars show institutional distribution, deteriorating fundamentals, and bearish signals.';
      break;
    case 'INSTITUTIONAL_FUNDAMENTAL_ACCUMULATION':
      label = 'Fundamental & Institutional Accumulation';
      color = 'info';
      icon = <TrendingUpIcon fontSize="small" />;
      tooltipText = 'Solid fundamental health with active foreign and domestic institutional money inflow.';
      break;
    case 'TECHNICAL_BREAKOUT_WITH_INSTITUTIONAL_FLOW':
      label = 'Technical Breakout + Smart Money';
      color = 'primary';
      icon = <ShowChartIcon fontSize="small" />;
      tooltipText = 'Price momentum supported by institutional accumulation.';
      break;
    case 'SPECULATIVE_RETAIL_RUN':
      label = 'Speculative / Retail Run';
      color = 'warning';
      icon = <WarningAmberIcon fontSize="small" />;
      tooltipText = 'Price or retail activity is rising while institutional smart money is exiting.';
      break;
    case 'NEUTRAL_MIXED':
    default:
      label = 'Mixed / Neutral Alignment';
      color = 'default';
      tooltipText = 'Mixed signals across technical, fundamental, news, and institutional factors.';
      break;
  }

  return (
    <Tooltip title={tooltipText} arrow>
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
        <Chip
          size={size}
          label={label}
          color={color}
          icon={icon}
          sx={{
            fontWeight: 700,
            fontSize: size === 'small' ? '0.72rem' : '0.82rem',
            ...(alignment === 'QUAD_FACTOR_BULLISH_CONVERGENCE' && {
              boxShadow: '0 0 10px rgba(16, 185, 129, 0.4)',
              border: '1px solid #10b981'
            }),
            ...(alignment === 'QUAD_FACTOR_BEARISH_DIVERGENCE' && {
              boxShadow: '0 0 10px rgba(239, 68, 68, 0.4)',
              border: '1px solid #ef4444'
            })
          }}
        />
        {convictionScore !== undefined && convictionScore !== null && (
          <Typography variant="caption" fontWeight={700} sx={{ color: color === 'success' ? '#10b981' : color === 'error' ? '#ef4444' : 'text.secondary' }}>
            {convictionScore}/100
          </Typography>
        )}
      </Box>
    </Tooltip>
  );
};

export default QuadFactorBadge;

