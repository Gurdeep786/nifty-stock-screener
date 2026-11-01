import React from 'react';
import { Chip, Tooltip } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import LayersIcon from '@mui/icons-material/Layers';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import BlockIcon from '@mui/icons-material/Block';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';

export const TriFactorMatrixBadge = ({ alignment = 'MIXED_EVIDENCE', size = 'small' }) => {
  let label = 'Mixed Evidence';
  let color = '#94a3b8';
  let bgColor = 'rgba(148, 163, 184, 0.15)';
  let borderColor = 'rgba(148, 163, 184, 0.3)';
  let icon = <HelpOutlineIcon sx={{ fontSize: 16 }} />;
  let tooltip = 'Technical, Fundamental, and News signals are neutral or conflicting.';

  if (alignment === 'TRIPLE_BULLISH_ALIGNMENT') {
    label = 'Triple Expansion';
    color = '#10b981';
    bgColor = 'rgba(16, 185, 129, 0.18)';
    borderColor = 'rgba(16, 185, 129, 0.45)';
    icon = <CheckCircleIcon sx={{ fontSize: 16 }} />;
    tooltip = 'Highest conviction: Bullish trend, strong fundamentals, and positive news catalyst.';
  } else if (alignment === 'TRIPLE_BEARISH_ALIGNMENT') {
    label = 'Triple Breakdown';
    color = '#ef4444';
    bgColor = 'rgba(239, 68, 68, 0.18)';
    borderColor = 'rgba(239, 68, 68, 0.45)';
    icon = <BlockIcon sx={{ fontSize: 16 }} />;
    tooltip = 'High risk: Downtrend, deteriorating balance sheet, and negative news headwinds.';
  } else if (alignment === 'SPECULATIVE_MOMENTUM_DIVERGENCE') {
    label = 'Speculative Momentum';
    color = '#f59e0b';
    bgColor = 'rgba(245, 158, 11, 0.18)';
    borderColor = 'rgba(245, 158, 11, 0.45)';
    icon = <WarningAmberIcon sx={{ fontSize: 16 }} />;
    tooltip = 'Technical momentum surge unbacked by underlying fundamentals or news quality.';
  } else if (alignment === 'VALUE_CONSOLIDATION') {
    label = 'Value Accumulation';
    color = '#38bdf8';
    bgColor = 'rgba(56, 189, 248, 0.18)';
    borderColor = 'rgba(56, 189, 248, 0.45)';
    icon = <LayersIcon sx={{ fontSize: 16 }} />;
    tooltip = 'Sound fundamental business trading in technical basing / consolidation.';
  } else if (alignment === 'CONTRARIAN_CATALYST') {
    label = 'Catalyst Reversal';
    color = '#a855f7';
    bgColor = 'rgba(168, 85, 247, 0.18)';
    borderColor = 'rgba(168, 85, 247, 0.45)';
    icon = <AutoFixHighIcon sx={{ fontSize: 16 }} />;
    tooltip = 'Significant positive breaking news catalyst during technical pullback or base.';
  }

  return (
    <Tooltip title={tooltip} arrow>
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

export default TriFactorMatrixBadge;

