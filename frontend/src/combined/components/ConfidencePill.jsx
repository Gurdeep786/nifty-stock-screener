import React from 'react';
import { Chip, Tooltip } from '@mui/material';
import VerifiedIcon from '@mui/icons-material/Verified';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';

export const ConfidencePill = ({ confidenceScore = 0, confidenceCategory = 'MEDIUM', completenessPct = 0, size = 'small' }) => {
  const conf = Number(confidenceScore || 0);
  const comp = Number(completenessPct || 0);

  let color = 'default';
  let icon = <InfoOutlinedIcon fontSize="inherit" />;

  switch (confidenceCategory) {
    case 'HIGH':
      color = 'success';
      icon = <VerifiedIcon fontSize="inherit" />;
      break;
    case 'MEDIUM':
      color = 'info';
      icon = <InfoOutlinedIcon fontSize="inherit" />;
      break;
    case 'LOW':
      color = 'warning';
      icon = <HelpOutlineIcon fontSize="inherit" />;
      break;
    case 'INSUFFICIENT':
      color = 'default';
      icon = <HelpOutlineIcon fontSize="inherit" />;
      break;
    default:
      color = 'default';
  }

  const tooltipTitle = `Data Confidence: ${conf.toFixed(0)}% (Completeness: ${comp.toFixed(0)}%)`;

  return (
    <Tooltip title={tooltipTitle} arrow>
      <Chip
        size={size}
        icon={icon}
        label={`${confidenceCategory} (${conf.toFixed(0)}%)`}
        color={color}
        variant="outlined"
        sx={{
          fontWeight: 600,
          fontSize: size === 'small' ? '0.78rem' : '0.85rem',
          textTransform: 'capitalize'
        }}
      />
    </Tooltip>
  );
};

export default ConfidencePill;

