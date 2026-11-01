import React from 'react';
import { Box, Typography, Paper, Alert, AlertTitle, Chip, Stack } from '@mui/material';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';

const SEVERITY_COLORS = {
  CRITICAL: { color: 'error', border: '#ef4444' },
  HIGH: { color: 'warning', border: '#f97316' },
  MEDIUM: { color: 'info', border: '#3b82f6' },
};

export const RedFlagsCard = ({ redFlags = [] }) => {
  if (!redFlags || redFlags.length === 0) {
    return (
      <Paper sx={{ p: 2.5, bgcolor: 'background.paper', borderRadius: 2, border: '1px solid rgba(16, 185, 129, 0.3)' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <CheckCircleOutlineIcon sx={{ color: '#10b981', fontSize: 28 }} />
          <Box>
            <Typography variant="subtitle1" fontWeight={700} color="#10b981">
              No Critical Red Flags Detected
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Reported financial health metrics comfortably satisfy solvency, interest coverage, working capital, and cash conversion benchmarks.
            </Typography>
          </Box>
        </Box>
      </Paper>
    );
  }

  return (
    <Paper sx={{ p: 3, bgcolor: 'background.paper', borderRadius: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
        <WarningAmberIcon sx={{ color: '#ef4444' }} />
        <Typography variant="h6" fontWeight={700}>
          Evidence-Based Risk & Red Flag Audit ({redFlags.length})
        </Typography>
      </Box>

      <Stack spacing={1.5}>
        {redFlags.map((flag, idx) => {
          const sev = SEVERITY_COLORS[flag.severity] || SEVERITY_COLORS.MEDIUM;

          return (
            <Alert
              key={idx}
              severity={sev.color}
              variant="outlined"
              sx={{
                bgcolor: flag.severity === 'CRITICAL' ? 'rgba(239, 68, 68, 0.05)' : 'inherit',
                borderRadius: 1.5,
              }}
            >
              <AlertTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
                <span>{flag.title}</span>
                <Chip
                  label={flag.severity}
                  size="small"
                  color={sev.color}
                  sx={{ height: 22, fontSize: '0.75rem', fontWeight: 700 }}
                />
              </AlertTitle>
              <Typography variant="body2">{flag.evidence}</Typography>
            </Alert>
          );
        })}
      </Stack>
    </Paper>
  );
};

export default RedFlagsCard;

