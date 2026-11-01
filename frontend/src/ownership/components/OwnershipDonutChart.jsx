import React from 'react';
import { Box, Typography, Stack } from '@mui/material';

export const OwnershipDonutChart = ({ pattern }) => {
  if (!pattern) return null;

  const promoter = Number(pattern.promoter_holding || 0);
  const fii = Number(pattern.fii_holding || 0);
  const dii = Number(pattern.dii_holding || 0);
  const pub = Number(pattern.public_holding || 0);
  const others = Number(pattern.others_holding || 0) + Number(pattern.government_holding || 0);

  const total = promoter + fii + dii + pub + others || 100;

  // Slices
  const slices = [
    { label: 'Promoter', val: promoter, color: '#8b5cf6' },
    { label: 'FII / FPI', val: fii, color: '#10b981' },
    { label: 'DII', val: dii, color: '#06b6d4' },
    { label: 'Public / Retail', val: pub, color: '#f59e0b' },
    { label: 'Others / Govt', val: others, color: '#64748b' }
  ];

  // SVG Donut calculation
  const size = 180;
  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulated = 0;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap' }}>
      <Box sx={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {slices.map((slice, idx) => {
            const pct = slice.val / total;
            const strokeDashoffset = circumference * (1 - pct);
            const rotation = (accumulated / total) * 360;
            accumulated += slice.val;

            return (
              <circle
                key={idx}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke={slice.color}
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                transform={`rotate(${rotation - 90} ${size / 2} ${size / 2})`}
                style={{ transition: 'stroke-dashoffset 0.5s ease-in-out' }}
              />
            );
          })}
        </svg>

        {/* Center Text */}
        <Box
          sx={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center'
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.65rem' }}>
            Institutions
          </Typography>
          <Typography variant="h6" fontWeight={800} color="#10b981">
            {(fii + dii).toFixed(1)}%
          </Typography>
        </Box>
      </Box>

      {/* Legend */}
      <Stack spacing={0.75} sx={{ minWidth: 160 }}>
        {slices.map((s, idx) => (
          <Box key={idx} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: s.color }} />
              <Typography variant="caption" color="text.secondary">
                {s.label}
              </Typography>
            </Box>
            <Typography variant="caption" fontWeight={700}>
              {s.val.toFixed(2)}%
            </Typography>
          </Box>
        ))}
      </Stack>
    </Box>
  );
};

export default OwnershipDonutChart;

