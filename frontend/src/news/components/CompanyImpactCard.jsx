import React from 'react';
import { Paper, Box, Typography, Chip, Stack, Button } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import RemoveIcon from '@mui/icons-material/Remove';

export const CompanyImpactCard = ({ mapping, onSelectStock }) => {
  if (!mapping) return null;

  const isPos = mapping.impact_direction.includes('POSITIVE');
  const isNeg = mapping.impact_direction.includes('NEGATIVE');

  const color = isPos ? '#10b981' : (isNeg ? '#ef4444' : '#94a3b8');
  const bg = isPos ? 'rgba(16, 185, 129, 0.08)' : (isNeg ? 'rgba(239, 68, 68, 0.08)' : 'rgba(255, 255, 255, 0.03)');

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        bgcolor: bg,
        borderColor: isPos ? 'rgba(16, 185, 129, 0.3)' : (isNeg ? 'rgba(239, 68, 68, 0.3)' : 'rgba(255, 255, 255, 0.1)'),
        borderRadius: 2
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle1" fontWeight={800} color="primary.main">
              {mapping.symbol}
            </Typography>
            <Chip
              label={mapping.relationship_type.replace('_', ' ')}
              size="small"
              sx={{ fontSize: '0.78rem', height: 24, fontWeight: 700 }}
            />
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.85rem' }}>
            {mapping.company_name || mapping.symbol}
          </Typography>
        </Box>

        <Chip
          icon={isPos ? <TrendingUpIcon /> : (isNeg ? <TrendingDownIcon /> : <RemoveIcon />)}
          label={mapping.impact_direction.replace('_', ' ')}
          size="small"
          sx={{
            fontWeight: 700,
            color,
            bgcolor: 'transparent',
            border: `1px solid ${color}`,
            '& .MuiChip-icon': { color }
          }}
        />
      </Box>

      {mapping.transmission_channel && (
        <Box sx={{ mb: 1 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
            Transmission Channel: <span style={{ color: '#fff' }}>{mapping.transmission_channel}</span>
          </Typography>
        </Box>
      )}

      <Typography variant="body2" sx={{ color: 'text.primary', fontSize: '0.925rem', lineHeight: 1.5, mb: 1.5 }}>
        {mapping.reasoning}
      </Typography>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.85rem' }}>
          Confidence: <strong>{Math.round(mapping.confidence)}%</strong> • Horizon: <strong>{mapping.expected_duration}</strong>
        </Typography>

        {onSelectStock && (
          <Button
            size="small"
            variant="text"
            endIcon={<ArrowForwardIcon sx={{ fontSize: 16 }} />}
            onClick={() => onSelectStock(mapping.symbol)}
            sx={{ textTransform: 'none', fontSize: '0.85rem', p: 0 }}
          >
            Inspect Stock
          </Button>
        )}
      </Box>
    </Paper>
  );
};

export default CompanyImpactCard;

